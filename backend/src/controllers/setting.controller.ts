import { Request, Response } from 'express';
import Setting from '../models/Setting';

export const getMedalIcons = async (req: Request, res: Response): Promise<void> => {
  try {
    const setting = await Setting.findOne({ key: 'medal_icons' });
    
    // Nếu chưa có cấu hình trong DB, trả về rỗng để Client tự lấy default
    const data = setting?.value || { first: '', second: '', third: '', quote: '' };

    res.status(200).json({
      success: true,
      data
    });
  } catch (error: any) {
    console.error('getMedalIcons Error:', error);
    res.status(500).json({
      success: false,
      message: 'Đã xảy ra lỗi khi lấy cấu hình icon',
      error: error.message
    });
  }
};

export const updateMedalIcons = async (req: Request, res: Response): Promise<void> => {
  try {
    const { first, second, third, quote } = req.body;

    const firstVal = typeof first === 'string' ? first : '';
    const secondVal = typeof second === 'string' ? second : '';
    const thirdVal = typeof third === 'string' ? third : '';
    const quoteVal = typeof quote === 'string' ? quote : '';

    // Cập nhật hoặc tạo mới key medal_icons
    const setting = await Setting.findOneAndUpdate(
      { key: 'medal_icons' },
      { value: { first: firstVal, second: secondVal, third: thirdVal, quote: quoteVal } },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: 'Cập nhật cấu hình icon thành công',
      data: setting.value
    });
  } catch (error: any) {
    console.error('updateMedalIcons Error:', error);
    res.status(500).json({
      success: false,
      message: 'Đã xảy ra lỗi khi cập nhật cấu hình icon',
      error: error.message
    });
  }
};
