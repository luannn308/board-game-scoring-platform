import { Router } from "express";
import {
    flushCache,
    recalculateStats,
    getUsers,
    getBoardGames,
    approveBoardGame,
    rejectBoardGame,
    getGroups,
    updateGroupStatus,
    getMatches,
} from "../controllers/admin.controller";
import { protect, authorize } from "../middlewares/auth.middleware";
import { requireGroupContext } from "../middlewares/group.middleware";

const router = Router();

// Toàn bộ Admin routes yêu cầu đã đăng nhập và có role ADMIN
router.use(protect, authorize("ADMIN"), requireGroupContext);

router.post("/cache/flush", flushCache);
router.post("/stats/recalculate", recalculateStats);

router.get("/users", getUsers);
router.get("/board-games", getBoardGames);
router.patch("/board-games/:id/approve", approveBoardGame);
router.patch("/board-games/:id/reject", rejectBoardGame);

router.get("/groups", getGroups);
router.patch("/groups/:id/status", updateGroupStatus);

router.get("/matches", getMatches);

export default router;
