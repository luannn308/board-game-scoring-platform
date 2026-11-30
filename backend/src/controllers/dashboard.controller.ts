import { Request, Response } from "express";
import { getDashboardDataLogic } from "../services/dashboard.service";

export const getDashboardData = async (req: Request, res: Response) => {
    try {
        const groupId = (req as any).group?._id?.toString();
        const data = await getDashboardDataLogic(groupId);
        res.status(200).json({ success: true, data });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};
