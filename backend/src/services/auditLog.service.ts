import AuditLog from "../models/AuditLog";
import { formatPagination } from "../utils/pagination";
import { escapeRegex } from "../utils/string";

export interface AuditLogFilter {
  actor?: string;
  action?: string;
  resource?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const getAuditLogsLogic = async (filters: AuditLogFilter) => {
  const { actor, action, resource, startDate, endDate, search, page = 1, limit = 10 } = filters;

  const query: any = {};

  if (typeof actor === "string" && actor.trim()) {
    query.actor_name = { $regex: escapeRegex(actor.trim()), $options: "i" };
  }

  if (action) {
    query.action = action;
  }

  if (resource) {
    query.resource = resource;
  }

  // Date range filter
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) {
      query.createdAt.$gte = new Date(startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      if (endDate.length <= 10) { // e.g., "2026-05-20"
        end.setHours(23, 59, 59, 999);
      }
      query.createdAt.$lte = end;
    }
  }

  // Text search
  if (search) {
    query.$text = { $search: search };
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [logs, total] = await Promise.all([
    AuditLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    AuditLog.countDocuments(query),
  ]);

  return formatPagination(logs, total, Number(page), Number(limit));
};
