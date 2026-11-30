import { Router } from 'express';
import { getMedalIcons, updateMedalIcons } from '../../controllers/setting.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

router.get('/medal-icons', getMedalIcons);
router.post('/medal-icons', protect, updateMedalIcons);

export default router;
