import { Router } from 'express';
import { parseScorecardMock } from '../../controllers/ocr.controller';

const router = Router();

router.post('/parse-scorecard', parseScorecardMock);

export default router;
