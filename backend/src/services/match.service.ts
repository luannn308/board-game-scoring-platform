import mongoose from "mongoose";
import Match, { IMatchImageAttachment } from "../models/Match";
import MatchPlayer from "../models/MatchPlayer";
import MatchComment from "../models/MatchComment";
import BoardGame from "../models/BoardGame";
import User from "../models/User";
import Group from "../models/Group";
import { escapeRegex, removeAccents } from "../utils/string";
import { cache } from "../utils/cache";
import { addJob } from "./job.service";
import { 
    _updateIndividualScores, 
    _calculateTotalScores, 
    _rankAndFinalizePlayers, 
    _finalizeWinnerOnlyPlayers 
} from "./match.helper";
import { createAuditLog, AuditContext } from "../utils/auditLogger";

const CACHE_PREFIX = "matches:";
const MAX_MATCH_IMAGE_ATTACHMENTS = 3;
const MAX_MATCH_COMMENT_LENGTH = 1000;

const _invalidateMatchRelatedCache = () => {
    cache.delPrefix(CACHE_PREFIX);
    cache.delPrefix("board-games:");
    cache.delPrefix("users:");
};

const _sanitizeImageAttachments = (imageAttachments?: Partial<IMatchImageAttachment>[]) => {
    if (!imageAttachments) return undefined;
    if (!Array.isArray(imageAttachments)) {
        throw new Error("Danh sách ảnh trận đấu không hợp lệ");
    }
    if (imageAttachments.length > MAX_MATCH_IMAGE_ATTACHMENTS) {
        throw new Error(`Mỗi trận đấu chỉ được lưu tối đa ${MAX_MATCH_IMAGE_ATTACHMENTS} ảnh`);
    }

    return imageAttachments
        .filter((image) => image?.fileId && image?.url)
        .map((image) => ({
            fileId: String(image.fileId),
            url: String(image.url),
            fileName: image.fileName ? String(image.fileName) : "Ảnh trận đấu",
            uploadedAt: image.uploadedAt ? new Date(image.uploadedAt) : new Date(),
        }));
};

export const createMatchLogic = async (
    board_game_id: string,
    player_ids: string[],
    created_by?: string,
    play_date?: string,
    context?: AuditContext,
    group_id?: string
) => {
    if (!board_game_id || !player_ids || player_ids.length < 1) {
        throw new Error("Dữ liệu đầu vào không hợp lệ");
    }

    const boardGame = await BoardGame.findById(board_game_id);
    if (!boardGame) {
        throw new Error("Không tìm thấy thông tin Board Game");
    }

    const playerCount = player_ids.length;
    if (playerCount < boardGame.min_players) {
        throw new Error(`Số lượng người chơi thiếu (Yêu cầu tối thiểu: ${boardGame.min_players})`);
    }
    if (playerCount > boardGame.max_players) {
        throw new Error(`Số lượng người chơi quá giới hạn (Yêu cầu tối đa: ${boardGame.max_players})`);
    }

    const groupObjectId = group_id ? new mongoose.Types.ObjectId(group_id) : undefined;

    const newMatch = new Match({
        group_id: groupObjectId,
        board_game_id,
        created_by,
        play_date: play_date ? new Date(play_date) : new Date(),
        player_count: playerCount,
    });
    await newMatch.save();

    const matchPlayers = player_ids.map((user_id: string, index: number) => ({
        match_id: newMatch._id,
        user_id,
        group_id: groupObjectId,
        seat_order: index + 1,
        scores: {},
    }));

    const insertedPlayers = await MatchPlayer.insertMany(matchPlayers);

    if (groupObjectId) {
        await Group.updateOne({ _id: groupObjectId }, { $inc: { match_count: 1 } });
    }

    // Cập nhật ngay thời gian chơi gần nhất của Board Game
    await BoardGame.findByIdAndUpdate(board_game_id, {
        $set: { "stats.last_played_at": newMatch.play_date }
    });

    _invalidateMatchRelatedCache();

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "CREATE",
        resource: "MATCH",
        resourceId: newMatch._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã khởi tạo ván chơi mới #${newMatch._id} cho game ${boardGame.name}`,
        before: null,
        after: { match: newMatch, players: insertedPlayers }
    });

    return { match: newMatch, players: insertedPlayers };
};

