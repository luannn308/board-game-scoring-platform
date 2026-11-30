import { Request, Response } from "express";
import {
    syncUserLogic,
    getUserByIdLogic,
    getUsersLogic,
    createUserLogic,
    updateUserLogic,
    deleteUserLogic,
    getCurrentUserProfileLogic,
    getUserGameStatsLogic,
    getUserMatchesLogic,
    getUserProfileLogic,
    updateUserProfileLogic,
} from "../services/user.service";
import { extractAuditContext } from "../utils/request";

export const getCurrentUser = async (req: any, res: Response) => {
    try {
        const user = await getCurrentUserProfileLogic(req.user._id);
        res.status(200).json({ success: true, data: user });
    } catch (error: any) {
        const status = error.message === "User not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const syncUser = async (req: Request, res: Response) => {
    try {
        const { email, name, avatar_url } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: "Email is required" });
        }

        const context = extractAuditContext(req);
        const user = await syncUserLogic(email, name, avatar_url, context);
        res.status(200).json({ success: true, data: user });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getUser = async (req: Request, res: Response) => {
    try {
        const user = await getUserByIdLogic(req.params.id as string);
        res.status(200).json({ success: true, data: user });
    } catch (error: any) {
        const status = error.message === "User not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getUserProfile = async (req: Request, res: Response) => {
    try {
        const groupId = (req as any).group?._id?.toString();
        const user = await getUserProfileLogic(req.params.id as string, groupId);
        res.status(200).json({ success: true, data: user });
    } catch (error: any) {
        const status = error.message === "User not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getUserGameStats = async (req: Request, res: Response) => {
    try {
        const { page, limit } = req.query;
        const groupId = (req as any).group?._id?.toString();
        const stats = await getUserGameStatsLogic(req.params.id as string, {
            groupId,
            page: page ? parseInt(page as string, 10) : undefined,
            limit: limit ? parseInt(limit as string, 10) : undefined,
        });
        res.status(200).json({ success: true, data: stats });
    } catch (error: any) {
        const status = error.message === "User not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getUserMatches = async (req: Request, res: Response) => {
    try {
        const { page, limit, board_game_id, start_date, end_date, result } = req.query;
        const groupId = (req as any).group?._id?.toString();
        const matches = await getUserMatchesLogic(
            req.params.id as string,
            {
                group_id: groupId,
                board_game_id: board_game_id as string,
                start_date: start_date as string,
                end_date: end_date as string,
                result: (result as any) || "all",
            },
            {
                page: page ? parseInt(page as string, 10) : undefined,
                limit: limit ? parseInt(limit as string, 10) : undefined,
            },
        );
        res.status(200).json({ success: true, data: matches });
    } catch (error: any) {
        const status = error.message === "User not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getUsers = async (req: Request, res: Response) => {
    try {
        const { limit, search, sortBy } = req.query;
        const users = await getUsersLogic(
            { role: { $ne: "ADMIN" } },
            limit ? parseInt(limit as string) : undefined,
            search as string,
            sortBy as string
        );
        res.status(200).json({ success: true, data: users });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getAllUsers = async (req: Request, res: Response) => {
    try {
        const { limit, search, sortBy } = req.query;
        const users = await getUsersLogic(
            {},
            limit ? parseInt(limit as string) : undefined,
            search as string,
            sortBy as string
        );
        res.status(200).json({ success: true, data: users });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const createUser = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const user = await createUserLogic(req.body, context);
        res.status(201).json({ success: true, data: user });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const updateUser = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const user = await updateUserLogic(req.params.id as string, req.body, context);
        res.status(200).json({ success: true, data: user });
    } catch (error: any) {
        const status = error.message === "User not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const deleteUser = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        await deleteUserLogic(req.params.id as string, context);
        res.status(200).json({ success: true, message: "User deleted successfully" });
    } catch (error: any) {
        const status = error.message === "User not found" ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};
export const updateMyProfile = async (req: any, res: Response) => {
    try {
        const { name, email, avatar_url } = req.body;
        const context = extractAuditContext(req);
        const user = await updateUserProfileLogic(req.user._id, { name, email, avatar_url }, context);
        res.status(200).json({ success: true, data: user });
    } catch (error: any) {
        let status = 500;
        if (error.message === "User not found") status = 404;
        if (error.message === "Email đã được sử dụng bởi tài khoản khác") status = 400;
        
        res.status(status).json({ success: false, message: error.message });
    }
};
