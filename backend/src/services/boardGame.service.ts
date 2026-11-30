import mongoose from "mongoose";
import BoardGame, { IFaction } from "../models/BoardGame";
import GroupBoardGame from "../models/GroupBoardGame";
import Group from "../models/Group";
import Match from "../models/Match";
import MatchPlayer from "../models/MatchPlayer";
import { cache } from "../utils/cache";
import { formatPagination } from "../utils/pagination";
import { createAuditLog, AuditContext } from "../utils/auditLogger";
import { _updateBoardGameStats } from "./stats.service";
import { escapeRegex, toSnakeKey, toUrlSlug } from "../utils/string";

const CACHE_PREFIX = "board-games:";
const PUBLIC_CACHE_PREFIX = "public-games:";

/**
 * Tạo slug duy nhất cho BoardGame từ tên hoặc slug đầu vào
 */
export const ensureUniqueBoardGameSlug = async (
    rawSource: string,
    excludeId?: string | mongoose.Types.ObjectId
): Promise<string> => {
    const baseSlug = toUrlSlug(rawSource);
    const excludeObjId = excludeId ? new mongoose.Types.ObjectId(excludeId) : undefined;

    let candidate = baseSlug;
    let suffix = 2;

    while (true) {
        const query: Record<string, any> = { slug: candidate };
        if (excludeObjId) {
            query._id = { $ne: excludeObjId };
        }
        const existing = await BoardGame.findOne(query).select("_id").lean();
        if (!existing) {
            return candidate;
        }
        candidate = `${baseSlug}-${suffix}`;
        suffix += 1;
    }
};

export const sanitizeFactions = (factions?: any[]): IFaction[] => {
    if (!Array.isArray(factions)) return [];
    return factions
        .filter((f) => f && (typeof f.name === "string" || typeof f === "string"))
        .map((f) => {
            const name = typeof f === "string" ? f.trim() : String(f.name || "").trim();
            const id = typeof f === "object" && f.id ? String(f.id).trim() : toSnakeKey(name);
            const icon_url = typeof f === "object" && f.icon_url ? String(f.icon_url) : undefined;
            const color = typeof f === "object" && f.color ? String(f.color).trim() : undefined;
            return {
                id: id || toSnakeKey(name),
                name,
                ...(icon_url ? { icon_url } : {}),
                ...(color ? { color } : {}),
            };
        })
        .filter((f) => f.name && f.id);
};

const toBoardGameListItem = (game: any) => ({
    _id: game._id,
    name: game.name,
    slug: game.slug,
    is_public: game.is_public,
    approval_status: game.approval_status || "APPROVED",
    rejection_reason: game.rejection_reason || null,
    created_by_group_id: game.created_by_group_id || null,
    created_by_group: game.created_by_group_id && typeof game.created_by_group_id === 'object' ? {
        _id: game.created_by_group_id._id,
        name: game.created_by_group_id.name,
        slug: game.created_by_group_id.slug,
    } : null,
    description: game.description,
    min_players: game.min_players,
    max_players: game.max_players,
    min_play_time: game.min_play_time,
    max_play_time: game.max_play_time,
    thumbnail_url: game.thumbnail_url,
    scoring_type: game.scoring_type,
    score_columns: game.score_columns,
    factions: game.factions || [],
    category_ids: game.category_ids,
    categories: (game.category_ids || []).map((category: any) => ({
        _id: category._id,
        name: category.name,
    })),
    stats: game.stats,
    overview_stats: game.overview_stats,
});

const ensureObjectId = (id: string) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new Error("Board Game not found");
    }
    return new mongoose.Types.ObjectId(id);
};

export const getAllBoardGamesLogic = async (filters: any = {}) => {
    const cacheKey = `${CACHE_PREFIX}list:${JSON.stringify(filters)}`;
    const cachedData = cache.get<any[]>(cacheKey);

    if (cachedData) {
        return cachedData;
    }

    const { search, playerCount, categoryIds, playTime, sortBy = 'recent', limit, approvalStatus, includePending } = filters;
    const query: any = {};

    if (approvalStatus === 'PENDING') {
        query.approval_status = 'PENDING';
    } else if (approvalStatus === 'REJECTED') {
        query.approval_status = 'REJECTED';
    } else if (approvalStatus === 'APPROVED' || !includePending) {
        query.approval_status = { $nin: ["PENDING", "REJECTED"] };
    }

    if (typeof search === "string" && search.trim()) {
        query.name = { $regex: escapeRegex(search.trim()), $options: "i" };
    }

    if (playerCount) {
        const count = parseInt(playerCount);
        if (!isNaN(count)) {
            query.min_players = { $lte: count };
            query.max_players = { $gte: count };
        }
    }

    if (playTime) {
        const time = parseInt(playTime);
        if (!isNaN(time)) {
            query.min_play_time = { $lte: time };
            query.max_play_time = { $gte: time };
        }
    }

    if (categoryIds && categoryIds !== "all") {
        const ids = Array.isArray(categoryIds) ? categoryIds : categoryIds.split(",");
        query.category_ids = { $in: ids };
    }

    let sortOptions: any = { name: 1 };
    if (sortBy === "recent") {
        sortOptions = { "stats.last_played_at": -1 };
    }

    const gameQuery = BoardGame.find(query)
        .select("name slug is_public approval_status created_by_group_id description min_players max_players min_play_time max_play_time thumbnail_url scoring_type score_columns factions category_ids stats overview_stats")
        .populate("category_ids", "name")
        .populate("created_by_group_id", "name slug")
        .sort(sortOptions);
    
    if (limit) {
        gameQuery.limit(Number(limit));
    }

    const games = await gameQuery.lean();
    const result = games.map(toBoardGameListItem);
    
    // Lưu vào cache
    cache.set(cacheKey, result);
    
    return result;
};

