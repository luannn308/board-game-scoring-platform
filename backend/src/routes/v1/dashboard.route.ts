import { Router } from 'express';
import { getDashboardData } from '../../controllers/dashboard.controller';
import { protect } from '../../middlewares/auth.middleware';
import { requireGroupContext } from '../../middlewares/group.middleware';

const router = Router();

router.use(protect, requireGroupContext);
router.get('/', protect, getDashboardData);

export default router;
