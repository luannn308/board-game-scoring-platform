import { Router } from 'express';
import { 
  createMatch, 
  createFullMatch, 
  getMatch, 
  bulkUpdateScores, 
  getMatches, 
  deleteMatch,
  getMatchComments,
  createMatchComment,
  deleteMatchComment,
  getMatchEmailPreview,
  sendTestEmailController
} from '../../controllers/match.controller';
import { protect } from '../../middlewares/auth.middleware';
import { checkPermission } from '../../middlewares/permission.middleware';
import { requireGroupContext } from '../../middlewares/group.middleware';

const router = Router();

// Xác thực user trước khi kiểm tra ngữ cảnh Nhóm
router.use(protect, requireGroupContext);

router.get('/', protect, checkPermission('MATCH', 'READ'), getMatches);
router.post('/', protect, checkPermission('MATCH', 'CREATE'), createMatch);
router.post('/full', protect, checkPermission('MATCH', 'CREATE'), createFullMatch);
router.get('/:id', protect, checkPermission('MATCH', 'READ'), getMatch);
router.get('/:id/comments', protect, checkPermission('MATCH', 'READ'), getMatchComments);
router.post('/:id/comments', protect, checkPermission('MATCH', 'READ'), createMatchComment);
router.delete('/:id/comments/:commentId', protect, checkPermission('MATCH', 'READ'), deleteMatchComment);
router.get('/:id/preview-email', protect, checkPermission('MATCH', 'READ'), getMatchEmailPreview);
router.post('/:id/send-test-email', protect, checkPermission('MATCH', 'EDIT'), sendTestEmailController);
router.put('/:match_id/scores', protect, checkPermission('MATCH', 'EDIT'), bulkUpdateScores);
router.delete('/:id', protect, checkPermission('MATCH', 'DELETE'), deleteMatch);

export default router;
