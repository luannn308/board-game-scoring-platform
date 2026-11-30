import { Router } from 'express';
import { 
  getBoardGames, 
  getBoardGameById,
  getBoardGameOverview,
  getMyBoardGameRecord,
  getBoardGameLeaderboard,
  getBoardGameMatches,
  createBoardGame,
  updateBoardGame,
  deleteBoardGame
} from '../../controllers/boardGame.controller';
import { protect } from '../../middlewares/auth.middleware';
import { checkPermission } from '../../middlewares/permission.middleware';
import { requireGroupContext } from '../../middlewares/group.middleware';

const router = Router();

router.use(protect, requireGroupContext);

router.get('/', protect, checkPermission('BOARDGAME', 'READ'), getBoardGames);
router.get('/:id/overview', protect, checkPermission('BOARDGAME', 'READ'), getBoardGameOverview);
router.get('/:id/my-record', protect, checkPermission('BOARDGAME', 'READ'), getMyBoardGameRecord);
router.get('/:id/leaderboard', protect, checkPermission('BOARDGAME', 'READ'), getBoardGameLeaderboard);
router.get('/:id/matches', protect, checkPermission('BOARDGAME', 'READ'), getBoardGameMatches);
router.get('/:id', protect, checkPermission('BOARDGAME', 'READ'), getBoardGameById);
router.post('/', protect, checkPermission('BOARDGAME', 'CREATE'), createBoardGame);
router.patch('/:id', protect, checkPermission('BOARDGAME', 'EDIT'), updateBoardGame);
router.delete('/:id', protect, checkPermission('BOARDGAME', 'DELETE'), deleteBoardGame);

export default router;
