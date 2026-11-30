import { Router } from 'express';
import multer from 'multer';
import * as uploadController from '../../controllers/upload.controller';

const router = Router();

// Cấu hình Multer để lưu file vào bộ nhớ tạm (Memory Storage)
// Để server đọc trực tiếp buffer đẩy lên Cloudflare R2
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // Giới hạn 10MB (ảnh đã được FE nén WebP nên kích thước rất nhỏ)
  }
});

/**
 * @route GET /api/v1/upload/presigned-url
 * @desc Lấy Presigned URL để upload trực tiếp lên Cloudflare R2
 * @access Public
 */
router.get('/presigned-url', uploadController.getPresignedUrl);

/**
 * @route POST /api/v1/upload
 * @desc Upload một file hình ảnh trực tiếp lên Cloudflare R2 qua server
 * @access Public (Có thể thêm middleware auth sau này)
 */
router.post('/', upload.single('file'), uploadController.uploadImage);

export default router;
