import { Request, Response } from "express";
import { getGlobalLeaderboardLogic } from "../services/leaderboard.service";

export const getGlobalLeaderboard = async (req: Request, res: Response) => {
    try {
        const { board_game_id, start_date, end_date, min_matches, sort, page, limit } = req.query;
        const groupId = (req as any).group?._id?.toString();
        const leaderboard = await getGlobalLeaderboardLogic(
            {
                group_id: groupId,
                board_game_id: board_game_id as string,
                start_date: start_date as string,
                end_date: end_date as string,
                min_matches: min_matches ? parseInt(min_matches as string, 10) : undefined,
                sort: sort as any,
            },
            {
                page: page ? parseInt(page as string, 10) : undefined,
                limit: limit ? parseInt(limit as string, 10) : undefined,
            },
        );

        res.status(200).json({ success: true, data: leaderboard });
    } catch (error: any) {
        const status = error.message.includes("Invalid") ? 400 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};
