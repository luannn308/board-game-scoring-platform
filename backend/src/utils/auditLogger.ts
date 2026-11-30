import AuditLog from "../models/AuditLog";
import mongoose from "mongoose";

export interface AuditContext {
  actor?: {
    _id: string | mongoose.Types.ObjectId;
    name: string;
  };
  ip_address?: string;
  user_agent?: string;
}

interface CreateAuditLogParams {
  context?: AuditContext;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "RECALCULATE_STATS" | "FLUSH_CACHE";
  resource: "MATCH" | "BOARDGAME" | "USER" | "CATEGORY" | "TOURNAMENT" | "SYSTEM";
  resourceId?: string | mongoose.Types.ObjectId;
  summary: string;
  before?: any;
  after?: any;
  metadata?: any;
}

/**
 * Loại bỏ các trường nhạy cảm trước khi lưu vào database
 */
const sanitizeData = (data: any): any => {
  if (!data) return data;
  const clone = JSON.parse(JSON.stringify(data));
  const sensitiveFields = ["password", "token", "jwt", "secret", "oldpassword", "newpassword"];
  
  const mask = (obj: any) => {
    for (const key in obj) {
      if (sensitiveFields.includes(key.toLowerCase())) {
        obj[key] = "********";
      } else if (typeof obj[key] === "object" && obj[key] !== null) {
        mask(obj[key]);
      }
    }
  };
  
  mask(clone);
  return clone;
};

/**
 * Ghi nhận Audit Log vào Database (Fire-and-forget để tối ưu hiệu năng)
 */
export const createAuditLog = async (params: CreateAuditLogParams): Promise<void> => {
  try {
    const { context, action, resource, resourceId, summary, before, after, metadata } = params;

    const log = new AuditLog({
      actor_user_id: context?.actor?._id,
      actor_name: context?.actor?.name || "System",
      action,
      resource,
      resource_id: resourceId,
      summary,
      before: sanitizeData(before),
      after: sanitizeData(after),
      metadata,
      ip_address: context?.ip_address,
      user_agent: context?.user_agent,
    });

    await log.save();
  } catch (error) {
    // Chỉ ghi console error, tránh ném lỗi gây lỗi API nghiệp vụ
    console.error("[AuditLog Error] Lỗi ghi log:", error);
  }
};
