import mongoose from "mongoose";
import MatchPlayer from "../models/MatchPlayer";

/**
 * Helper: Cập nhật điểm số chi tiết cho từng player từ dữ liệu request
 */
export const _updateIndividualScores = async (matchId: mongoose.Types.ObjectId, player_scores: any[]) => {
    for (const ps of player_scores) {
        const playerId = ps.user_id;
        if (!playerId) continue;

        const player = await MatchPlayer.findOne({
            user_id: new mongoose.Types.ObjectId(playerId),
            match_id: matchId,
        });

        if (player) {
            if (ps.scores) {
                Object.entries(ps.scores).forEach(([key, value]) => {
                    player.scores.set(key, value as number);
                });
            }
            if (ps.faction_id !== undefined) {
                player.faction_id = ps.faction_id ? String(ps.faction_id).trim() : undefined;
            }
            await player.save();
        }
    }
};

/**
 * Helper: Tính toán lại tổng điểm cho tất cả player trong trận đấu dựa trên loại hình tính điểm
 */
export const _calculateTotalScores = async (matchId: mongoose.Types.ObjectId, boardGame: any) => {
    const { scoring_type, score_columns } = boardGame;
    const allMatchPlayers = await MatchPlayer.find({ match_id: matchId });

    for (const player of allMatchPlayers) {
        let total = 0;
        const scores = player.scores;

        if (scoring_type === "COLUMN_BASED") {
            const validColumnIds = new Set(score_columns.map((col: any) => col.id));
            if (scores) {
                scores.forEach((value: number, key: string) => {
                    if (validColumnIds.has(key)) {
                        total += value;
                    }
                });
            }
        } else if (scoring_type === "WINNER_ONLY") {
            total = player.total_score || 0;
        } else if (scoring_type === "TOTAL_SCORE_ONLY") {
            const totalColumnId = score_columns[0]?.id || "total";
            total = scores.get(totalColumnId) || 0;
        }

        player.total_score = total;
        await player.save();
    }
    return allMatchPlayers;
};

/**
 * Helper: Xếp hạng và xác định người chiến thắng
 */
export const _rankAndFinalizePlayers = async (players: any[]) => {
    players.sort((a, b) => (b.total_score || 0) - (a.total_score || 0));

    let currentRank = 1;
    for (let i = 0; i < players.length; i++) {
        if (i > 0 && (players[i].total_score || 0) < (players[i - 1].total_score || 0)) {
            currentRank = i + 1;
        }
        players[i].rank = currentRank;
        players[i].is_winner = currentRank === 1;
        await players[i].save();
    }
    return players;
};

/**
 * Helper: Xử lý kết quả cho loại hình WINNER_ONLY (chỉ xác định thắng/thua)
 */
export const _finalizeWinnerOnlyPlayers = async (players: any[], winner_ids: string[], resetScores: boolean = false) => {
    for (const mp of players) {
        const isWinner = winner_ids.includes(mp.user_id.toString());
        mp.is_winner = isWinner;
        mp.rank = isWinner ? 1 : 2;
        mp.total_score = isWinner ? 1 : 0;
        if (resetScores) {
            mp.scores = new Map();
        }
        await mp.save();
    }
    return players;
};
