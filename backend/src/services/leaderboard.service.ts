import mongoose from "mongoose";
import MatchPlayer from "../models/MatchPlayer";
import { formatPagination } from "../utils/pagination";

export type LeaderboardSort = "wins" | "win_rate" | "played" | "average_rank" | "last_place_rate" | "recent_form";

interface LeaderboardFilters {
    group_id?: string;
    board_game_id?: string;
    start_date?: string;
    end_date?: string;
    min_matches?: number;
    sort?: LeaderboardSort;
}

interface LeaderboardOptions {
    page?: number;
    limit?: number;
}

const allowedSorts = new Set<LeaderboardSort>([
    "wins",
    "win_rate",
    "played",
    "average_rank",
    "last_place_rate",
    "recent_form",
]);

const ensureObjectId = (id: string) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new Error("Invalid board_game_id");
    }
    return new mongoose.Types.ObjectId(id);
};

const parseDate = (value: string | undefined, isEndDate = false) => {
    if (!value) return undefined;

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid date range");
    }

    if (isEndDate && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        date.setHours(23, 59, 59, 999);
    }

    return date;
};

const getSortOptions = (sort: LeaderboardSort): Record<string, 1 | -1> => {
    if (sort === "win_rate") {
        return { win_rate: -1, played_count: -1, win_count: -1, average_rank: 1, name: 1 };
    }
    if (sort === "played") {
        return { played_count: -1, win_count: -1, win_rate: -1, name: 1 };
    }
    if (sort === "average_rank") {
        return { average_rank: 1, played_count: -1, win_count: -1, name: 1 };
    }
    if (sort === "last_place_rate") {
        return { last_place_rate: 1, played_count: -1, win_count: -1, name: 1 };
    }
    if (sort === "recent_form") {
        return { win_rate: -1, average_rank: 1, played_count: -1, win_count: -1, name: 1 };
    }

    return { win_count: -1, win_rate: -1, played_count: -1, average_rank: 1, name: 1 };
};

const getPrimaryMetric = (sort: LeaderboardSort) => {
    if (sort === "win_rate" || sort === "recent_form") return "win_rate";
    if (sort === "played") return "played_count";
    if (sort === "average_rank") return "average_rank";
    if (sort === "last_place_rate") return "last_place_rate";
    return "win_count";
};

export const getGlobalLeaderboardLogic = async (filters: LeaderboardFilters = {}, options: LeaderboardOptions = {}) => {
    const page = options.page && Number.isFinite(options.page) ? Math.max(1, options.page) : 1;
    const limit = options.limit && Number.isFinite(options.limit) ? Math.max(1, Math.min(options.limit, 100)) : 20;
    const skip = (page - 1) * limit;
    const minMatches = filters.min_matches && Number.isFinite(filters.min_matches) ? Math.max(1, filters.min_matches) : 1;
    const sort = filters.sort || "wins";

    if (!allowedSorts.has(sort)) {
        throw new Error("Invalid sort");
    }

    const startDate = parseDate(filters.start_date);
    const endDate = parseDate(filters.end_date, true);
    if (startDate && endDate && startDate > endDate) {
        throw new Error("Invalid date range");
    }

    const matchQuery: any = {};

    if (filters.group_id) {
        matchQuery["match.group_id"] = new mongoose.Types.ObjectId(filters.group_id);
    }

    if (filters.board_game_id) {
        matchQuery["match.board_game_id"] = ensureObjectId(filters.board_game_id);
    }

    if (startDate || endDate) {
        matchQuery["match.play_date"] = {};
        if (startDate) matchQuery["match.play_date"].$gte = startDate;
        if (endDate) matchQuery["match.play_date"].$lte = endDate;
    }

    const initialMatch: any = { rank: { $ne: null } };
    if (filters.group_id) {
        initialMatch.group_id = new mongoose.Types.ObjectId(filters.group_id);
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
        { $match: { played_count: { $gte: minMatches } } },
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
            $match: {
                $or: [
                    { "user.role": { $ne: "ADMIN" } },
                    { user: null },
                ],
            },
        },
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
                last_place_rate: {
                    $round: [{ $multiply: [{ $divide: ["$last_place_count", "$played_count"] }, 100] }, 2],
                },
                average_score: { $round: ["$average_score", 2] },
                best_score: 1,
                average_rank: { $round: ["$average_rank", 2] },
                last_played_at: 1,
            },
        },
        { $sort: getSortOptions(sort) },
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

    const primaryMetric = getPrimaryMetric(sort);
    let previousMetric: number | undefined;
    let previousRank = skip;
    const rankedResults = (result?.results || []).map((entry: any, index: number) => {
        const naturalRank = skip + index + 1;
        const metric = entry[primaryMetric];
        const rank = previousMetric === metric ? previousRank : naturalRank;

        previousMetric = metric;
        previousRank = rank;

        return {
            ...entry,
            rank,
        };
    });

    return formatPagination(rankedResults, result?.total?.[0]?.count || 0, page, limit);
};
