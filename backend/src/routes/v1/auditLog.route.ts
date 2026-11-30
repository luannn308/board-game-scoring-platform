import express from "express";
import { getAuditLogs } from "../../controllers/auditLog.controller";
import { protect, authorize } from "../../middlewares/auth.middleware";

const router = express.Router();

// Chỉ Admin mới được truy cập lịch sử Audit Log
router.route("/")
  .get(protect, authorize("ADMIN"), getAuditLogs);

export default router;