export const getBoardGameByIdLogic = async (id: string) => {
    const game = await BoardGame.findById(id).populate("category_ids");
    if (!game) {
        throw new Error("Board Game not found");
    }
    return game;
};

export const getUserGameRecord = async (userId: string, gameId: mongoose.Types.ObjectId | string, groupId?: string) => {
    const userObjId = ensureObjectId(String(userId));
    const gameObjId = ensureObjectId(String(gameId));
    const cacheKey = `${CACHE_PREFIX}user_record:${groupId || "all"}:${userObjId}:${gameObjId}`;
    const cached = cache.get<{ highest_score: number | null; rank: number | null; wins: number; last_places: number }>(cacheKey);
    if (cached !== undefined) {
        return cached;
    }

    const initialMatch: any = { user_id: userObjId };
    if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
        initialMatch.group_id = new mongoose.Types.ObjectId(groupId);
    }

    const secondMatch: any = { "match.board_game_id": gameObjId };
    if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
        secondMatch["match.group_id"] = new mongoose.Types.ObjectId(groupId);
    }

    const [statsResult, game] = await Promise.all([
        MatchPlayer.aggregate([
            {
                $match: initialMatch,
            },
            {
                $lookup: {
                    from: "matches",
                    localField: "match_id",
                    foreignField: "_id",
                    as: "match",
                },
            },
            { $unwind: "$match" },
            {
                $match: secondMatch,
            },
            {
                $sort: {
                    total_score: -1,
                    "match.play_date": 1,
                },
            },
            {
                $group: {
                    _id: null,
                    highest_score: {
                        $max: {
                            $cond: [{ $gt: ["$total_score", 0] }, "$total_score", null],
                        },
                    },
                    highest_score_match_id: {
                        $first: {
                            $cond: [{ $gt: ["$total_score", 0] }, "$match_id", null],
                        },
                    },
                    wins: {
                        $sum: { $cond: ["$is_winner", 1, 0] },
                    },
                    last_places: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $gt: ["$match.player_count", 1] },
                                        { $eq: ["$rank", "$match.player_count"] },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
        ]),
        BoardGame.findById(gameObjId).select("overview_stats.leaderboard").lean(),
    ]);

    const stat = statsResult.length > 0 ? statsResult[0] : null;
    const highestScore = stat && typeof stat.highest_score === "number" ? stat.highest_score : null;
    const highestScoreMatchId = stat?.highest_score_match_id || null;
    const wins = stat?.wins || 0;
    const lastPlaces = stat?.last_places || 0;

    let leaderboard: any[] = [];
    if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
        const groupLeaderboardRes = await getBoardGameLeaderboardLogic(String(gameObjId), { group_id: groupId }, { limit: 100 });
        leaderboard = (groupLeaderboardRes.results || []).filter((p: any) => (p.win_count ?? p.wins ?? 0) > 0);
    } else {
        leaderboard = ((game as any)?.overview_stats?.leaderboard || []).filter((p: any) => (p.wins ?? p.win_count ?? 0) > 0);
    }
    const playerIndex = leaderboard.findIndex((p: any) => p.user_id?.toString() === userObjId.toString());

    let rank: number | null = null;
    if (playerIndex !== -1) {
        rank = playerIndex + 1;
    }

    const record = {
        highest_score: highestScore,
        highest_score_match_id: highestScoreMatchId,
        rank,
        wins,
        last_places: lastPlaces,
    };
    cache.set(cacheKey, record, 120);
    return record;
};

