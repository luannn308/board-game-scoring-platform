import { Router } from "express";
import { deleteFcmToken, saveFcmToken } from "../../controllers/notification.controller";
import { protect } from "../../middlewares/auth.middleware";

const router = Router();

router.post("/fcm-token", protect, saveFcmToken);
router.delete("/fcm-token", protect, deleteFcmToken);

export default router;
