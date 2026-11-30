import mongoose, { Schema, Document } from "mongoose";

export interface IAuditLog extends Document {
  actor_user_id?: mongoose.Types.ObjectId;
  actor_name: string; // "System" hoặc Tên User thực hiện
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "RECALCULATE_STATS" | "FLUSH_CACHE";
  resource: "MATCH" | "BOARDGAME" | "USER" | "CATEGORY" | "TOURNAMENT" | "SYSTEM";
  resource_id?: mongoose.Types.ObjectId;
  summary: string;
  before?: Record<string, any>;
  after?: Record<string, any>;
  metadata?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  createdAt: Date;
}

const AuditLogSchema: Schema = new Schema(
  {
    actor_user_id: { type: Schema.Types.ObjectId, ref: "User", required: false },
    actor_name: { type: String, required: true, default: "System" },
    action: { 
      type: String, 
      required: true, 
      enum: ["CREATE", "UPDATE", "DELETE", "LOGIN", "RECALCULATE_STATS", "FLUSH_CACHE"] 
    },
    resource: { 
      type: String, 
      required: true, 
      enum: ["MATCH", "BOARDGAME", "USER", "CATEGORY", "TOURNAMENT", "SYSTEM"] 
    },
    resource_id: { type: Schema.Types.ObjectId, required: false },
    summary: { type: String, required: true },
    before: { type: Schema.Types.Mixed, required: false },
    after: { type: Schema.Types.Mixed, required: false },
    metadata: { type: Schema.Types.Mixed, required: false },
    ip_address: { type: String, required: false },
    user_agent: { type: String, required: false }
  },
  { 
    timestamps: { createdAt: true, updatedAt: false }, // Chỉ lưu log một lần (Append-only)
    versionKey: false 
  }
);

// Tạo Index để tối ưu hoá việc truy vấn filter lịch sử log trong Admin UI
AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ actor_name: "text", summary: "text" });
AuditLogSchema.index({ action: 1, resource: 1 });

export default mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
