import { Router } from 'express';
import {
    syncUser,
    getUser,
    getUsers,
    getAllUsers,
    createUser,
    updateUser,
    deleteUser,
    getCurrentUser,
    updateMyProfile,
    getUserGameStats,
    getUserMatches,
    getUserProfile,
} from '../../controllers/user.controller';
import { protect } from '../../middlewares/auth.middleware';
import { checkPermission } from '../../middlewares/permission.middleware';
import { requireGroupContext } from '../../middlewares/group.middleware';

const router = Router();

router.post('/sync', requireGroupContext, syncUser);

router.get('/me', protect, getCurrentUser);
router.post('/me', protect, updateMyProfile);
router.patch('/me', protect, updateMyProfile);

router.use(protect, requireGroupContext);

router.get('/', protect, checkPermission('USER', 'READ'), getUsers);
router.get('/all', protect, checkPermission('USER', 'READ'), getAllUsers);
router.post('/', protect, checkPermission('USER', 'CREATE'), createUser);
router.get('/:id/profile', protect, checkPermission('USER', 'READ'), getUserProfile);
router.get('/:id/game-stats', protect, checkPermission('USER', 'READ'), getUserGameStats);
router.get('/:id/matches', protect, checkPermission('USER', 'READ'), getUserMatches);
router.get('/:id', protect, checkPermission('USER', 'READ'), getUser);
router.patch('/:id', protect, checkPermission('USER', 'EDIT'), updateUser);
router.delete('/:id', protect, checkPermission('USER', 'DELETE'), deleteUser);

export default router;