export const getMatchLogic = async (id: string, groupId?: string) => {
    const cacheKey = `${CACHE_PREFIX}detail:${id}`;
    const cachedData = cache.get<any>(cacheKey);
    if (cachedData) {
        if (groupId && cachedData.match?.group_id && cachedData.match.group_id.toString() !== groupId.toString()) {
            throw new Error("Match not found");
        }
        return cachedData;
    }

    const [match, players] = await Promise.all([
        Match.findById(id)
            .populate("board_game_id", "name thumbnail_url scoring_type score_columns factions min_players max_players")
            .lean(),
        MatchPlayer.find({ match_id: id })
            .populate("user_id", "name avatar_url")
            .sort({ seat_order: 1, createdAt: 1 })
            .lean(),
    ]);

    if (!match) throw new Error("Match not found");
    if (groupId && match.group_id && match.group_id.toString() !== groupId.toString()) {
        throw new Error("Match not found");
    }

    const boardGame = match.board_game_id as any;
    const result = {
        match: {
            ...match,
            board_game_id: boardGame?._id,
            board_game_name: boardGame?.name,
            thumbnail_url: boardGame?.thumbnail_url,
            min_players: boardGame?.min_players,
            max_players: boardGame?.max_players,
            scoring_type: boardGame?.scoring_type,
            score_columns: boardGame?.score_columns,
            factions: boardGame?.factions || [],
        },
        players,
    };

    cache.set(cacheKey, result, 30 * 60); // Cache 30 phút
    return result;
};

const formatMatchComment = (comment: any) => {
    const user = comment.user_id as any;

    return {
        id: comment._id,
        match_id: comment.match_id,
        content: comment.content,
        mentions: Array.isArray(comment.mentions) ? comment.mentions.map((id: any) => String(id?._id || id)) : [],
        created_at: comment.createdAt,
        updated_at: comment.updatedAt,
        user: {
            id: user?._id || user,
            name: user?.name || "Người chơi",
            avatar_url: user?.avatar_url || "",
        },
    };
};

export const getMatchCommentsLogic = async (matchId: string, groupId?: string) => {
    const match = await Match.findById(matchId).select("_id group_id");
    if (!match) throw new Error("Match not found");
    if (groupId && match.group_id && match.group_id.toString() !== groupId.toString()) {
        throw new Error("Match not found");
    }

    const comments = await MatchComment.find({ match_id: match._id })
        .populate("user_id", "name avatar_url")
        .sort({ createdAt: 1 })
        .lean();

    return comments.map(formatMatchComment);
};

export const createMatchCommentLogic = async (
    matchId: string,
    userId: string,
    content: string,
    mentions?: string[],
    groupId?: string,
) => {
    const sanitizedContent = String(content || "").trim();
    if (!sanitizedContent) throw new Error("Nội dung bình luận không được để trống");
    if (sanitizedContent.length > MAX_MATCH_COMMENT_LENGTH) {
        throw new Error(`Bình luận chỉ được tối đa ${MAX_MATCH_COMMENT_LENGTH} ký tự`);
    }

    const match = await Match.findById(matchId).select("_id group_id");
    if (!match) throw new Error("Match not found");
    if (groupId && match.group_id && match.group_id.toString() !== groupId.toString()) {
        throw new Error("Match not found");
    }

    const extractedMentionIds = new Set<string>();
    const mentionRegex = /@\[[^\]]+\]\(([a-fA-F0-9]{24})\)/g;
    let matchExec;
    while ((matchExec = mentionRegex.exec(sanitizedContent)) !== null) {
        extractedMentionIds.add(matchExec[1]);
    }

    if (Array.isArray(mentions)) {
        for (const id of mentions) {
            if (typeof id === "string" && mongoose.Types.ObjectId.isValid(id)) {
                extractedMentionIds.add(id);
            }
        }
    }

    const validMentionObjectIds = Array.from(extractedMentionIds).map((id) => new mongoose.Types.ObjectId(id));

    const comment = await MatchComment.create({
        match_id: match._id,
        user_id: userId,
        content: sanitizedContent,
        mentions: validMentionObjectIds,
    });

    const populatedComment = await MatchComment.findById(comment._id)
        .populate("user_id", "name avatar_url")
        .lean();

    return formatMatchComment(populatedComment);
};

