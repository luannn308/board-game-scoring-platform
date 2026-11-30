import { Request, Response } from "express";
import { cache } from "../utils/cache";
import { getUsersPaginatedLogic } from "../services/user.service";
import {
    getBoardGamesPaginatedLogic,
    approveBoardGameLogic,
    rejectBoardGameLogic,
} from "../services/boardGame.service";
import { getAllGroupsForAdminLogic, updateGroupStatusLogic } from "../services/group.service";
import { getMatchesPaginatedLogic } from "../services/match.service";
import { recalculateAllStatsLogic } from "../services/stats.service";
import { createAuditLog } from "../utils/auditLogger";
import { extractAuditContext } from "../utils/request";

export const flushCache = (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        cache.flush();

        // Ghi audit log
        createAuditLog({
            context,
            action: "FLUSH_CACHE",
            resource: "SYSTEM",
            summary: `Người dùng ${context?.actor?.name || "System"} đã xoá toàn bộ cache hệ thống`,
            before: null,
            after: null
        });

        res.status(200).json({ 
            success: true, 
            message: "Toàn bộ Cache đã được xóa sạch sành sanh! 💥",
            timestamp: new Date().toISOString()
        });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Tính toán lại toàn bộ thống kê dựa trên dữ liệu thật trong Database
 */
export const recalculateStats = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        await recalculateAllStatsLogic(context);

        cache.flush();

        res.status(200).json({ 
            success: true, 
            message: "Dữ liệu thống kê đã được làm sạch và tính toán lại chính xác từ lịch sử! ✨"
        });
    } catch (error: any) {
        console.error("Lỗi Recalculate Stats:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Lấy danh sách users có phân trang cho Admin
 */
export const getUsers = async (req: Request, res: Response) => {
    try {
        const { page, limit, search } = req.query;
        const result = await getUsersPaginatedLogic(
            { search }, 
            {
                page: page ? parseInt(page as string) : undefined,
                limit: limit ? parseInt(limit as string) : undefined
            }
        );
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Lấy danh sách board games có phân trang cho Admin
 */
export const getBoardGames = async (req: Request, res: Response) => {
    try {
        const { page, limit, search, playerCount, categoryIds, playTime, sortBy, approvalStatus } = req.query;
        const result = await getBoardGamesPaginatedLogic(
            { search, playerCount, categoryIds, playTime, sortBy, approvalStatus },
            {
                page: page ? parseInt(page as string) : undefined,
                limit: limit ? parseInt(limit as string) : undefined
            }
        );
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Phê duyệt board game vào Thư viện tổng
 */
export const approveBoardGame = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const id = String(req.params.id);
        const result = await approveBoardGameLogic(id, req.body, context);
        res.status(200).json({
            success: true,
            message: "Phê duyệt Board Game vào Thư viện tổng thành công! 🎉",
            data: result,
        });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
};

/**
 * Từ chối board game kèm lý do
 */
export const rejectBoardGame = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const id = String(req.params.id);
        const { reason } = req.body;
        const result = await rejectBoardGameLogic(id, reason, context);
        res.status(200).json({
            success: true,
            message: "Đã từ chối Board Game kèm lý do thành công.",
            data: result,
        });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
};

/**
 * Lấy danh sách tất cả các nhóm trên hệ thống cho Super-Admin
 */
export const getGroups = async (req: Request, res: Response) => {
    try {
        const { page, limit, search, status } = req.query;
        const result = await getAllGroupsForAdminLogic(
            { search: search as string, status: status as string },
            {
                page: page ? parseInt(page as string, 10) : undefined,
                limit: limit ? parseInt(limit as string, 10) : undefined,
            }
        );
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Cập nhật trạng thái nhóm (ACTIVE / SUSPENDED)
 */
export const updateGroupStatus = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const id = String(req.params.id);
        const { status } = req.body;
        const result = await updateGroupStatusLogic(id, status, context);
        res.status(200).json({
            success: true,
            message: "Cập nhật trạng thái nhóm thành công! ✨",
            data: result,
        });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
};

/**
 * Lấy danh sách matches có phân trang cho Admin
 */
export const getMatches = async (req: Request, res: Response) => {
    try {
        const { page, limit, board_game_id, user_id, search, start_date, end_date } = req.query;
        const groupId = (req as any).group?._id?.toString();
        const result = await getMatchesPaginatedLogic(
            { group_id: groupId, board_game_id: board_game_id as string, user_id: user_id as string, search: search as string, start_date: start_date as string, end_date: end_date as string },
            {
                page: page ? parseInt(page as string) : undefined,
                limit: limit ? parseInt(limit as string) : undefined
            }
        );
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};
