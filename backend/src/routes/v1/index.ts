import { Router } from 'express';
import userRoutes from './users.route';
import boardGameRoutes from './boardGames.route';
import matchRoutes from './matches.route';
import ocrRoutes from './ocr.route';
import uploadRoutes from './upload.route';
import categoryRoutes from './categories.route';
import authRoutes from './auth.route';
import adminRoutes from '../admin.routes';
import leaderboardRoutes from './leaderboard.route';
import dashboardRoutes from './dashboard.route';
import auditLogRoutes from './auditLog.route';
import settingsRoutes from './settings.route';
import notificationRoutes from './notifications.route';
import groupRoutes from './groups.route';
import publicRoutes from './public.route';

const router = Router();

router.use('/public', publicRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/users', userRoutes);
router.use('/board-games', boardGameRoutes);
router.use('/matches', matchRoutes);
router.use('/leaderboard', leaderboardRoutes);
router.use('/ocr', ocrRoutes);
router.use('/upload', uploadRoutes);
router.use('/categories', categoryRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/settings', settingsRoutes);
router.use('/notifications', notificationRoutes);
router.use('/groups', groupRoutes);

export default router;
