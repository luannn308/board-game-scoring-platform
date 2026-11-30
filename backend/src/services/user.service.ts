import User, { IUser } from "../models/User";
import mongoose from "mongoose";
import Match from "../models/Match";
import MatchPlayer from "../models/MatchPlayer";
import GroupMember from "../models/GroupMember";
import * as emailService from "./email.service";
import { cache } from "../utils/cache";
import bcrypt from "bcryptjs";
import { formatPagination } from "../utils/pagination";
import { createAuditLog, AuditContext } from "../utils/auditLogger";

const CACHE_PREFIX = "users:";

export const syncUserLogic = async (email: string, name: string, avatar_url: string, context?: AuditContext) => {
    let user = await User.findOne({ email });
    let shouldInvalidateCache = false;
    let beforeLogData = null;
    let isNew = false;

    if (!user) {
        isNew = true;
        user = new User({
            email,
            name,
            avatar_url: avatar_url,
            role: "USER",
        });
        await user.save();
        shouldInvalidateCache = true;
        emailService.sendWelcomeEmail(user).catch((err) => console.error("Lỗi khi gửi email chào mừng (sync):", err));
    } else {
        beforeLogData = user.toObject();
        let isUpdated = false;
        if (name && user.name !== name) {
            user.name = name;
            isUpdated = true;
        }
        if (avatar_url && user.avatar_url !== avatar_url) {
            user.avatar_url = avatar_url;
            isUpdated = true;
        }
        if (isUpdated) {
            await user.save();
            shouldInvalidateCache = true;
        }
    }

    if (shouldInvalidateCache) {
        cache.delPrefix(CACHE_PREFIX);
        
        // Ghi audit log bất đồng bộ
        createAuditLog({
            context,
            action: isNew ? "CREATE" : "UPDATE",
            resource: "USER",
            resourceId: user._id as mongoose.Types.ObjectId,
            summary: `Đồng bộ tài khoản người dùng: ${user.name}`,
            before: beforeLogData,
            after: user.toObject()
        });
    }

    return user;
};

export const getUserByIdLogic = async (id: string) => {
    const user = await User.findById(id);
    if (!user) {
        throw new Error("User not found");
    }
    return user;
};

const ensureObjectId = (id: string) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new Error("User not found");
    }
    return new mongoose.Types.ObjectId(id);
};

export const getUserProfileLogic = async (id: string, groupId?: string) => {
    let user: any = null;
    let isVirtual = false;

    if (mongoose.Types.ObjectId.isValid(id)) {
        user = await User.findById(id).select("-password").lean();
        if (!user) {
            const member = await GroupMember.findById(id).lean();
            if (member) {
                isVirtual = true;
                user = {
                    _id: member._id,
                    name: member.display_name,
                    avatar_url: member.avatar_url,
                    email: "",
                    role: member.role,
                    is_virtual: true,
                };
            }
        }
    }

    if (!user) {
        throw new Error("User not found");
    }

    // Nếu có groupId, tính toán thống kê độc lập theo nhóm cho player này
    if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
        const groupObjId = new mongoose.Types.ObjectId(groupId);

        // Ưu tiên đọc O(1) từ GroupMember.stats đã được lưu trước
        const member = await GroupMember.findOne({
            group_id: groupObjId,
            $or: [{ user_id: user._id }, { _id: user._id }],
        }).lean();

        if (member && member.stats && typeof member.stats.played_count === "number") {
            return {
                ...user,
                is_virtual: isVirtual,
                stats: {
                    total_games_played: member.stats.played_count || 0,
                    total_board_games_played: member.stats.board_games_count || 0,
                    total_wins: member.stats.win_count || 0,
                    total_last_places: member.stats.last_place_count || 0,
                    win_rate: member.stats.win_rate || 0,
                    last_place_rate: member.stats.last_place_rate || 0,
                    average_rank: member.stats.average_rank || 0,
                    average_score: member.stats.average_score || 0,
                    best_score: member.stats.best_score || 0,
                    total_score: member.stats.total_score || 0,
                    last_played_at: member.stats.last_played_at || null,
                },
            };
        }

        const playerMatches = await MatchPlayer.aggregate([
            {
                $match: {
                    user_id: user._id,
                    group_id: groupObjId,
                    rank: { $ne: null },
                },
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
                $group: {
                    _id: "$user_id",
                    total_games_played: { $sum: 1 },
                    total_wins: { $sum: { $cond: ["$is_winner", 1, 0] } },
                    total_last_places: {
                        $sum: { $cond: [{ $eq: ["$rank", "$match.player_count"] }, 1, 0] },
                    },
                    last_played_at: { $max: "$match.play_date" },
                    board_games: { $addToSet: "$match.board_game_id" },
                },
            },
        ]);

        const stat = playerMatches[0] || {
            total_games_played: 0,
            total_wins: 0,
            total_last_places: 0,
            last_played_at: null,
            board_games: [],
        };

        const totalGames = stat.total_games_played;
        const totalWins = stat.total_wins;
        const totalLastPlaces = stat.total_last_places;

        return {
            ...user,
            is_virtual: isVirtual,
            stats: {
                total_games_played: totalGames,
                total_board_games_played: stat.board_games.length,
                total_wins: totalWins,
                total_last_places: totalLastPlaces,
                win_rate: totalGames > 0 ? Number(((totalWins / totalGames) * 100).toFixed(2)) : 0,
                last_place_rate: totalGames > 0 ? Number(((totalLastPlaces / totalGames) * 100).toFixed(2)) : 0,
                last_played_at: stat.last_played_at,
            },
        };
    }

    const totalGames = user.stats?.total_games_played || 0;
    const totalWins = user.stats?.total_wins || 0;
    const totalLastPlaces = user.stats?.total_last_places || 0;

    return {
        ...user,
        is_virtual: isVirtual,
        stats: {
            total_games_played: totalGames,
            total_board_games_played: user.stats?.total_board_games_played || 0,
            total_wins: totalWins,
            total_last_places: totalLastPlaces,
            win_rate: totalGames > 0 ? Number(((totalWins / totalGames) * 100).toFixed(2)) : 0,
            last_place_rate: totalGames > 0 ? Number(((totalLastPlaces / totalGames) * 100).toFixed(2)) : 0,
            most_won_game: user.stats?.most_won_game || null,
            most_played_game: user.stats?.most_played_game || null,
            most_lost_game: user.stats?.most_lost_game || null,
            last_played_at: user.stats?.last_played_at || null,
            last_played_game: user.stats?.last_played_game || null,
            least_recently_played_game: user.stats?.least_recently_played_game || null,
            top_record_games: user.stats?.top_record_games || [],
        },
    };
};

