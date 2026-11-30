import mongoose from "mongoose";
import Match from "../models/Match";
import MatchPlayer from "../models/MatchPlayer";
import BoardGame from "../models/BoardGame";
import User from "../models/User";
import GroupMember from "../models/GroupMember";
import GroupBoardGame from "../models/GroupBoardGame";
import { getMatchesLogic } from "./match.service";

export const getDashboardDataLogic = async (groupId?: string) => {
    const matchQuery: any = {};
    if (groupId) {
        matchQuery.group_id = new mongoose.Types.ObjectId(groupId);
    }

    // 1. Tìm các trận đấu thuộc nhóm đã hoàn thành (đã ghi điểm & có rank)
    const groupMatchIds = await Match.find(matchQuery).distinct("_id");
    const completedMatchIds = await MatchPlayer.distinct("match_id", { 
        match_id: { $in: groupMatchIds },
        rank: { $exists: true, $ne: null } 
    });

    const now = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(now.getDate() - 7);

    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(now.getDate() - 14);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);

    // 2. Tính các con số summary cơ bản theo nhóm
    let totalGamesPromise: Promise<number>;
    if (groupId) {
        totalGamesPromise = GroupBoardGame.countDocuments({ group_id: new mongoose.Types.ObjectId(groupId) }).then(
            async (count) => {
                // Nếu nhóm chưa tạo tủ game riêng, fallback về tổng số board games chung
                return count > 0 ? count : BoardGame.countDocuments({});
            }
        );
    } else {
        totalGamesPromise = BoardGame.countDocuments({});
    }

    const totalPlayersPromise = groupId
        ? GroupMember.countDocuments({ group_id: new mongoose.Types.ObjectId(groupId) })
        : User.countDocuments({});

    const [totalGames, totalMatches, totalPlayers, matchesLast7Days, matchesLast30Days] = await Promise.all([
        totalGamesPromise,
        Match.countDocuments({ ...matchQuery, _id: { $in: completedMatchIds } }),
        totalPlayersPromise,
        Match.countDocuments({ ...matchQuery, _id: { $in: completedMatchIds }, play_date: { $gte: sevenDaysAgo } }),
        Match.countDocuments({ ...matchQuery, _id: { $in: completedMatchIds }, play_date: { $gte: thirtyDaysAgo } })
    ]);

    // 3. Người chơi hoạt động trong 30 ngày qua (active players)
    const recentCompletedMatches = await Match.find({
        ...matchQuery,
        _id: { $in: completedMatchIds },
        play_date: { $gte: thirtyDaysAgo }
    }).select("_id");
    const recentCompletedMatchIds = recentCompletedMatches.map(m => m._id);

    const activePlayersList = await MatchPlayer.distinct("user_id", {
        match_id: { $in: recentCompletedMatchIds }
    });
    const activePlayersLast30Days = activePlayersList.length;

    // 4. Tính toán xu hướng số trận tuần này vs tuần trước (weeklyTrend)
    const currentWeekMatches = matchesLast7Days;
    const previousWeekMatches = await Match.countDocuments({
        ...matchQuery,
        _id: { $in: completedMatchIds },
        play_date: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo }
    });

    let changePercent = 0;
    if (previousWeekMatches === 0) {
        changePercent = currentWeekMatches > 0 ? 100 : 0;
    } else {
        changePercent = parseFloat(((currentWeekMatches - previousWeekMatches) / previousWeekMatches * 100).toFixed(1));
    }

    const weeklyTrend = {
        current: currentWeekMatches,
        previous: previousWeekMatches,
        changePercent
    };

    // 5. Game chơi nhiều nhất trong 30 ngày qua (topGameThisMonth)
    const topGameAgg = await Match.aggregate([
        {
            $match: {
                ...matchQuery,
                _id: { $in: completedMatchIds },
                play_date: { $gte: thirtyDaysAgo }
            }
        },
        {
            $group: {
                _id: "$board_game_id",
                count: { $sum: 1 }
            }
        },
        { $sort: { count: -1 } },
        { $limit: 1 }
    ]);

    let topGameThisMonth = null;
    if (topGameAgg.length > 0) {
        const game = await BoardGame.findById(topGameAgg[0]._id).select("name thumbnail_url");
        if (game) {
            topGameThisMonth = {
                board_game_id: game._id,
                name: game.name,
                thumbnail_url: game.thumbnail_url || "",
                count: topGameAgg[0].count
            };
        }
    }

    // 6. Người chơi thắng nhiều nhất trong 30 ngày qua (topWinnerThisMonth)
    const topWinnerAgg = await MatchPlayer.aggregate([
        {
            $match: {
                match_id: { $in: recentCompletedMatchIds },
                is_winner: true
            }
        },
        {
            $group: {
                _id: "$user_id",
                wins: { $sum: 1 }
            }
        },
        { $sort: { wins: -1 } },
        { $limit: 1 }
    ]);

    let topWinnerThisMonth = null;
    if (topWinnerAgg.length > 0) {
        const user = await User.findById(topWinnerAgg[0]._id).select("name avatar_url");
        if (user) {
            topWinnerThisMonth = {
                user_id: user._id,
                name: user.name,
                avatar_url: user.avatar_url || "",
                wins: topWinnerAgg[0].wins
            };
        }
    }

    // 7. Tạo dữ liệu cho Charts
    // A. Số trận theo tháng trong 6 tháng qua (matchesByMonth)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const matches6Months = await Match.find({
        ...matchQuery,
        _id: { $in: completedMatchIds },
        play_date: { $gte: sixMonthsAgo }
    }).select("play_date");

    const monthsData: { [key: string]: number } = {};
    for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const monthStr = `Tháng ${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthsData[monthStr] = 0;
    }

    matches6Months.forEach(m => {
        const date = new Date(m.play_date);
        const monthStr = `Tháng ${String(date.getMonth() + 1).padStart(2, '0')}`;
        if (monthsData[monthStr] !== undefined) {
            monthsData[monthStr]++;
        }
    });

    const matchesByMonth = Object.keys(monthsData).map(month => ({
        month,
        count: monthsData[month]
    }));

    // B. Top 5 Games được chơi nhiều nhất từ trước tới nay
    const topGamesAgg = await Match.aggregate([
        { $match: { _id: { $in: completedMatchIds } } },
        { $group: { _id: "$board_game_id", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 }
    ]);
    const topGames = await Promise.all(topGamesAgg.map(async (item) => {
        const game = await BoardGame.findById(item._id).select("name");
        return {
            name: game?.name || "Game đã xóa",
            count: item.count
        };
    }));

    // C. Top 5 Players thắng nhiều nhất từ trước tới nay
    const topPlayersAgg = await MatchPlayer.aggregate([
        { $match: { match_id: { $in: completedMatchIds }, is_winner: true } },
        { $group: { _id: "$user_id", wins: { $sum: 1 } } },
        { $sort: { wins: -1 } },
        { $limit: 5 }
    ]);
    const topPlayers = await Promise.all(topPlayersAgg.map(async (item) => {
        const user = await User.findById(item._id).select("name");
        return {
            name: user?.name || "Người chơi đã xóa",
            wins: item.wins
        };
    }));

    // 8. 5 Trận đấu gần đây nhất (Recent Matches)
    const recentMatches = await getMatchesLogic({ group_id: groupId, limit: 5 });

    return {
        summary: {
            totalGames,
            totalMatches,
            totalPlayers,
            matchesLast7Days,
            matchesLast30Days,
            activePlayersLast30Days,
            weeklyTrend
        },
        topGameThisMonth,
        topWinnerThisMonth,
        charts: {
            matchesByMonth,
            topGames,
            topPlayers
        },
        recentMatches
    };
};