export const deleteMatchCommentLogic = async (matchId: string, commentId: string, userId: string, userRole?: string, groupId?: string) => {
    const match = await Match.findById(matchId).select("_id group_id");
    if (!match) throw new Error("Match not found");
    if (groupId && match.group_id && match.group_id.toString() !== groupId.toString()) {
        throw new Error("Match not found");
    }

    const comment = await MatchComment.findById(commentId);
    if (!comment) throw new Error("Bình luận không tồn tại");

    if (comment.match_id.toString() !== match._id.toString()) {
        throw new Error("Bình luận không thuộc trận đấu này");
    }

    // Chỉ chủ sở hữu bình luận hoặc ADMIN mới được xóa
    if (comment.user_id.toString() !== userId && userRole !== "ADMIN") {
        throw new Error("Bạn không có quyền xóa bình luận này");
    }

    // Áp dụng giới hạn 7 ngày cho user thường (ADMIN được phép xóa không giới hạn thời gian)
    if (userRole !== "ADMIN") {
        const commentAgeMs = Date.now() - comment.createdAt.getTime();
        const maxAgeMs = 7 * 24 * 60 * 60 * 1000; // 7 ngày
        if (commentAgeMs > maxAgeMs) {
            throw new Error("Đã quá thời hạn 7 ngày, không thể xóa bình luận này");
        }
    }

    await MatchComment.deleteOne({ _id: comment._id });
    return { id: commentId, match_id: matchId };
};



