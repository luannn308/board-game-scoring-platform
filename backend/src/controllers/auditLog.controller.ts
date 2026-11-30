import { Request, Response } from "express";
import { getAuditLogsLogic } from "../services/auditLog.service";

export const getAuditLogs = async (req: Request, res: Response) => {
  try {
    const { actor, action, resource, startDate, endDate, search, page, limit } = req.query;

    const logs = await getAuditLogsLogic({
      actor: actor as string,
      action: action as string,
      resource: resource as string,
      startDate: startDate as string,
      endDate: endDate as string,
      search: search as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    res.status(200).json({ success: true, data: logs });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
