import { registerJobHandler } from '../services/job.service';
import { _updateMatchStats, _updateBoardGameStats } from '../services/stats.service';
import { sendMatchResultEmail } from '../services/email.service';
import User from '../models/User';

export const initJobs = () => {
    console.log('📦 [Jobs] Registering all job handlers...');

    registerJobHandler('UPDATE_MATCH_STATS', async (data) => {
        await _updateMatchStats(data);
    });

    registerJobHandler('UPDATE_BOARD_GAME_OVERVIEW', async (data) => {
        const { boardGameId } = data;
        if (boardGameId) {
            await _updateBoardGameStats(boardGameId);
        }
    });

    registerJobHandler('SEND_MATCH_RESULT_EMAIL', async (data) => {
        const { matchData, players } = data;
        let finalPlayers = players || [];

        // Nếu players chưa có email, worker sẽ tự tra cứu ngầm thông tin user mà không làm chậm request chính
        if (finalPlayers.length > 0 && finalPlayers.some((p: any) => !p.email && p.user_id)) {
            const userIds = finalPlayers.map((p: any) => p.user_id);
            const users = await User.find({ _id: { $in: userIds } }, "name email").lean();
            const userMap = new Map(users.map((u: any) => [u._id.toString(), u]));

            finalPlayers = finalPlayers.map((p: any) => {
                const u = userMap.get(p.user_id.toString());
                return {
                    name: p.name || u?.name || "N/A",
                    email: p.email || u?.email,
                    total_score: p.total_score,
                    rank: p.rank,
                    is_winner: p.is_winner,
                };
            });
        }

        if (matchData && finalPlayers.length > 0) {
            await sendMatchResultEmail(matchData, finalPlayers);
        }
    });
};
