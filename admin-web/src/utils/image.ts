/**
 * Nén hình ảnh ở Client sử dụng Canvas API, chuyển đổi sang WebP (hoặc JPEG fallback)
 * @param file File ảnh gốc từ client
 * @param options Hoặc maxSizeMB (number) để tương thích ngược, hoặc object cấu hình { maxSize, quality }
 * @returns File ảnh đã được nén hoặc File gốc nếu không cần nén / lỗi
 */
export async function compressImage(
  file: File,
  options?: number | { maxSize?: number; quality?: number }
): Promise<File> {
  // Không nén nếu không phải ảnh hoặc là SVG / GIF động
  if (!file || !file.type || !file.type.startsWith('image/')) {
    return file;
  }
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }

  let maxSize = 1600;
  let quality = 0.82;

  if (typeof options === 'number') {
    // Tương thích ngược: nếu truyền maxSizeMB
    const maxSizeBytes = options * 1024 * 1024;
    if (file.size <= maxSizeBytes) {
      return file;
    }
  } else if (options && typeof options === 'object') {
    if (options.maxSize) maxSize = options.maxSize;
    if (options.quality) quality = options.quality;
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.src = objectUrl;
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
    });

    let { width, height } = img;

    if (width > maxSize || height > maxSize) {
      if (width > height) {
        height = Math.round((height * maxSize) / width);
        width = maxSize;
      } else {
        width = Math.round((width * maxSize) / height);
        height = maxSize;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      return file;
    }

    // Đổ nền trắng cho ảnh nền transparent
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // Thử nén sang WebP
    let outputType = 'image/webp';
    let blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', quality);
    });

    // Fallback sang JPEG nếu Safari cũ hoặc browser không hỗ trợ WebP
    if (!blob || blob.type === 'image/png') {
      outputType = 'image/jpeg';
      blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
      });
    }

    // Giải phóng bộ nhớ GPU của Canvas ngay lập tức
    canvas.width = 0;
    canvas.height = 0;

    if (!blob) {
      return file;
    }

    const originalName = file.name || 'image';
    const lastDotIndex = originalName.lastIndexOf('.');
    const baseName = lastDotIndex !== -1 ? originalName.substring(0, lastDotIndex) : originalName;
    const ext = outputType === 'image/webp' ? '.webp' : '.jpg';
    const newFileName = `${baseName}${ext}`;

    const compressedFile = new File([blob], newFileName, {
      type: outputType,
      lastModified: Date.now(),
    });

    // Nếu dung lượng sau nén lớn hơn hoặc bằng file gốc, giữ lại file gốc
    if (compressedFile.size >= file.size) {
      return file;
    }

    return compressedFile;
  } catch (error) {
    console.error('Lỗi khi nén ảnh client:', error);
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