export const createFullMatchLogic = async (data: {
    group_id?: string;
    board_game_id: string;
    created_by?: string;
    play_date?: string;
    description?: string;
    image_attachments?: Partial<IMatchImageAttachment>[];
    players: { user_id: string; scores?: Record<string, number>; seat_order?: number; faction_id?: string }[];
    winner_ids?: string[];
    send_email?: boolean;
}, context?: AuditContext) => {
    const { group_id, board_game_id, created_by, play_date, description, image_attachments, players: inputPlayers, winner_ids, send_email = true } = data;

    if (!board_game_id || !inputPlayers || inputPlayers.length < 1) {
        throw new Error("Dữ liệu đầu vào không hợp lệ");
    }

    // 1. Tải BoardGame từ cache in-memory (0ms) hoặc query DB nếu cache miss
    const bgCacheKey = `bg_meta:${board_game_id}`;
    let boardGame = cache.get<any>(bgCacheKey);
    if (!boardGame) {
        boardGame = await BoardGame.findById(board_game_id).lean();
        if (boardGame) {
            cache.set(bgCacheKey, boardGame, 30 * 60); // Cache 30 phút
        }
    }
    if (!boardGame) throw new Error("Không tìm thấy thông tin Board Game");

    // Kiểm tra tính hợp lệ của phe/nhân vật (nếu game có cấu hình factions)
    const gameFactions = boardGame.factions || [];
    if (gameFactions.length > 0) {
        const validFactionIds = new Set(gameFactions.map((f: any) => f.id));
        const selectedFactions = new Set<string>();

        for (const player of inputPlayers) {
            const fId = player.faction_id ? String(player.faction_id).trim() : "";
            if (!fId) {
                throw new Error("Vui lòng chọn phe cho tất cả người chơi");
            }
            if (!validFactionIds.has(fId)) {
                throw new Error(`Phe đã chọn (${fId}) không hợp lệ`);
            }
            if (selectedFactions.has(fId)) {
                throw new Error("Mỗi người chơi phải chọn một phe khác nhau");
            }
            selectedFactions.add(fId);
        }
    }

    const matchId = new mongoose.Types.ObjectId();
    const isWinnerOnly = boardGame.scoring_type === "WINNER_ONLY";
    const scoreColumns = boardGame.score_columns || [];

    // 2. Tính toán toàn bộ điểm số, thứ hạng và người thắng trong bộ nhớ (In-Memory 0ms)
    let finalizedPlayersData: any[] = [];

    const groupObjectId = group_id ? new mongoose.Types.ObjectId(group_id) : undefined;

    if (isWinnerOnly && winner_ids && winner_ids.length > 0) {
        finalizedPlayersData = inputPlayers.map((p, index) => {
            const isWinner = winner_ids.includes(p.user_id.toString());
            return {
                match_id: matchId,
                user_id: new mongoose.Types.ObjectId(p.user_id),
                group_id: groupObjectId,
                scores: p.scores || {},
                total_score: isWinner ? 1 : 0,
                rank: isWinner ? 1 : 2,
                is_winner: isWinner,
                seat_order: p.seat_order ?? (index + 1),
                faction_id: p.faction_id ? String(p.faction_id).trim() : undefined,
            };
        });
    } else {
        const computed = inputPlayers.map((p, index) => {
            let total = 0;
            const rawScores = p.scores || {};
            if (boardGame.scoring_type === "COLUMN_BASED") {
                const validColumnIds = new Set(scoreColumns.map((col: any) => col.id));
                Object.entries(rawScores).forEach(([key, val]) => {
                    if (validColumnIds.has(key)) {
                        total += Number(val) || 0;
                    }
                });
            } else if (boardGame.scoring_type === "TOTAL_SCORE_ONLY") {
                const totalColId = scoreColumns[0]?.id || "total";
                total = Number(rawScores[totalColId] ?? Object.values(rawScores)[0] ?? 0);
            }
            return {
                user_id: new mongoose.Types.ObjectId(p.user_id),
                scores: rawScores,
                total_score: total,
                seat_order: p.seat_order ?? (index + 1),
                faction_id: p.faction_id ? String(p.faction_id).trim() : undefined,
            };
        });

        // Xếp hạng thứ tự điểm từ cao xuống thấp
        computed.sort((a, b) => (b.total_score || 0) - (a.total_score || 0));
        let currentRank = 1;
        finalizedPlayersData = computed.map((p, i) => {
            if (i > 0 && (p.total_score || 0) < (computed[i - 1].total_score || 0)) {
                currentRank = i + 1;
            }
            return {
                match_id: matchId,
                user_id: p.user_id,
                group_id: groupObjectId,
                scores: p.scores,
                total_score: p.total_score,
                rank: currentRank,
                is_winner: currentRank === 1,
                seat_order: p.seat_order,
                faction_id: p.faction_id,
            };
        });
    }

    const newMatch = new Match({
        _id: matchId,
        group_id: groupObjectId,
        board_game_id,
        created_by,
        play_date: play_date ? new Date(play_date) : new Date(),
        player_count: inputPlayers.length,
        description,
        description_search: description ? removeAccents(description) : "",
        image_attachments: _sanitizeImageAttachments(image_attachments) || [],
    });

    // 3. Thực hiện ghi dữ liệu song song đúng 1 lần duy nhất xuống MongoDB Atlas
    const [, insertedPlayers] = await Promise.all([
        newMatch.save(),
        MatchPlayer.insertMany(finalizedPlayersData),
        BoardGame.findByIdAndUpdate(board_game_id, {
            $set: { "stats.last_played_at": newMatch.play_date }
        }),
        ...(groupObjectId ? [Group.updateOne({ _id: groupObjectId }, { $inc: { match_count: 1 } })] : [])
    ]);

    // 4. Background jobs chạy ngầm 100%, không bắt client phải chờ ghi vào collection jobs
    Promise.all([
        addJob('UPDATE_MATCH_STATS', {
            boardGameId: boardGame._id,
            userIds: finalizedPlayersData.map((p) => p.user_id),
            groupId: groupObjectId,
        }),
        ...(send_email ? [
            addJob('SEND_MATCH_RESULT_EMAIL', {
                matchData: {
                    id: newMatch._id.toString(),
                    board_game_name: boardGame.name,
                    thumbnail_url: boardGame.thumbnail_url,
                    play_date: newMatch.play_date,
                    description: newMatch.description,
                    scoring_type: boardGame.scoring_type,
                },
                players: finalizedPlayersData.map((p) => ({
                    user_id: p.user_id,
                    total_score: p.total_score,
                    rank: p.rank,
                    is_winner: p.is_winner,
                }))
            })
        ] : [])
    ]).catch((err) => console.error("[Background Job Queue Error]:", err));

    _invalidateMatchRelatedCache();

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "CREATE",
        resource: "MATCH",
        resourceId: newMatch._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã tạo ván chơi mới #${newMatch._id} kèm kết quả của game ${boardGame.name}`,
        before: null,
        after: { match: newMatch, players: insertedPlayers }
    });

    return { match: newMatch, players: insertedPlayers };
};

