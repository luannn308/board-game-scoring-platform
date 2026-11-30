import { Request, Response } from 'express';
import r2Service from '../services/r2.service';
import { slugify } from '../utils/string';

/**
 * Controller xử lý các request liên quan đến upload file
 */
export const uploadImage = async (req: Request, res: Response): Promise<void> => {
  try {
    const file = (req as any).file;
    const originalSizeStr = req.body.originalSize;
    const originalSize = originalSizeStr ? parseInt(originalSizeStr, 10) : file?.size;
    const folder = (req.body.folder as string) || (req.query.folder as string) || 'matches';

    if (!file) {
      res.status(400).json({
        success: false,
        message: 'Vui lòng chọn file để upload'
      });
      return;
    }

    // Kiểm tra định dạng file (chỉ cho phép ảnh)
    if (!file.mimetype.startsWith('image/')) {
      res.status(400).json({
        success: false,
        message: 'Chỉ hỗ trợ upload file hình ảnh'
      });
      return;
    }

    // Tải file trực tiếp lên Cloudflare R2
    const result = await r2Service.uploadBuffer(
      file.buffer,
      file.originalname,
      file.mimetype,
      folder
    );

    res.status(200).json({
      success: true,
      message: 'Upload lên Cloudflare R2 thành công',
      data: {
        fileId: result.key,
        url: result.publicUrl,
        fileName: file.originalname,
        originalSize: originalSize,
        optimizedSize: file.size,
      }
    });
  } catch (error: any) {
    console.error('UploadController Error:', error);
    res.status(500).json({
      success: false,
      message: 'Đã xảy ra lỗi khi upload hình ảnh lên R2',
      error: error.message
    });
  }
};

/**
 * Tạo Presigned URL cho Cloudflare R2 để Client đẩy thẳng file lên kho
 */
export const getPresignedUrl = async (req: Request, res: Response): Promise<void> => {
  try {
    const fileName = (req.query.fileName as string) || `match_${Date.now()}`;
    const contentType = (req.query.contentType as string) || 'image/webp';
    const folder = (req.query.folder as string) || 'matches';

    const result = await r2Service.generatePresignedUploadUrl(fileName, contentType, folder);

    res.status(200).json({
      success: true,
      message: 'Tạo presigned upload URL thành công',
      data: result,
    });
  } catch (error: any) {
    console.error('getPresignedUrl Error:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể tạo URL upload R2',
      error: error.message,
    });
  }
};

