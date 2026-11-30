import apiClient from './api.client';
import { compressImage } from '@/utils/image';

export interface UploadResultData {
  fileId: string;
  url: string;
  fileName: string;
  originalSize?: number;
  optimizedSize?: number;
}

export interface UploadResponse {
  success: boolean;
  message?: string;
  data: UploadResultData;
  fileId: string;
  url: string;
  fileName: string;
}

export const uploadService = {
  /**
   * Upload hình ảnh trực tiếp lên Cloudflare R2 qua Presigned URL.
   * Hỗ trợ callback onProgress để theo dõi % tiến độ tải ảnh theo thời gian thực.
   */
  uploadImage: async (
    file: File,
    folderOrProgress?: string | ((percent: number) => void),
    maybeProgress?: (percent: number) => void
  ): Promise<UploadResponse> => {
    let folder = 'matches';
    let onProgress: ((percent: number) => void) | undefined;

    if (typeof folderOrProgress === 'string') {
      folder = folderOrProgress;
      onProgress = maybeProgress;
    } else if (typeof folderOrProgress === 'function') {
      onProgress = folderOrProgress;
    }

    // 1. Tự động tối ưu hóa / nén ảnh ở Client
    const processedFile = await compressImage(file);
    const originalSize = file.size;
    const optimizedSize = processedFile.size;

    // 2. Thử tải trực tiếp lên Cloudflare R2
    try {
      const presignedRes = await apiClient.get('/upload/presigned-url', {
        params: {
          fileName: processedFile.name,
          contentType: processedFile.type || 'image/webp',
          folder,
        },
      });

      if (presignedRes.data?.success && presignedRes.data?.data?.uploadUrl) {
        const { uploadUrl, publicUrl, key } = presignedRes.data.data;

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && onProgress) {
              const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
              onProgress(percent);
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              if (onProgress) onProgress(100);
              resolve();
            } else {
              reject(new Error(`R2 upload failed with status ${xhr.status}`));
            }
          };

          xhr.onerror = () => reject(new Error('Network error uploading to Cloudflare R2'));
          xhr.onabort = () => reject(new Error('Upload to Cloudflare R2 aborted'));

          xhr.open('PUT', uploadUrl);
          xhr.setRequestHeader('Content-Type', processedFile.type || 'image/webp');
          xhr.send(processedFile);
        });

        const resultData: UploadResultData = {
          fileId: key,
          url: publicUrl,
          fileName: processedFile.name,
          originalSize,
          optimizedSize,
        };

        return {
          success: true,
          message: 'Tải ảnh lên Cloudflare R2 thành công',
          data: resultData,
          ...resultData,
        };
      }
      throw new Error('Không nhận được Presigned Upload URL từ máy chủ');
    } catch (r2Error: any) {
      console.error('R2 Upload thất bại:', r2Error);
      throw new Error(r2Error.message || 'Tải ảnh lên Cloudflare R2 thất bại. Vui lòng thử lại.');
    }
  },
};