export const bulkUpdateScoresLogic = async (
    match_id: string,
    player_scores: any[],
    description?: string,
    winner_ids?: string[],
    send_email: boolean = true,
    image_attachments?: Partial<IMatchImageAttachment>[],
    context?: AuditContext,
    groupId?: string,
) => {
    if ((!player_scores || !Array.isArray(player_scores)) && (!winner_ids || !Array.isArray(winner_ids))) {
        throw new Error("Phải cung cấp player_scores hoặc winner_ids");
    }

    const match = await Match.findById(match_id.trim());
    if (!match) throw new Error("Match not found");
    if (groupId && match.group_id && match.group_id.toString() !== groupId.toString()) {
        throw new Error("Match not found");
    }

    if (description) {
        match.description = description;
        match.description_search = removeAccents(description);
    }

    const sanitizedImages = _sanitizeImageAttachments(image_attachments);
    if (sanitizedImages) {
        match.image_attachments = sanitizedImages;
    }

    const boardGame = await BoardGame.findById(match.board_game_id);
    if (!boardGame) throw new Error("BoardGame not found");

    const currentMatchPlayers = await MatchPlayer.find({ match_id: match._id });
    const userIds = currentMatchPlayers.map(p => p.user_id);

    // Lưu trạng thái trước khi cập nhật
    const beforeLogData = {
        match: JSON.parse(JSON.stringify(match)),
        players: JSON.parse(JSON.stringify(currentMatchPlayers))
    };

    let finalizedPlayers;
    if (player_scores && Array.isArray(player_scores) && player_scores.length > 0) {
        await _updateIndividualScores(match._id as mongoose.Types.ObjectId, player_scores);
    }

    if (winner_ids && winner_ids.length > 0) {
        const allMatchPlayers = await MatchPlayer.find({ match_id: match._id });
        finalizedPlayers = await _finalizeWinnerOnlyPlayers(allMatchPlayers, winner_ids, true);
    } else {
        const updatedPlayers = await _calculateTotalScores(match._id as mongoose.Types.ObjectId, boardGame);
        finalizedPlayers = await _rankAndFinalizePlayers(updatedPlayers);
    }

    await match.save();

    await addJob('UPDATE_MATCH_STATS', {
        boardGameId: boardGame._id,
        userIds: userIds,
        groupId: match.group_id,
    });

    if (send_email) {
        const playersWithInfo = await MatchPlayer.find({ match_id: match._id })
            .populate("user_id", "name email")
            .sort({ rank: 1 });

        await addJob('SEND_MATCH_RESULT_EMAIL', {
            matchData: {
                id: match._id.toString(),
                board_game_name: boardGame.name,
                thumbnail_url: boardGame.thumbnail_url,
                play_date: match.play_date,
                description: match.description,
                image_attachments: match.image_attachments,
                scoring_type: boardGame.scoring_type,
            },
            players: playersWithInfo.map((p: any) => ({
                name: p.user_id?.name || "N/A",
                email: p.user_id?.email,
                total_score: p.total_score,
                rank: p.rank,
                is_winner: p.is_winner,
            }))
        });
    }

    // Cập nhật ngay thời gian chơi gần nhất của Board Game
    await BoardGame.findByIdAndUpdate(boardGame._id, {
        $set: { "stats.last_played_at": match.play_date }
    });

    _invalidateMatchRelatedCache();

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "UPDATE",
        resource: "MATCH",
        resourceId: match._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã cập nhật điểm số ván chơi #${match._id}`,
        before: beforeLogData,
        after: { match: match, players: finalizedPlayers }
    });

    return { success: true, players: finalizedPlayers };
};