export const getUserGameStatsLogic = async (
    id: string,
    options: { page?: number; limit?: number; groupId?: string } = {},
) => {
    const userId = ensureObjectId(id);
    const userExists = await User.exists({ _id: userId });
    const memberExists = !userExists ? await GroupMember.exists({ _id: userId }) : true;
    if (!userExists && !memberExists) {
        throw new Error("User not found");
    }

    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;

    const initialMatch: any = { user_id: userId, rank: { $ne: null } };
    if (options.groupId && mongoose.Types.ObjectId.isValid(options.groupId)) {
        initialMatch.group_id = new mongoose.Types.ObjectId(options.groupId);
    }

    const matchQuery: any = {};
    if (options.groupId && mongoose.Types.ObjectId.isValid(options.groupId)) {
        matchQuery["match.group_id"] = new mongoose.Types.ObjectId(options.groupId);
    }

    const pipeline: any[] = [
        { $match: initialMatch },
        {
            $lookup: {
                from: "matches",
                localField: "match_id",
                foreignField: "_id",
                as: "match",
            },
        },
        { $unwind: "$match" },
        { $match: matchQuery },
        {
            $group: {
                _id: "$match.board_game_id",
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
        {
            $lookup: {
                from: "boardgames",
                localField: "_id",
                foreignField: "_id",
                as: "board_game",
            },
        },
        { $unwind: { path: "$board_game", preserveNullAndEmptyArrays: true } },
        {
            $project: {
                _id: 0,
                board_game_id: "$_id",
                board_game_name: { $ifNull: ["$board_game.name", "Game đã xóa"] },
                thumbnail_url: "$board_game.thumbnail_url",
                scoring_type: "$board_game.scoring_type",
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
        { $sort: { played_count: -1, win_count: -1, average_rank: 1 } },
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

    return formatPagination(result?.results || [], result?.total?.[0]?.count || 0, page, limit);
};

export const getUserMatchesLogic = async (
    id: string,
    filters: {
        group_id?: string;
        board_game_id?: string;
        start_date?: string;
        end_date?: string;
        result?: "win" | "loss" | "last_place" | "all";
    } = {},
    options: { page?: number; limit?: number } = {},
) => {
    const userId = ensureObjectId(id);
    const userExists = await User.exists({ _id: userId });
    const memberExists = !userExists ? await GroupMember.exists({ _id: userId }) : true;
    if (!userExists && !memberExists) {
        throw new Error("User not found");
    }

    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;
    const matchQuery: any = {};

    if (filters.group_id && mongoose.Types.ObjectId.isValid(filters.group_id)) {
        matchQuery.group_id = new mongoose.Types.ObjectId(filters.group_id);
    }
    if (filters.board_game_id) {
        matchQuery.board_game_id = filters.board_game_id;
    }
    if (filters.start_date || filters.end_date) {
        matchQuery.play_date = {};
        if (filters.start_date) matchQuery.play_date.$gte = new Date(filters.start_date);
        if (filters.end_date) matchQuery.play_date.$lte = new Date(filters.end_date);
    }

    const userMatchQuery: any = { user_id: userId, rank: { $ne: null } };
    if (filters.group_id && mongoose.Types.ObjectId.isValid(filters.group_id)) {
        userMatchQuery.group_id = new mongoose.Types.ObjectId(filters.group_id);
    }
    if (filters.result === "win") {
        userMatchQuery.is_winner = true;
    } else if (filters.result === "loss") {
        userMatchQuery.is_winner = false;
    }

    const userMatchPlayers = await MatchPlayer.find(userMatchQuery).select("match_id rank total_score is_winner").lean();
    const userMatchMap = new Map(userMatchPlayers.map((player) => [player.match_id.toString(), player]));
    matchQuery._id = { $in: userMatchPlayers.map((player) => player.match_id) };

    if (filters.result === "last_place") {
        const lastPlaceMatches = await Match.find(matchQuery).select("_id player_count").lean();
        const lastPlaceIds = lastPlaceMatches
            .filter((match) => userMatchMap.get(match._id.toString())?.rank === match.player_count)
            .map((match) => match._id);
        matchQuery._id = { $in: lastPlaceIds };
    }

    const [matches, totalResults] = await Promise.all([
        Match.find(matchQuery)
            .populate("board_game_id", "name thumbnail_url scoring_type")
            .sort({ play_date: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Match.countDocuments(matchQuery),
    ]);

    const matchIds = matches.map((m) => m._id);
    const allPlayers = matchIds.length > 0
        ? await MatchPlayer.find({ match_id: { $in: matchIds } })
            .populate("user_id", "name avatar_url")
            .sort({ rank: 1 })
            .lean()
        : [];

    // Lấy thông tin virtual players nếu có user_id không populate được
    const unpopulatedUserIds = allPlayers
        .filter((p) => !p.user_id || !(p.user_id as any).name)
        .map((p) => p.user_id);
    
    let virtualMembersMap = new Map<string, any>();
    if (unpopulatedUserIds.length > 0) {
        const members = await GroupMember.find({ _id: { $in: unpopulatedUserIds } }).lean();
        for (const m of members) {
            virtualMembersMap.set(m._id.toString(), m);
        }
    }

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
        const userResult = userMatchMap.get(match._id.toString());

        return {
            match_id: match._id,
            board_game_id: (match.board_game_id as any)?._id,
            board_game_name: (match.board_game_id as any)?.name || "Unknown Game",
            thumbnail_url: (match.board_game_id as any)?.thumbnail_url,
            scoring_type: (match.board_game_id as any)?.scoring_type,
            play_date: match.play_date,
            player_count: match.player_count,
            description: match.description,
            user_result: {
                total_score: userResult?.total_score || 0,
                rank: userResult?.rank,
                is_winner: userResult?.is_winner || false,
            },
            players: players.map((player: any) => {
                const u = player.user_id;
                const v = virtualMembersMap.get(String(u?._id || u));
                return {
                    user_id: u?._id || u,
                    name: u?.name || v?.display_name || "Người chơi đã xóa",
                    avatar_url: u?.avatar_url || v?.avatar_url,
                    total_score: player.total_score,
                    rank: player.rank,
                    is_winner: player.is_winner,
                };
            }),
        };
    });

    return formatPagination(results, totalResults, page, limit);
};

export const getUsersLogic = async (filter: any = {}, limit?: number, search?: string, sortBy: string = 'recent') => {
    const query = { ...filter };
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } }
        ];
    }

    const cacheKey = `${CACHE_PREFIX}list:${JSON.stringify(query)}:${limit || 'all'}`;
    console.time(`[UserQuery] ${cacheKey}`);
    const cachedData = cache.get<any[]>(cacheKey);

    if (cachedData) {
        console.timeEnd(`[UserQuery] ${cacheKey}`);
        return cachedData;
    }

    let sortOptions: any = { createdAt: -1 };
    if (sortBy === "recent") {
        sortOptions = { "stats.last_played_at": -1 };
    }

    const userQuery = User.find(query).sort(sortOptions);
    
    if (limit) {
        userQuery.limit(limit);
    }
    
    const users = await userQuery.lean();
    
    // Lưu cache
    cache.set(cacheKey, users);
    console.timeEnd(`[UserQuery] ${cacheKey}`);

    return users;
};

/**
 * Lấy danh sách user có phân trang (Dành cho Admin)
 */
export const getUsersPaginatedLogic = async (filters: any = {}, options: { page?: number; limit?: number } = {}) => {
    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;

    const cacheKey = `${CACHE_PREFIX}list:paginated:${JSON.stringify(filters)}:p${page}:l${limit}`;
    console.time(`[UserPaginatedQuery] ${cacheKey}`);
    const cachedData = cache.get<any>(cacheKey);

    if (cachedData) {
        console.timeEnd(`[UserPaginatedQuery] ${cacheKey}`);
        return cachedData;
    }

    const { search, sortBy = 'recent' } = filters;
    const query: any = {};

    if (search) {
        query.$or = [
            { name: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } }
        ];
    }

    let sortOptions: any = { createdAt: -1 };
    if (sortBy === "recent") {
        sortOptions = { "stats.last_played_at": -1 };
    }

    const [users, totalResults] = await Promise.all([
        User.find(query)
            .sort(sortOptions)
            .skip(skip)
            .limit(limit)
            .lean(),
        User.countDocuments(query)
    ]);
    
    const result = formatPagination(users, totalResults, page, limit);
    cache.set(cacheKey, result);
    console.timeEnd(`[UserPaginatedQuery] ${cacheKey}`);

    return result;
};

