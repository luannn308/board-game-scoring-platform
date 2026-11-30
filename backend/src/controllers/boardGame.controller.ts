import { Request, Response } from "express";
import {
    getAllBoardGamesLogic,
    getBoardGamesPaginatedLogic,
    getBoardGameByIdLogic,
    getBoardGameOverviewLogic,
    getUserGameRecord,
    getBoardGameLeaderboardLogic,
    getBoardGameMatchesLogic,
    createBoardGameLogic,
    updateBoardGameLogic,
    deleteBoardGameLogic,
} from "../services/boardGame.service";
import { extractAuditContext } from "../utils/request";

export const getBoardGames = async (req: Request, res: Response) => {
    try {
        const { page, limit, ...filters } = req.query;

        if (page !== undefined || limit !== undefined) {
            const parsedPage = page ? Math.max(1, parseInt(page as string, 10)) : 1;
            const parsedLimit = limit ? Math.max(1, Math.min(parseInt(limit as string, 10), 100)) : 10;

            const result = await getBoardGamesPaginatedLogic(filters, {
                page: parsedPage,
                limit: parsedLimit,
            });

            return res.status(200).json({
                success: true,
                count: result.results.length,
                data: result.results,
                results: result.results,
                page: result.page,
                limit: result.limit,
                totalResults: result.totalResults,
                totalPages: result.totalPages,
                pagination: {
                    page: result.page,
                    limit: result.limit,
                    totalResults: result.totalResults,
                    totalPages: result.totalPages,
                },
            });
        }

        const games = await getAllBoardGamesLogic(req.query);
        res.status(200).json({ success: true, data: games });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getBoardGameById = async (req: Request, res: Response) => {
    try {
        const game = await getBoardGameByIdLogic(req.params.id as string);
        res.status(200).json({ success: true, data: game });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getBoardGameOverview = async (req: Request, res: Response) => {
    try {
        const leaderboardLimit = req.query.leaderboardLimit
            ? parseInt(req.query.leaderboardLimit as string, 10)
            : undefined;
        const userId = (req as any).user?._id;
        const groupId = (req as any).group?._id?.toString();
        const game = await getBoardGameOverviewLogic(req.params.id as string, { leaderboardLimit, userId, groupId });
        res.status(200).json({ success: true, data: game });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getMyBoardGameRecord = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?._id;
        const groupId = (req as any).group?._id?.toString();
        if (!userId) {
            return res.status(401).json({ success: false, message: "Vui lòng đăng nhập" });
        }
        const record = await getUserGameRecord(userId, req.params.id as string, groupId);
        res.status(200).json({ success: true, data: record });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getBoardGameLeaderboard = async (req: Request, res: Response) => {
    try {
        const { page, limit, sort, order, min_matches, start_date, end_date } = req.query;
        const groupId = (req as any).group?._id?.toString();
        const leaderboard = await getBoardGameLeaderboardLogic(
            req.params.id as string,
            {
                group_id: groupId,
                sort: sort as any,
                order: order as any,
                min_matches: min_matches ? parseInt(min_matches as string, 10) : undefined,
                start_date: start_date as string,
                end_date: end_date as string,
            },
            {
                page: page ? parseInt(page as string, 10) : undefined,
                limit: limit ? parseInt(limit as string, 10) : undefined,
            },
        );
        res.status(200).json({ success: true, data: leaderboard });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getBoardGameMatches = async (req: Request, res: Response) => {
    try {
        const { page, limit, start_date, end_date } = req.query;
        const groupId = (req as any).group?._id?.toString();
        const matches = await getBoardGameMatchesLogic(
            req.params.id as string,
            {
                group_id: groupId,
                start_date: start_date as string,
                end_date: end_date as string,
            },
            {
                page: page ? parseInt(page as string, 10) : undefined,
                limit: limit ? parseInt(limit as string, 10) : undefined,
            },
        );
        res.status(200).json({ success: true, data: matches });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const createBoardGame = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const newGame = await createBoardGameLogic(req.body, context);
        res.status(201).json({ success: true, data: newGame });
    } catch (error: any) {
        const status = error.message.includes("required") ? 400 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const updateBoardGame = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const updatedGame = await updateBoardGameLogic(req.params.id as string, req.body, context);
        res.status(200).json({ success: true, data: updatedGame });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 400;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const deleteBoardGame = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const result = await deleteBoardGameLogic(req.params.id as string, context);
        res.status(200).json({ success: true, message: result.message });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};
