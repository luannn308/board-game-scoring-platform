import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import dotenv from 'dotenv';
import { slugify } from '../utils/string';

dotenv.config();

/**
 * Service xử lý tương tác với Cloudflare R2 Object Storage (S3-compatible)
 */
class R2Service {
  private s3Client: S3Client;
  private bucketName: string;
  private publicUrl: string;

  constructor() {
    const endpoint = process.env.R2_ENDPOINT;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    this.bucketName = process.env.R2_BUCKET_NAME || 'bgscore-photos';
    this.publicUrl = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');

    if (!endpoint || !accessKeyId || !secretAccessKey) {
      console.warn('⚠️ Cảnh báo: Thiếu biến môi trường cấu hình Cloudflare R2 (R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)');
    }

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: endpoint || '',
      credentials: {
        accessKeyId: accessKeyId || '',
        secretAccessKey: secretAccessKey || '',
      },
    });
  }

  /**
   * Upload trực tiếp Buffer lên Cloudflare R2 từ Backend Server
   * @param buffer Nội dung file nhị phân
   * @param fileName Tên file gốc
   * @param contentType Định dạng MIME của file
   * @param folder Thư mục đích: matches, boardgames, users, icons (mặc định matches)
   */
  async uploadBuffer(
    buffer: Buffer,
    fileName: string,
    contentType: string = 'image/webp',
    folder: string = 'matches'
  ) {
    const timestamp = Date.now();
    const cleanName = slugify(fileName || 'image');
    const allowedFolders = ['matches', 'boardgames', 'users', 'icons'];
    const validFolder = allowedFolders.includes(folder) ? folder : 'matches';
    const key = `${validFolder}/${timestamp}_${cleanName}`;

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    await this.s3Client.send(command);
    const formattedPublicUrl = `${this.publicUrl}/${key}`;

    return {
      key,
      publicUrl: formattedPublicUrl,
    };
  }

  /**
   * Tạo Presigned URL cho phép Client upload file trực tiếp lên Cloudflare R2
   * @param fileName Tên file gốc
   * @param contentType Định dạng file (mặc định image/webp)
   * @param folder Thư mục đích: matches, boardgames, users, icons (mặc định matches)
   */
  async generatePresignedUploadUrl(
    fileName: string,
    contentType: string = 'image/webp',
    folder: string = 'matches'
  ) {
    const timestamp = Date.now();
    const cleanName = slugify(fileName || 'image');
    const allowedFolders = ['matches', 'boardgames', 'users', 'icons'];
    const validFolder = allowedFolders.includes(folder) ? folder : 'matches';
    const key = `${validFolder}/${timestamp}_${cleanName}`;

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ContentType: contentType,
    });

    // Tạo upload URL có hiệu lực trong 5 phút (300 giây)
    const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: 300 });
    const formattedPublicUrl = `${this.publicUrl}/${key}`;

    return {
      uploadUrl,
      publicUrl: formattedPublicUrl,
      key,
    };
  }
}

export default new R2Service();