export const getMatchesLogic = async (params: {
    group_id?: string;
    board_game_id?: string;
    user_id?: string;
    search?: string;
    start_date?: string;
    end_date?: string;
    limit?: number;
}): Promise<any[]> => {
    const cacheKey = `${CACHE_PREFIX}list:${JSON.stringify(params)}`;
    console.time(`[MatchQuery] ${cacheKey}`);
    const cachedData = cache.get<any[]>(cacheKey);

    if (cachedData) {
        console.timeEnd(`[MatchQuery] ${cacheKey}`);
        return cachedData;
    }

    const { group_id, board_game_id, user_id, search, start_date, end_date, limit } = params;
    const filter: any = {};

    if (group_id) {
        filter.group_id = new mongoose.Types.ObjectId(group_id);
    }
    
    // ... existing filter logic ...

    if (board_game_id) {
        filter.board_game_id = board_game_id;
    }

    if (user_id) {
        const userMatches = await MatchPlayer.find({ user_id }).select("match_id");
        const matchIds = userMatches.map((um) => um.match_id);
        filter._id = { $in: matchIds };
    }

    if (start_date || end_date) {
        filter.play_date = {};
        if (start_date) filter.play_date.$gte = new Date(start_date);
        if (end_date) filter.play_date.$lte = new Date(end_date);
    }

    if (typeof search === "string" && search.trim()) {
        const trimmedSearch = search.trim();
        const searchNormalized = removeAccents(trimmedSearch);
        filter.$or = [
            { description: { $regex: escapeRegex(trimmedSearch), $options: "i" } },
            { description_search: { $regex: escapeRegex(searchNormalized), $options: "i" } },
        ];
    }

    const matchQuery = Match.find(filter)
        .populate("board_game_id", "name thumbnail_url scoring_type factions")
        .sort({ play_date: -1 });
    
    if (limit) {
        matchQuery.limit(limit);
    }

    const matches = await matchQuery.lean();

    const matchIds = matches.map((m) => m._id);
    const allPlayers = matchIds.length > 0
        ? await MatchPlayer.find({ match_id: { $in: matchIds } })
            .populate("user_id", "name avatar_url")
            .sort({ rank: 1 })
            .lean()
        : [];

    const playersByMatchId = new Map<string, any[]>();
    for (const player of allPlayers) {
        const mId = player.match_id.toString();
        if (!playersByMatchId.has(mId)) {
            playersByMatchId.set(mId, []);
        }
        playersByMatchId.get(mId)!.push(player);
    }

    const results = matches.map((match) => {
        const players = playersByMatchId.get(match._id.toString()) || [];

        return {
            match_id: match._id,
            board_game_name: (match.board_game_id as any)?.name || "Unknown Game",
            board_game_id: match.board_game_id._id,
            created_by: match.created_by,
            play_date: match.play_date,
            player_count: match.player_count,
            description: match.description,
            players: players.map((p: any) => ({
                name: p.user_id?.name || "N/A",
                avatar_url: p.user_id?.avatar_url,
                total_score: p.total_score,
                is_winner: p.is_winner,
                rank: p.rank,
                user_id: p.user_id?._id,
                faction_id: p.faction_id,
            })),
            factions: (match.board_game_id as any)?.factions || [],
            thumbnail_url: (match.board_game_id as any)?.thumbnail_url,
            scoring_type: (match.board_game_id as any)?.scoring_type,
            image_attachments: match.image_attachments || [],
        };
    });

    cache.set(cacheKey, results);
    console.timeEnd(`[MatchQuery] ${cacheKey}`);

    return results;
};

import { formatPagination } from "../utils/pagination";

