import { Router } from "express";
import { getGlobalLeaderboard } from "../../controllers/leaderboard.controller";
import { protect } from "../../middlewares/auth.middleware";
import { checkPermission } from "../../middlewares/permission.middleware";
import { requireGroupContext } from "../../middlewares/group.middleware";

const router = Router();

router.use(protect, requireGroupContext);

router.get("/", protect, checkPermission("USER", "READ"), getGlobalLeaderboard);

export default router;
