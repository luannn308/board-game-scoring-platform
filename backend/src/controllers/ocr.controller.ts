import { Request, Response } from 'express';
import { parseScorecardMockLogic } from '../services/ocr.service';

export const parseScorecardMock = async (req: Request, res: Response) => {
  try {
    const data = await parseScorecardMockLogic();

    res.status(200).json({
      success: true,
      message: 'OCR processed successfully (MOCK)',
      data
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
