import { Request, Response } from "express";
import { deleteFcmTokenLogic, saveFcmTokenLogic } from "../services/pushNotification.service";

export const saveFcmToken = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?._id?.toString();
        const userAgentHeader = req.headers["user-agent"];
        const userAgent = Array.isArray(userAgentHeader) ? userAgentHeader.join(" ") : userAgentHeader;
        const token = await saveFcmTokenLogic(userId, req.body?.token, userAgent);
        res.status(200).json({ success: true, data: { id: token._id } });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
};

export const deleteFcmToken = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?._id?.toString();
        const result = await deleteFcmTokenLogic(userId, req.body?.token);
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(400).json({ success: false, message: error.message });
    }
};