export const createUserLogic = async (userData: Partial<IUser>, context?: AuditContext) => {
    const password = userData.password || "123@Abc";
    
    // Kiểm tra email đã tồn tại chưa
    if (userData.email) {
        const existingUser = await User.findOne({ email: userData.email });
        if (existingUser) {
            throw new Error("Email đã được sử dụng");
        }
    }

    // Hash mật khẩu
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = new User({
        ...userData,
        password: hashedPassword
    });
    
    await user.save();

    // Invalidate cache
    cache.delPrefix(CACHE_PREFIX);

    emailService.sendWelcomeEmail(user, password).catch((err) => console.error("Lỗi khi gửi email chào mừng (create):", err));

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "CREATE",
        resource: "USER",
        resourceId: user._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã tạo người chơi mới: ${user.name}`,
        before: null,
        after: user.toObject()
    });

    return user;
};

export const updateUserLogic = async (id: string, userData: Partial<IUser>, context?: AuditContext) => {
    const existingUser = await User.findById(id);
    if (!existingUser) {
        throw new Error("User not found");
    }
    const beforeLogData = existingUser.toObject();

    const user = await User.findByIdAndUpdate(id, { $set: userData }, { new: true, runValidators: true });
    if (!user) {
        throw new Error("User not found");
    }

    // Invalidate cache
    cache.delPrefix(CACHE_PREFIX);

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "UPDATE",
        resource: "USER",
        resourceId: user._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã cập nhật thông tin người chơi: ${user.name}`,
        before: beforeLogData,
        after: user.toObject()
    });

    return user;
};