export const getMatchesPaginatedLogic = async (
    params: {
        group_id?: string;
        board_game_id?: string;
        user_id?: string;
        search?: string;
        start_date?: string;
        end_date?: string;
    },
    options: { page?: number; limit?: number } = {}
): Promise<any> => {
    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;

    const cacheKey = `${CACHE_PREFIX}list:paginated:${JSON.stringify(params)}:p${page}:l${limit}`;
    const cachedData = cache.get<any>(cacheKey);

    if (cachedData) {
        return cachedData;
    }

    const { group_id, board_game_id, user_id, search, start_date, end_date } = params;
    const filter: any = {};

    if (group_id) {
        filter.group_id = new mongoose.Types.ObjectId(group_id);
    }

    if (board_game_id) {
        filter.board_game_id = board_game_id;
    }

    if (user_id) {
        const userMatches = await MatchPlayer.find({ user_id }).select("match_id");
        const matchIds = userMatches.map((um) => um.match_id);
        filter._id = { $in: matchIds };
    }

    if (start_date || end_date) {
        filter.play_date = {};
        if (start_date) filter.play_date.$gte = new Date(start_date);
        if (end_date) filter.play_date.$lte = new Date(end_date);
    }

    if (typeof search === "string" && search.trim()) {
        const trimmedSearch = search.trim();
        const searchNormalized = removeAccents(trimmedSearch);
        filter.$or = [
            { description: { $regex: escapeRegex(trimmedSearch), $options: "i" } },
            { description_search: { $regex: escapeRegex(searchNormalized), $options: "i" } },
        ];
    }

    const [matches, totalResults] = await Promise.all([
        Match.find(filter)
            .populate("board_game_id", "name thumbnail_url scoring_type factions")
            .sort({ play_date: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Match.countDocuments(filter)
    ]);

    const matchIds = matches.map((m) => m._id);
    const allPlayers = matchIds.length > 0
        ? await MatchPlayer.find({ match_id: { $in: matchIds } })
            .populate("user_id", "name avatar_url")
            .sort({ rank: 1 })
            .lean()
        : [];

    const playersByMatchId = new Map<string, any[]>();
    for (const player of allPlayers) {
        const mId = player.match_id.toString();
        if (!playersByMatchId.has(mId)) {
            playersByMatchId.set(mId, []);
        }
        playersByMatchId.get(mId)!.push(player);
    }

    const results = matches.map((match) => {
        const players = playersByMatchId.get(match._id.toString()) || [];

        return {
            match_id: match._id,
            board_game_name: (match.board_game_id as any)?.name || "Unknown Game",
            board_game_id: (match.board_game_id as any)?._id || match.board_game_id,
            created_by: match.created_by,
            play_date: match.play_date,
            player_count: match.player_count,
            description: match.description,
            image_attachments: match.image_attachments || [],
            players: players.map((p: any) => ({
                name: p.user_id?.name || "N/A",
                avatar_url: p.user_id?.avatar_url,
                total_score: p.total_score,
                is_winner: p.is_winner,
                rank: p.rank,
                user_id: p.user_id?._id,
                faction_id: p.faction_id,
            })),
            factions: (match.board_game_id as any)?.factions || [],
            thumbnail_url: (match.board_game_id as any)?.thumbnail_url,
            scoring_type: (match.board_game_id as any)?.scoring_type,
        };
    });

    const result = formatPagination(results, totalResults, page, limit);
    cache.set(cacheKey, result);

    return result;
};

export const deleteMatchLogic = async (id: string, context?: AuditContext, groupId?: string) => {
    const match = await Match.findById(id);
    if (!match) throw new Error("Match not found");
    if (groupId && match.group_id && match.group_id.toString() !== groupId.toString()) {
        throw new Error("Match not found");
    }

    const matchId = match._id;
    const boardGameId = match.board_game_id;
    const matchGroupId = match.group_id;

    const matchPlayers = await MatchPlayer.find({ match_id: matchId });
    
    // Lưu trạng thái trước khi xóa
    const beforeLogData = {
        match: JSON.parse(JSON.stringify(match)),
        players: JSON.parse(JSON.stringify(matchPlayers))
    };

    await MatchPlayer.deleteMany({ match_id: matchId });
    await MatchComment.deleteMany({ match_id: matchId });
    await Match.findByIdAndDelete(matchId);

    if (matchGroupId) {
        await Group.updateOne({ _id: matchGroupId }, { $inc: { match_count: -1 } });
    }

    // Dispatch job cập nhật thống kê sau khi đã xoá hoàn toàn dữ liệu ván đấu
    await addJob('UPDATE_MATCH_STATS', {
        boardGameId,
        userIds: matchPlayers.map(p => p.user_id),
        groupId: matchGroupId,
    });

    _invalidateMatchRelatedCache();

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "DELETE",
        resource: "MATCH",
        resourceId: matchId as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã xoá ván chơi #${matchId}`,
        before: beforeLogData,
        after: null
    });

    return { success: true, match_id: matchId };
};
