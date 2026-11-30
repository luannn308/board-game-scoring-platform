import mongoose from "mongoose";
import User from "../models/User";
import BoardGame from "../models/BoardGame";
import Match from "../models/Match";
import MatchPlayer from "../models/MatchPlayer";
import { cache } from "../utils/cache";
import { createAuditLog, AuditContext } from "../utils/auditLogger";
import { _updateGroupMemberStats, _updateGroupBoardGameStats } from "./group.service";

/**
 * Tìm game tiêu biểu cho user dựa trên điều kiện:
 * - 'played': Game chơi nhiều nhất (tổng số ván nhiều nhất)
 * - 'won': Game chơi giỏi nhất (tỷ lệ thắng cao nhất với điều kiện tổng số trận >= 5 ván)
 * - 'lost': Game chơi gà nhất (tỷ lệ về chót cao nhất với điều kiện tổng số trận >= 5 ván)
 */
export const _findTopGameForUser = async (userId: mongoose.Types.ObjectId, type: 'played' | 'won' | 'lost', excludeMatchId?: mongoose.Types.ObjectId) => {
    const matchCondition: any = { user_id: userId, rank: { $ne: null } };
    if (excludeMatchId) matchCondition.match_id = { $ne: excludeMatchId };
    
    const pipeline: any[] = [
        { $match: matchCondition },
        { 
            $lookup: { 
                from: 'matches', 
                localField: 'match_id', 
                foreignField: '_id', 
                as: 'match_info' 
            } 
        },
        { $unwind: '$match_info' }
    ];

    if (type === 'played') {
        pipeline.push(
            { $group: { _id: '$match_info.board_game_id', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 1 }
        );
    } else if (type === 'won') {
        pipeline.push(
            {
                $group: {
                    _id: '$match_info.board_game_id',
                    total_matches: { $sum: 1 },
                    wins: { $sum: { $cond: [{ $eq: ['$is_winner', true] }, 1, 0] } }
                }
            },
            {
                $match: {
                    wins: { $gt: 0 }
                }
            },
            {
                $addFields: {
                    win_rate: {
                        $cond: [
                            { $gt: ['$total_matches', 0] },
                            { $divide: ['$wins', '$total_matches'] },
                            0
                        ]
                    },
                    // Bayesian Win Score: (wins + 5 * 0.25) / (total_matches + 5) = (wins + 1.25) / (total_matches + 5)
                    bayesian_score: {
                        $divide: [
                            { $add: ['$wins', 1.25] },
                            { $add: ['$total_matches', 5] }
                        ]
                    }
                }
            },
            { $sort: { bayesian_score: -1, total_matches: -1, wins: -1 } },
            { $limit: 1 }
        );
    } else if (type === 'lost') {
        pipeline.push(
            {
                $group: {
                    _id: '$match_info.board_game_id',
                    total_matches: { $sum: 1 },
                    last_places: {
                        $sum: {
                            $cond: [{ $eq: ['$rank', { $ifNull: ['$match_info.player_count', 0] }] }, 1, 0]
                        }
                    }
                }
            },
            {
                $match: {
                    last_places: { $gt: 0 }
                }
            },
            {
                $addFields: {
                    last_place_rate: {
                        $cond: [
                            { $gt: ['$total_matches', 0] },
                            { $divide: ['$last_places', '$total_matches'] },
                            0
                        ]
                    },
                    // Bayesian Loss Score: (last_places + 6 * 0.15) / (total_matches + 6) = (last_places + 0.9) / (total_matches + 6)
                    bayesian_score: {
                        $divide: [
                            { $add: ['$last_places', 0.9] },
                            { $add: ['$total_matches', 6] }
                        ]
                    }
                }
            },
            { $sort: { bayesian_score: -1, total_matches: -1, last_places: -1 } },
            { $limit: 1 }
        );
    }

    pipeline.push(
        { 
            $lookup: { 
                from: 'boardgames', 
                localField: '_id', 
                foreignField: '_id', 
                as: 'game' 
            } 
        },
        { $unwind: '$game' },
        { 
            $project: { 
                _id: 0,
                board_game_id: '$_id', 
                name: '$game.name', 
                thumbnail_url: '$game.thumbnail_url',
                count: { $ifNull: ['$total_matches', '$count'] },
                win_rate: {
                    $cond: [
                        { $ne: [{ $ifNull: ['$win_rate', null] }, null] },
                        { $round: [{ $multiply: ['$win_rate', 100] }, 2] },
                        '$$REMOVE'
                    ]
                },
                last_place_rate: {
                    $cond: [
                        { $ne: [{ $ifNull: ['$last_place_rate', null] }, null] },
                        { $round: [{ $multiply: ['$last_place_rate', 100] }, 2] },
                        '$$REMOVE'
                    ]
                },
                total_matches: { $ifNull: ['$total_matches', '$$REMOVE'] },
                wins: { $ifNull: ['$wins', '$$REMOVE'] },
                last_places: { $ifNull: ['$last_places', '$$REMOVE'] }
            } 
        }
    );

    const result = await MatchPlayer.aggregate(pipeline);
    return result.length > 0 ? result[0] : null;
};

/**
 * Lấy ván chơi gần nhất của user kèm thông tin game
 */
export const _findLastPlayedGameForUser = async (userId: mongoose.Types.ObjectId) => {
    const pipeline: any[] = [
        { $match: { user_id: userId, rank: { $ne: null } } },
        {
            $lookup: {
                from: 'matches',
                localField: 'match_id',
                foreignField: '_id',
                as: 'match'
            }
        },
        { $unwind: '$match' },
        { $sort: { 'match.play_date': -1 } },
        { $limit: 1 },
        {
            $lookup: {
                from: 'boardgames',
                localField: 'match.board_game_id',
                foreignField: '_id',
                as: 'game'
            }
        },
        { $unwind: '$game' },
        {
            $project: {
                _id: 0,
                board_game_id: '$game._id',
                name: '$game.name',
                thumbnail_url: '$game.thumbnail_url',
                play_date: '$match.play_date'
            }
        }
    ];

    const result = await MatchPlayer.aggregate(pipeline);
    return result.length > 0 ? result[0] : null;
};

/**
 * Lấy danh sách các game mà user đang nắm giữ kỷ lục điểm cao nhất toàn hệ thống (All-time Server Record)
 */
export const _findTopRecordGamesForUser = async (userId: mongoose.Types.ObjectId, limit?: number) => {
    const pipeline: any[] = [
        { $match: { rank: { $ne: null }, total_score: { $gt: 0 } } },
        {
            $lookup: {
                from: 'matches',
                localField: 'match_id',
                foreignField: '_id',
                as: 'match'
            }
        },
        { $unwind: '$match' },
        {
            $lookup: {
                from: 'boardgames',
                localField: 'match.board_game_id',
                foreignField: '_id',
                as: 'game'
            }
        },
        { $unwind: '$game' },
        {
            $match: {
                'game.scoring_type': { $ne: 'WINNER_ONLY' }
            }
        },
        {
            $sort: {
                'match.board_game_id': 1,
                total_score: -1,
                'match.play_date': 1
            }
        },
        {
            $group: {
                _id: '$match.board_game_id',
                name: { $first: '$game.name' },
                thumbnail_url: { $first: '$game.thumbnail_url' },
                best_score: { $first: '$total_score' },
                record_holder_user_id: { $first: '$user_id' },
                match_id: { $first: '$match_id' }
            }
        },
        {
            $match: {
                record_holder_user_id: new mongoose.Types.ObjectId(userId.toString())
            }
        },
        { $sort: { best_score: -1 } },
        ...(limit && limit > 0 ? [{ $limit: limit }] : []),
        {
            $project: {
                _id: 0,
                board_game_id: '$_id',
                match_id: '$match_id',
                name: '$name',
                thumbnail_url: '$thumbnail_url',
                best_score: '$best_score'
            }
        }
    ];

    return await MatchPlayer.aggregate(pipeline);
};

/**
 * Tính toán lại toàn bộ stats và overview_stats cho Board Game dựa trên lịch sử trận đấu
 */
export const _updateBoardGameStats = async (boardGameId: mongoose.Types.ObjectId | string) => {
    const bgObjId = new mongoose.Types.ObjectId(boardGameId.toString());

    // 1. Lấy danh sách matches của game
    const matches = await Match.find({ board_game_id: bgObjId })
        .select("_id play_date player_count description")
        .sort({ play_date: -1 })
        .lean();

    if (!matches || matches.length === 0) {
        const emptyOverview = {
            unique_players_count: 0,
            total_matches_count: 0,
            highest_score: 0,
            highest_score_player: null,
            average_score: 0,
            latest_match: null,
            leaderboard: [],
        };
        await BoardGame.findByIdAndUpdate(bgObjId, {
            $set: {
                "stats.total_played": 0,
                "stats.last_played_at": null,
                "overview_stats": emptyOverview,
            },
        });
        cache.delPrefix("board-games:");
        return;
    }

    const matchIds = matches.map((m) => m._id);
    const latest = matches[0];
    const latestMatch = {
        match_id: latest._id,
        play_date: latest.play_date,
        player_count: latest.player_count,
        description: latest.description,
    };

    // 2. Aggregate derivedStats, leaderboard top 20 và tìm highest_score_player
    const [derivedStatsResult, leaderboardResult, highestScorePlayerResult] = await Promise.all([
        MatchPlayer.aggregate([
            { $match: { match_id: { $in: matchIds }, rank: { $ne: null } } },
            {
                $group: {
                    _id: null,
                    unique_players: { $addToSet: "$user_id" },
                    matches: { $addToSet: "$match_id" },
                    highest_score: { $max: "$total_score" },
                    average_score: { $avg: "$total_score" },
                },
            },
            {
                $project: {
                    _id: 0,
                    unique_players_count: { $size: "$unique_players" },
                    total_matches_count: { $size: "$matches" },
                    highest_score: { $ifNull: ["$highest_score", 0] },
                    average_score: { $round: [{ $ifNull: ["$average_score", 0] }, 2] },
                },
            },
        ]),
        MatchPlayer.aggregate([
            { $match: { match_id: { $in: matchIds }, rank: { $ne: null } } },
            {
                $group: {
                    _id: "$user_id",
                    wins: { $sum: { $cond: ["$is_winner", 1, 0] } },
                    best_score: { $max: { $ifNull: ["$total_score", 0] } },
                },
            },
            { $match: { wins: { $gt: 0 } } },
            { $sort: { wins: -1, best_score: -1 } },
            { $limit: 20 },
            {
                $lookup: {
                    from: "users",
                    localField: "_id",
                    foreignField: "_id",
                    as: "user",
                },
            },
            { $unwind: "$user" },
            {
                $project: {
                    _id: 0,
                    user_id: "$_id",
                    name: "$user.name",
                    avatar_url: "$user.avatar_url",
                    wins: 1,
                    best_score: 1,
                },
            },
            { $sort: { wins: -1, best_score: -1, name: 1 } },
        ]),
        MatchPlayer.findOne({
            match_id: { $in: matchIds },
            total_score: { $gt: 0 },
        })
            .sort({ total_score: -1, createdAt: 1 })
            .populate("user_id", "name avatar_url")
            .lean(),
    ]);

    const derivedStats = derivedStatsResult[0];
    const leaderboard = (leaderboardResult || []).map((p: any, idx: number) => ({
        rank: idx + 1,
        user_id: p.user_id,
        name: p.name,
        avatar_url: p.avatar_url,
        wins: p.wins,
    }));

    const highestScorePlayer = highestScorePlayerResult && highestScorePlayerResult.user_id ? {
        user_id: (highestScorePlayerResult.user_id as any)._id,
        match_id: highestScorePlayerResult.match_id,
        name: (highestScorePlayerResult.user_id as any).name,
        avatar_url: (highestScorePlayerResult.user_id as any).avatar_url,
        score: highestScorePlayerResult.total_score,
    } : null;

    await BoardGame.findByIdAndUpdate(bgObjId, {
        $set: {
            "stats.total_played": matches.length,
            "stats.last_played_at": latest.play_date,
            "overview_stats": {
                unique_players_count: derivedStats?.unique_players_count || 0,
                total_matches_count: derivedStats?.total_matches_count || matches.length,
                highest_score: derivedStats?.highest_score || (highestScorePlayer?.score ?? 0),
                highest_score_player: highestScorePlayer,
                average_score: derivedStats?.average_score || 0,
                latest_match: latestMatch,
                leaderboard,
            },
        },
    });

    cache.delPrefix("board-games:");
};

/**
 * Lấy game lâu rồi user chưa chơi (có ngày chơi gần nhất cũ nhất)
 */
export const _findLeastRecentlyPlayedGameForUser = async (userId: mongoose.Types.ObjectId) => {
    const pipeline: any[] = [
        { $match: { user_id: userId, rank: { $ne: null } } },
        {
            $lookup: {
                from: 'matches',
                localField: 'match_id',
                foreignField: '_id',
                as: 'match'
            }
        },
        { $unwind: '$match' },
        { $sort: { 'match.play_date': -1, 'match._id': -1 } },
        {
            $group: {
                _id: '$match.board_game_id',
                last_played_at: { $first: '$match.play_date' },
                match_id: { $first: '$match._id' }
            }
        },
        { $sort: { last_played_at: 1 } },
        { $limit: 1 },
        {
            $lookup: {
                from: 'boardgames',
                localField: '_id',
                foreignField: '_id',
                as: 'game'
            }
        },
        { $unwind: '$game' },
        {
            $project: {
                _id: 0,
                board_game_id: '$game._id',
                match_id: '$match_id',
                name: '$game.name',
                thumbnail_url: '$game.thumbnail_url',
                last_played_at: '$last_played_at'
            }
        }
    ];

    const result = await MatchPlayer.aggregate(pipeline);
    return result.length > 0 ? result[0] : null;
};

/**
 * Tính toán lại toàn bộ stats cho danh sách User dựa trên lịch sử
 */
export const _updateUserStats = async (userIds: (mongoose.Types.ObjectId | string)[]) => {
    await Promise.all(userIds.map(async (userId) => {
        const userObjId = new mongoose.Types.ObjectId(userId.toString());
        const stats = await MatchPlayer.aggregate([
            { $match: { user_id: userObjId, rank: { $ne: null } } },
            {
                $lookup: {
                    from: 'matches',
                    localField: 'match_id',
                    foreignField: '_id',
                    as: 'match'
                }
            },
            { $unwind: '$match' },
            {
                $group: {
                    _id: '$user_id',
                    total_games: { $sum: 1 },
                    distinct_board_games: { $addToSet: '$match.board_game_id' },
                    total_wins: { $sum: { $cond: [{ $eq: ['$is_winner', true] }, 1, 0] } },
                    total_last_places: { $sum: { $cond: [{ $eq: ['$rank', { $ifNull: ['$match.player_count', 0] }] }, 1, 0] } },
                    last_played: { $max: '$match.play_date' }
                }
            }
        ]);

        if (stats.length > 0) {
            const s = stats[0];
            const winRate = (s.total_wins / s.total_games) * 100;
            const lastPlaceRate = (s.total_last_places / s.total_games) * 100;

            const [topPlayed, topWon, topLost, lastPlayedGame, leastRecentlyPlayedGame, topRecordGames] = await Promise.all([
                _findTopGameForUser(userObjId, 'played'),
                _findTopGameForUser(userObjId, 'won'),
                _findTopGameForUser(userObjId, 'lost'),
                _findLastPlayedGameForUser(userObjId),
                _findLeastRecentlyPlayedGameForUser(userObjId),
                _findTopRecordGamesForUser(userObjId)
            ]);

            await User.findByIdAndUpdate(userId, {
                $set: {
                    "stats.total_games_played": s.total_games,
                    "stats.total_board_games_played": s.distinct_board_games?.length || 0,
                    "stats.total_wins": s.total_wins,
                    "stats.total_last_places": s.total_last_places,
                    "stats.win_rate": parseFloat(winRate.toFixed(2)),
                    "stats.last_place_rate": parseFloat(lastPlaceRate.toFixed(2)),
                    "stats.last_played_at": s.last_played,
                    "stats.last_played_game": lastPlayedGame,
                    "stats.least_recently_played_game": leastRecentlyPlayedGame,
                    "stats.most_played_game": topPlayed,
                    "stats.most_won_game": topWon,
                    "stats.most_lost_game": topLost,
                    "stats.top_record_games": topRecordGames
                }
            });
        } else {
            await User.findByIdAndUpdate(userId, {
                $set: {
                    "stats.total_games_played": 0,
                    "stats.total_board_games_played": 0,
                    "stats.total_wins": 0,
                    "stats.total_last_places": 0,
                    "stats.win_rate": 0,
                    "stats.last_place_rate": 0,
                    "stats.last_played_at": null,
                    "stats.last_played_game": null,
                    "stats.least_recently_played_game": null,
                    "stats.most_played_game": null,
                    "stats.most_won_game": null,
                    "stats.most_lost_game": null,
                    "stats.top_record_games": []
                }
            });
        }
    }));
};

/**
 * Điều phối việc tính toán lại thống kê
 */
export const _updateMatchStats = async ({
    boardGameId,
    userIds,
    groupId,
}: {
    boardGameId: mongoose.Types.ObjectId | string;
    userIds: (mongoose.Types.ObjectId | string)[];
    groupId?: mongoose.Types.ObjectId | string;
}) => {
    // Tìm các user có thể đang nắm giữ record của boardGameId này để cập nhật nếu bị phá kỷ lục
    const bgObjId = new mongoose.Types.ObjectId(boardGameId.toString());
    const usersWithRecordsOnGame = await User.find({ "stats.top_record_games.board_game_id": bgObjId }, "_id");
    const allUserIdsToUpdate = Array.from(new Set([...userIds.map(id => id.toString()), ...usersWithRecordsOnGame.map(u => u._id.toString())]));

    const promises: Promise<any>[] = [
        _updateBoardGameStats(boardGameId),
        _updateUserStats(allUserIdsToUpdate)
    ];

    if (groupId) {
        promises.push(_updateGroupBoardGameStats(groupId, boardGameId));
        for (const uId of allUserIdsToUpdate) {
            promises.push(_updateGroupMemberStats(groupId, uId));
        }
    }

    await Promise.all(promises);
};

/**
 * Tính toán lại toàn bộ thống kê cho tất cả User và Board Game
 */
export const recalculateAllStatsLogic = async (context?: AuditContext) => {
    const [boardGames, users] = await Promise.all([
        BoardGame.find({}, '_id'),
        User.find({ role: { $ne: 'ADMIN' } }, '_id')
    ]);

    for (const bg of boardGames) {
        await _updateBoardGameStats(bg._id);
    }

    const userIds = users.map(u => u._id);
    const BATCH_SIZE = 5;
    for (let i = 0; i < userIds.length; i += BATCH_SIZE) {
        const batch = userIds.slice(i, i + BATCH_SIZE);
        await _updateUserStats(batch);
    }

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "RECALCULATE_STATS",
        resource: "SYSTEM",
        summary: `Người dùng ${context?.actor?.name || "System"} yêu cầu tính toán lại toàn bộ thống kê hệ thống`,
        before: null,
        after: null
    });
};