export const updateUserProfileLogic = async (userId: string, updateData: { name?: string; email?: string; avatar_url?: string }, context?: AuditContext) => {
    const user = await User.findById(userId);
    if (!user) {
        throw new Error("User not found");
    }

    const beforeLogData = user.toObject();

    // Nếu thay đổi email, cần kiểm tra xem email mới đã được dùng bởi user khác chưa
    if (updateData.email && updateData.email !== user.email) {
        const existingUser = await User.findOne({ email: updateData.email });
        if (existingUser) {
            throw new Error("Email đã được sử dụng bởi tài khoản khác");
        }
        user.email = updateData.email;
    }

    const memberSyncFields: Record<string, any> = {};

    if (updateData.name && updateData.name.trim()) {
        user.name = updateData.name.trim();
        memberSyncFields.display_name = user.name;
    }

    if (updateData.avatar_url !== undefined) {
        user.avatar_url = updateData.avatar_url;
        memberSyncFields.avatar_url = user.avatar_url;
    }

    await user.save();

    if (Object.keys(memberSyncFields).length > 0) {
        await GroupMember.updateMany({ user_id: user._id }, { $set: memberSyncFields });
    }

    // Invalidate cache
    cache.delPrefix(CACHE_PREFIX);
    cache.del(`auth:user:${user._id}`);
    cache.delPrefix("group:member:");

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "UPDATE",
        resource: "USER",
        resourceId: user._id as mongoose.Types.ObjectId,
        summary: `Người chơi ${user.name} tự cập nhật thông tin tài khoản`,
        before: beforeLogData,
        after: user.toObject()
    });

    return user;
};

export const deleteUserLogic = async (id: string, context?: AuditContext) => {
    const user = await User.findByIdAndDelete(id);
    if (!user) {
        throw new Error("User not found");
    }

    // Invalidate cache
    cache.delPrefix(CACHE_PREFIX);

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "DELETE",
        resource: "USER",
        resourceId: user._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã xoá tài khoản người chơi: ${user.name}`,
        before: user.toObject(),
        after: null
    });

    return user;
};

export const getCurrentUserProfileLogic = async (userId: string) => {
    return getUserProfileLogic(userId);
};