export const getBoardGameOverviewLogic = async (
    id: string,
    options: { userId?: string; leaderboardLimit?: number; groupId?: string } = {},
) => {
    const leaderboardLimit = Math.max(1, Math.min(options.leaderboardLimit || 3, 20));
    const cacheKey = `${CACHE_PREFIX}overview:${options.groupId || "all"}:${id}:leaderboard:${leaderboardLimit}`;
    let baseOverview = cache.get<any>(cacheKey);

    if (!baseOverview) {
        const gameId = ensureObjectId(id);
        let game: any = await BoardGame.findById(gameId).populate("category_ids").lean();
        if (!game) {
            throw new Error("Board Game not found");
        }

        if (options.groupId && mongoose.Types.ObjectId.isValid(options.groupId)) {
            const groupObjId = new mongoose.Types.ObjectId(options.groupId);

            // Kiểm tra GroupBoardGame để lấy trước Materialized Stats (O(1))
            const groupGame = await GroupBoardGame.findOne({
                group_id: groupObjId,
                board_game_id: gameId,
            }).lean();

            const emptyGroupStats = {
                unique_players_count: 0,
                total_matches_count: 0,
                highest_score: null,
                highest_score_player: null,
                average_score: 0,
                latest_match: null,
                leaderboard: [],
            };

            if (groupGame && groupGame.stats && groupGame.stats.total_played === 0) {
                baseOverview = {
                    ...game,
                    stats: {
                        ...(game.stats || {}),
                        total_played: 0,
                        last_played_at: null,
                    },
                    leaderboard: [],
                    derived_stats: { ...emptyGroupStats, highest_score: 0 },
                    overview_stats: emptyGroupStats,
                    highest_score: null,
                    highest_score_player: null,
                };
            } else {
                const [latestMatch, topLeaderboardRes] = await Promise.all([
                    Match.findOne({ board_game_id: gameId, group_id: groupObjId })
                        .sort({ play_date: -1 })
                        .lean(),
                    getBoardGameLeaderboardLogic(
                        id,
                        { group_id: options.groupId },
                        { page: 1, limit: leaderboardLimit },
                    ),
                ]);

                const highestPlayer = topLeaderboardRes.results[0] || null;

                if (!latestMatch) {
                    baseOverview = {
                        ...game,
                        stats: {
                            ...(game.stats || {}),
                            total_played: 0,
                            last_played_at: null,
                        },
                        leaderboard: [],
                        derived_stats: { ...emptyGroupStats, highest_score: 0 },
                        overview_stats: emptyGroupStats,
                        highest_score: null,
                        highest_score_player: null,
                    };
                } else if (groupGame && groupGame.stats && typeof groupGame.stats.total_played === "number") {
                    const groupDerivedStats = {
                        unique_players_count: topLeaderboardRes.totalResults || 0,
                        total_matches_count: groupGame.stats.total_played,
                        highest_score: groupGame.stats.highest_score || 0,
                        highest_score_player: groupGame.stats.highest_score_player || highestPlayer,
                        average_score: groupGame.stats.average_score || 0,
                        latest_match: {
                            match_id: latestMatch._id,
                            play_date: latestMatch.play_date,
                            player_count: latestMatch.player_count,
                            description: latestMatch.description,
                        },
                    };
                    const groupLeaderboard = (topLeaderboardRes.results || [])
                        .filter((player: any) => (player.win_count ?? player.wins ?? 0) > 0)
                        .slice(0, leaderboardLimit)
                        .map((player: any, index: number) => ({
                            rank: index + 1,
                            user_id: player.user_id,
                            name: player.name,
                            avatar_url: player.avatar_url,
                            wins: player.win_count ?? player.wins ?? 0,
                            win_count: player.win_count ?? player.wins ?? 0,
                            played_count: player.played_count,
                            win_rate: player.win_rate,
                            last_place_count: player.last_place_count,
                            average_score: player.average_score,
                            best_score: player.best_score,
                        }));
                    baseOverview = {
                        ...game,
                        stats: {
                            ...(game.stats || {}),
                            total_played: groupGame.stats.total_played,
                            last_played_at: groupGame.stats.last_played_at || latestMatch.play_date,
                        },
                        leaderboard: groupLeaderboard,
                        derived_stats: groupDerivedStats,
                        overview_stats: {
                            ...groupDerivedStats,
                            leaderboard: groupLeaderboard,
                        },
                        highest_score: groupDerivedStats.highest_score,
                        highest_score_player: groupDerivedStats.highest_score_player,
                    };
                } else {
                    const groupMatches = await Match.find({ board_game_id: gameId, group_id: groupObjId })
                        .sort({ play_date: -1 })
                        .lean();

                    const matchIds = groupMatches.map((m) => m._id);
                    const [playersAgg, topPlayerAgg] = await Promise.all([
                        MatchPlayer.aggregate([
                            { $match: { match_id: { $in: matchIds }, rank: { $ne: null } } },
                            {
                                $group: {
                                    _id: null,
                                    unique_players: { $addToSet: "$user_id" },
                                    highest_score: { $max: "$total_score" },
                                    average_score: { $avg: "$total_score" },
                                },
                            },
                        ]),
                        MatchPlayer.aggregate([
                            { $match: { match_id: { $in: matchIds }, rank: { $ne: null } } },
                            { $sort: { total_score: -1, rank: 1 } },
                            { $limit: 1 },
                            {
                                $lookup: {
                                    from: "users",
                                    localField: "user_id",
                                    foreignField: "_id",
                                    as: "user",
                                },
                            },
                            { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
                            {
                                $lookup: {
                                    from: "groupmembers",
                                    localField: "user_id",
                                    foreignField: "_id",
                                    as: "member",
                                },
                            },
                            { $unwind: { path: "$member", preserveNullAndEmptyArrays: true } },
                            {
                                $project: {
                                    user_id: 1,
                                    score: "$total_score",
                                    match_id: 1,
                                    name: { $ifNull: ["$user.name", { $ifNull: ["$member.display_name", "Người chơi"] }] },
                                    avatar_url: { $ifNull: ["$user.avatar_url", "$member.avatar_url"] },
                                },
                            },
                        ]),
                    ]);

                    const agg = playersAgg[0] || { unique_players: [], highest_score: 0, average_score: 0 };
                    const topScorePlayer = topPlayerAgg[0] || highestPlayer;

                    const groupDerivedStats = {
                        unique_players_count: agg.unique_players.length,
                        total_matches_count: groupMatches.length,
                        highest_score: agg.highest_score || 0,
                        highest_score_player: topScorePlayer,
                        average_score: Math.round((agg.average_score || 0) * 100) / 100,
                        latest_match: {
                            match_id: latestMatch._id,
                            play_date: latestMatch.play_date,
                            player_count: latestMatch.player_count,
                            description: latestMatch.description,
                        },
                    };
                    const groupLeaderboard = (topLeaderboardRes.results || [])
                        .filter((player: any) => (player.win_count ?? player.wins ?? 0) > 0)
                        .slice(0, leaderboardLimit)
                        .map((player: any, index: number) => ({
                            rank: index + 1,
                            user_id: player.user_id,
                            name: player.name,
                            avatar_url: player.avatar_url,
                            wins: player.win_count ?? player.wins ?? 0,
                            win_count: player.win_count ?? player.wins ?? 0,
                            played_count: player.played_count,
                            win_rate: player.win_rate,
                            last_place_count: player.last_place_count,
                            average_score: player.average_score,
                            best_score: player.best_score,
                        }));

                    baseOverview = {
                        ...game,
                        stats: {
                            ...(game.stats || {}),
                            total_played: groupMatches.length,
                            last_played_at: latestMatch.play_date,
                        },
                        leaderboard: groupLeaderboard,
                        derived_stats: groupDerivedStats,
                        overview_stats: {
                            ...groupDerivedStats,
                            leaderboard: groupLeaderboard,
                        },
                        highest_score: groupDerivedStats.highest_score,
                        highest_score_player: groupDerivedStats.highest_score_player,
                    };
                }
            }
        } else {
            // Nếu game chưa có trường overview_stats (hoặc game cũ chưa tính), tự động tính toán 1 lần và lưu lại
            if (!game.overview_stats || game.overview_stats.total_matches_count === undefined) {
                await _updateBoardGameStats(gameId);
                game = await BoardGame.findById(gameId).populate("category_ids").lean();
                if (!game) {
                    throw new Error("Board Game not found");
                }
            }

            const overview = game.overview_stats || {
                unique_players_count: 0,
                total_matches_count: 0,
                highest_score: 0,
                highest_score_player: null,
                average_score: 0,
                latest_match: null,
                leaderboard: [],
            };

            const leaderboard = (overview.leaderboard || [])
                .filter((p: any) => (p.wins ?? p.win_count ?? 0) > 0)
                .slice(0, leaderboardLimit);

            baseOverview = {
                ...game,
                stats: {
                    ...(game.stats || {}),
                    total_played: game.stats?.total_played ?? overview.total_matches_count ?? 0,
                    last_played_at: game.stats?.last_played_at ?? overview.latest_match?.play_date ?? null,
                },
                leaderboard: leaderboard.map((player: any, index: number) => ({
                    rank: index + 1,
                    user_id: player.user_id,
                    name: player.name,
                    avatar_url: player.avatar_url,
                    wins: player.wins ?? player.win_count ?? 0,
                    win_count: player.win_count ?? player.wins ?? 0,
                })),
                derived_stats: {
                    unique_players_count: overview.unique_players_count || 0,
                    total_matches_count: overview.total_matches_count || 0,
                    highest_score: overview.highest_score || 0,
                    highest_score_player: overview.highest_score_player || null,
                    average_score: overview.average_score || 0,
                    latest_match: overview.latest_match || null,
                },
                highest_score_player: overview.highest_score_player || null,
            };
        }

        cache.set(cacheKey, baseOverview, 120);
    }

    let userRecord = null;
    if (options.userId) {
        userRecord = await getUserGameRecord(options.userId, id, options.groupId);
    }

    return {
        ...baseOverview,
        user_record: userRecord,
    };
};

export const getBoardGameLeaderboardLogic = async (
    id: string,
    filters: {
        group_id?: string;
        sort?: "win_count" | "win_rate" | "played_count" | "average_score" | "average_rank";
        order?: "asc" | "desc";
        min_matches?: number;
        start_date?: string;
        end_date?: string;
    } = {},
    options: { page?: number; limit?: number } = {},
) => {
    const gameId = ensureObjectId(id);
    const gameExists = await BoardGame.exists({ _id: gameId });
    if (!gameExists) {
        throw new Error("Board Game not found");
    }

    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;

    const matchFilter: any = { board_game_id: gameId };
    if (filters.group_id) {
        matchFilter.group_id = new mongoose.Types.ObjectId(filters.group_id);
    }
    if (filters.start_date || filters.end_date) {
        matchFilter.play_date = {};
        if (filters.start_date) matchFilter.play_date.$gte = new Date(filters.start_date);
        if (filters.end_date) matchFilter.play_date.$lte = new Date(filters.end_date);
    }

    const matches = await Match.find(matchFilter).select("_id").lean();
    if (!matches || matches.length === 0) {
        return formatPagination([], 0, page, limit);
    }
    const matchIds = matches.map((m) => m._id);

    const minMatches = filters.min_matches || 0;
    const allowedSortFields = ["win_count", "win_rate", "played_count", "average_score", "average_rank"];
    const sortField = filters.sort && allowedSortFields.includes(filters.sort) ? filters.sort : "win_count";
    const sortDirection = filters.order === "asc" ? 1 : -1;
    const sortOptions: Record<string, 1 | -1> = filters.sort && allowedSortFields.includes(filters.sort)
        ? { [sortField]: sortDirection, name: 1 }
        : { win_count: -1, best_score: -1, win_rate: -1, played_count: -1, average_rank: 1, name: 1 };

    const pipeline: any[] = [
        { $match: { match_id: { $in: matchIds }, rank: { $ne: null } } },
        {
            $lookup: {
                from: "matches",
                localField: "match_id",
                foreignField: "_id",
                as: "match",
            },
        },
        { $unwind: "$match" },
        {
            $group: {
                _id: "$user_id",
                played_count: { $sum: 1 },
                win_count: { $sum: { $cond: ["$is_winner", 1, 0] } },
                last_place_count: {
                    $sum: { $cond: [{ $eq: ["$rank", "$match.player_count"] }, 1, 0] },
                },
                average_score: { $avg: "$total_score" },
                best_score: { $max: "$total_score" },
                average_rank: { $avg: "$rank" },
                last_played_at: { $max: "$match.play_date" },
            },
        },
        ...(minMatches > 0 ? [{ $match: { played_count: { $gte: minMatches } } }] : []),
        {
            $lookup: {
                from: "users",
                localField: "_id",
                foreignField: "_id",
                as: "user",
            },
        },
        { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
        {
            $lookup: {
                from: "groupmembers",
                localField: "_id",
                foreignField: "_id",
                as: "member",
            },
        },
        { $unwind: { path: "$member", preserveNullAndEmptyArrays: true } },
        {
            $project: {
                _id: 0,
                user_id: "$_id",
                name: {
                    $ifNull: [
                        "$user.name",
                        { $ifNull: ["$member.display_name", "Người chơi đã xóa"] },
                    ],
                },
                avatar_url: {
                    $ifNull: ["$user.avatar_url", "$member.avatar_url"],
                },
                is_virtual: {
                    $cond: [{ $ifNull: ["$member.is_virtual", false] }, true, false],
                },
                played_count: 1,
                win_count: 1,
                last_place_count: 1,
                win_rate: {
                    $round: [{ $multiply: [{ $divide: ["$win_count", "$played_count"] }, 100] }, 2],
                },
                average_score: { $round: ["$average_score", 2] },
                best_score: 1,
                average_rank: { $round: ["$average_rank", 2] },
                last_played_at: 1,
            },
        },
        { $sort: sortOptions },
    ];

    const [result] = await MatchPlayer.aggregate([
        ...pipeline,
        {
            $facet: {
                results: [{ $skip: skip }, { $limit: limit }],
                total: [{ $count: "count" }],
            },
        },
    ]);

    const rankedResults = (result?.results || []).map((player: any, index: number) => ({
        ...player,
        rank: skip + index + 1,
    }));

    return formatPagination(rankedResults, result?.total?.[0]?.count || 0, page, limit);
};

export const getBoardGameMatchesLogic = async (
    id: string,
    filters: { group_id?: string; start_date?: string; end_date?: string } = {},
    options: { page?: number; limit?: number } = {},
) => {
    const gameId = ensureObjectId(id);
    const gameExists = await BoardGame.exists({ _id: gameId });
    if (!gameExists) {
        throw new Error("Board Game not found");
    }

    const page = options.page || 1;
    const limit = options.limit || 8;
    const skip = (page - 1) * limit;
    const matchQuery: any = {
        board_game_id: gameId,
    };

    if (filters.group_id) {
        matchQuery.group_id = new mongoose.Types.ObjectId(filters.group_id);
    }

    if (filters.start_date || filters.end_date) {
        matchQuery.play_date = {};
        if (filters.start_date) matchQuery.play_date.$gte = new Date(filters.start_date);
        if (filters.end_date) matchQuery.play_date.$lte = new Date(filters.end_date);
    }

    const [matches, totalCount] = await Promise.all([
        Match.find(matchQuery).sort({ play_date: -1 }).skip(skip).limit(limit).lean(),
        Match.countDocuments(matchQuery),
    ]);

    if (!matches || matches.length === 0) {
        return formatPagination([], totalCount, page, limit);
    }

    const matchIds = matches.map((m) => m._id);
    const allPlayers = await MatchPlayer.find({ match_id: { $in: matchIds }, rank: { $ne: null } })
        .populate("user_id", "name avatar_url")
        .sort({ rank: 1 })
        .lean();

    const playersByMatchId = new Map<string, any[]>();
    for (const p of allPlayers) {
        const mId = p.match_id.toString();
        if (!playersByMatchId.has(mId)) {
            playersByMatchId.set(mId, []);
        }
        playersByMatchId.get(mId)!.push(p);
    }

    const results = matches.map((match: any) => {
        const players = playersByMatchId.get(match._id.toString()) || [];
        const winners = players.filter((player) => player.is_winner);
        const topScore = players.reduce((max, player) => Math.max(max, player.total_score || 0), 0);

        return {
            match_id: match._id,
            play_date: match.play_date,
            player_count: match.player_count,
            description: match.description,
            winners: winners.map((player: any) => ({
                user_id: player.user_id?._id,
                name: player.user_id?.name || "Người chơi đã xóa",
                avatar_url: player.user_id?.avatar_url,
                total_score: player.total_score,
                rank: player.rank,
            })),
            top_score: topScore,
            players: players.map((player: any) => ({
                user_id: player.user_id?._id,
                name: player.user_id?.name || "Người chơi đã xóa",
                avatar_url: player.user_id?.avatar_url,
                total_score: player.total_score,
                rank: player.rank,
                is_winner: player.is_winner,
            })),
        };
    });

    return formatPagination(results, totalCount, page, limit);
};

export const createBoardGameLogic = async (data: any, context?: AuditContext) => {
    const {
        name,
        slug,
        is_public,
        approval_status,
        created_by_group_id,
        description,
        min_play_time,
        max_play_time,
        min_players,
        max_players,
        scoring_type,
        score_columns,
        factions,
        thumbnail_url,
        category_ids,
    } = data;

    if (!name) {
        throw new Error("Name is required");
    }

    if (scoring_type !== "WINNER_ONLY" && (!score_columns || score_columns.length === 0)) {
        throw new Error("score_columns are required for this scoring type");
    }

    const resolvedSlug = await ensureUniqueBoardGameSlug(
        typeof slug === "string" && slug.trim() ? slug : name
    );

    const newGame = new BoardGame({
        name,
        slug: resolvedSlug,
        is_public: is_public !== undefined ? Boolean(is_public) : true,
        approval_status: approval_status || "APPROVED",
        created_by_group_id: created_by_group_id || null,
        description,
        min_play_time: min_play_time || 0,
        max_play_time: max_play_time || 0,
        min_players,
        max_players,
        scoring_type,
        score_columns,
        factions: sanitizeFactions(factions),
        thumbnail_url,
        category_ids,
    });

    await newGame.save();
    
    // Tự động gán vào Tủ game của CLB Homefun nếu game được APPROVED
    if (newGame.approval_status === "APPROVED") {
        try {
            const homefunGroup = await Group.findOne({ $or: [{ slug: "homefun" }, { is_default: true }] }).lean();
            if (homefunGroup) {
                await GroupBoardGame.findOneAndUpdate(
                    { group_id: homefunGroup._id, board_game_id: newGame._id },
                    {
                        group_id: homefunGroup._id,
                        board_game_id: newGame._id,
                        added_by: (context?.actor?._id as any) || null,
                        is_custom: false,
                    },
                    { upsert: true, new: true }
                );
            }
        } catch (err) {
            console.error("Lỗi khi tự động gán game vào nhóm Homefun:", err);
        }
    }

    // Xóa cache danh sách khi thêm mới
    cache.delPrefix(CACHE_PREFIX);
    cache.delPrefix(PUBLIC_CACHE_PREFIX);

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "CREATE",
        resource: "BOARDGAME",
        resourceId: newGame._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã thêm Board Game mới: ${name}`,
        before: null,
        after: newGame
    });
    
    return newGame;
};

export const getBoardGamesPaginatedLogic = async (filters: any = {}, options: { page?: number; limit?: number } = {}) => {
    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;

    const cacheKey = `${CACHE_PREFIX}list:paginated:${JSON.stringify(filters)}:p${page}:l${limit}`;
    const cachedData = cache.get<any>(cacheKey);

    if (cachedData) {
        return cachedData;
    }

    const { search, playerCount, categoryIds, playTime, sortBy = 'recent', approvalStatus } = filters;
    const query: any = {};

    if (approvalStatus === 'PENDING') {
        query.approval_status = 'PENDING';
    } else if (approvalStatus === 'REJECTED') {
        query.approval_status = 'REJECTED';
    } else if (approvalStatus === 'APPROVED') {
        query.approval_status = { $nin: ["PENDING", "REJECTED"] };
    } else if (approvalStatus) {
        query.approval_status = approvalStatus;
    }

    if (typeof search === "string" && search.trim()) {
        query.name = { $regex: escapeRegex(search.trim()), $options: "i" };
    }

    if (playerCount) {
        const count = parseInt(playerCount);
        if (!isNaN(count)) {
            query.min_players = { $lte: count };
            query.max_players = { $gte: count };
        }
    }

    if (playTime) {
        const time = parseInt(playTime);
        if (!isNaN(time)) {
            query.min_play_time = { $lte: time };
            query.max_play_time = { $gte: time };
        }
    }

    if (categoryIds && categoryIds !== "all") {
        const ids = Array.isArray(categoryIds) ? categoryIds : categoryIds.split(",");
        query.category_ids = { $in: ids };
    }

    let sortOptions: any = { name: 1 };
    if (sortBy === "recent") {
        sortOptions = { "stats.last_played_at": -1 };
    }

    const [games, totalResults] = await Promise.all([
        BoardGame.find(query)
            .select("name slug is_public approval_status rejection_reason created_by_group_id description min_players max_players min_play_time max_play_time thumbnail_url scoring_type score_columns factions category_ids stats overview_stats")
            .populate("category_ids", "name")
            .populate("created_by_group_id", "name slug")
            .sort(sortOptions)
            .skip(skip)
            .limit(limit)
            .lean(),
        BoardGame.countDocuments(query)
    ]);
    
    const formattedGames = games.map(toBoardGameListItem);
    const result = formatPagination(formattedGames, totalResults, page, limit);
    cache.set(cacheKey, result);
    
    return result;
};

export const updateBoardGameLogic = async (id: string, data: any, context?: AuditContext) => {
    const game = await BoardGame.findById(id);
    if (!game) {
        throw new Error("Board Game not found");
    }

    const beforeLogData = game.toObject();

    const {
        name,
        slug,
        is_public,
        description,
        min_play_time,
        max_play_time,
        min_players,
        max_players,
        scoring_type,
        score_columns,
        factions,
        category_ids,
        thumbnail_url,
    } = data;

    if (name) game.name = name;
    if (typeof slug === "string" && slug.trim()) {
        game.slug = await ensureUniqueBoardGameSlug(slug, game._id as mongoose.Types.ObjectId);
    } else if (!game.slug) {
        game.slug = await ensureUniqueBoardGameSlug(game.name, game._id as mongoose.Types.ObjectId);
    }
    if (is_public !== undefined) game.is_public = Boolean(is_public);
    if (data.approval_status) game.approval_status = data.approval_status;
    if (description !== undefined) game.description = description;
    if (min_play_time !== undefined) game.min_play_time = min_play_time;
    if (max_play_time !== undefined) game.max_play_time = max_play_time;
    if (min_players !== undefined) game.min_players = min_players;
    if (max_players !== undefined) game.max_players = max_players;
    if (scoring_type) game.scoring_type = scoring_type;
    if (score_columns) game.score_columns = score_columns;
    if (factions !== undefined) game.factions = sanitizeFactions(factions);
    if (thumbnail_url !== undefined) game.thumbnail_url = thumbnail_url;
    if (category_ids) game.category_ids = category_ids;

    await game.save();
    
    // Xóa cache danh sách khi cập nhật
    cache.delPrefix(CACHE_PREFIX);
    cache.delPrefix(PUBLIC_CACHE_PREFIX);
    cache.delPrefix("matches:");

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "UPDATE",
        resource: "BOARDGAME",
        resourceId: game._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã chỉnh sửa Board Game: ${game.name}`,
        before: beforeLogData,
        after: game.toObject()
    });

    return game;
};

