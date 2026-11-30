import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import {
  getMyGroups,
  getGroupById,
  createGroup,
  joinGroupByInviteCode,
  approveGroupMember,
  rejectGroupMember,
  updateGroupMemberPermissions,
  getGroupMembers,
  createVirtualMember,
  deleteGroupMember,
  linkVirtualMember,
  getGroupBoardGames,
  addBoardGameToGroup,
  quickCreateGroupBoardGame,
  removeBoardGameFromGroup,
} from '../../controllers/group.controller';

const router = Router();

router.get('/my-groups', protect, getMyGroups);
router.post('/join', protect, joinGroupByInviteCode);
router.post('/', protect, createGroup);
router.get('/:id', protect, getGroupById);
router.get('/:id/members', protect, getGroupMembers);
router.post('/:id/members/virtual', protect, createVirtualMember);
router.patch('/:id/members/:memberId/approve', protect, approveGroupMember);
router.patch('/:id/members/:memberId/reject', protect, rejectGroupMember);
router.patch('/:id/members/:memberId/permissions', protect, updateGroupMemberPermissions);
router.delete('/:id/members/:memberId', protect, deleteGroupMember);
router.post('/:id/members/:memberId/link', protect, linkVirtualMember);

// Group Board Games routes
router.get('/:id/board-games', protect, getGroupBoardGames);
router.post('/:id/board-games/quick-create', protect, quickCreateGroupBoardGame);
router.post('/:id/board-games', protect, addBoardGameToGroup);
router.delete('/:id/board-games/:gameId', protect, removeBoardGameFromGroup);

export default router;