export const deleteBoardGameLogic = async (id: string, context?: AuditContext) => {
    const game = await BoardGame.findById(id);
    if (!game) {
        throw new Error("Board Game not found");
    }
    const beforeLogData = game.toObject();
    await game.deleteOne();

    // Xóa cache danh sách khi xóa
    cache.delPrefix(CACHE_PREFIX);
    cache.delPrefix(PUBLIC_CACHE_PREFIX);
    cache.delPrefix("matches:");

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "DELETE",
        resource: "BOARDGAME",
        resourceId: game._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã xoá Board Game: ${game.name}`,
        before: beforeLogData,
        after: null
    });

    return { message: "Board Game deleted successfully" };
};

/**
 * Phê duyệt Board Game vào Thư viện tổng (Global Library) và tự động gán vào CLB Homefun
 */
export const approveBoardGameLogic = async (id: string, updateData?: any, context?: AuditContext) => {
    const game = await BoardGame.findById(id);
    if (!game) {
        throw new Error("Board Game not found");
    }

    const beforeLogData = game.toObject();

    if (updateData) {
        const {
            name,
            slug,
            description,
            min_play_time,
            max_play_time,
            min_players,
            max_players,
            scoring_type,
            score_columns,
            factions,
            category_ids,
            thumbnail_url,
        } = updateData;

        if (name) game.name = name;
        if (typeof slug === "string" && slug.trim()) {
            game.slug = await ensureUniqueBoardGameSlug(slug, game._id as mongoose.Types.ObjectId);
        } else if (!game.slug) {
            game.slug = await ensureUniqueBoardGameSlug(game.name, game._id as mongoose.Types.ObjectId);
        }
        if (description !== undefined) game.description = description;
        if (min_play_time !== undefined) game.min_play_time = min_play_time;
        if (max_play_time !== undefined) game.max_play_time = max_play_time;
        if (min_players !== undefined) game.min_players = min_players;
        if (max_players !== undefined) game.max_players = max_players;
        if (scoring_type) game.scoring_type = scoring_type;
        if (score_columns) game.score_columns = score_columns;
        if (factions !== undefined) game.factions = sanitizeFactions(factions);
        if (thumbnail_url !== undefined) game.thumbnail_url = thumbnail_url;
        if (category_ids) game.category_ids = category_ids;
    }

    game.approval_status = "APPROVED";
    game.is_public = true;
    (game as any).rejection_reason = undefined;

    await game.save();

    // Tự động gán vào tủ game của CLB Homefun nếu chưa có
    try {
        const homefunGroup = await Group.findOne({ $or: [{ slug: "homefun" }, { is_default: true }] }).lean();
        if (homefunGroup) {
            await GroupBoardGame.findOneAndUpdate(
                { group_id: homefunGroup._id, board_game_id: game._id },
                {
                    group_id: homefunGroup._id,
                    board_game_id: game._id,
                    added_by: (context?.actor?._id as any) || null,
                    is_custom: false,
                },
                { upsert: true, new: true }
            );
        }
    } catch (err) {
        console.error("Lỗi khi tự động gán game vào nhóm Homefun sau khi duyệt:", err);
    }

    // Xóa cache danh sách khi cập nhật
    cache.delPrefix(CACHE_PREFIX);
    cache.delPrefix(PUBLIC_CACHE_PREFIX);

    createAuditLog({
        context,
        action: "UPDATE",
        resource: "BOARDGAME",
        resourceId: game._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã phê duyệt Board Game vào Thư viện tổng: ${game.name}`,
        before: beforeLogData,
        after: game.toObject()
    });

    return game;
};

/**
 * Từ chối Board Game kèm lý do
 */
export const rejectBoardGameLogic = async (id: string, reason: string, context?: AuditContext) => {
    const game = await BoardGame.findById(id);
    if (!game) {
        throw new Error("Board Game not found");
    }

    if (!reason || !reason.trim()) {
        throw new Error("Lý do từ chối không được để trống");
    }

    const beforeLogData = game.toObject();

    game.approval_status = "REJECTED";
    game.is_public = false;
    game.rejection_reason = reason.trim();

    await game.save();

    cache.delPrefix(CACHE_PREFIX);
    cache.delPrefix(PUBLIC_CACHE_PREFIX);

    createAuditLog({
        context,
        action: "UPDATE",
        resource: "BOARDGAME",
        resourceId: game._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã từ chối Board Game: ${game.name}. Lý do: ${reason.trim()}`,
        before: beforeLogData,
        after: game.toObject()
    });

    return game;
};
