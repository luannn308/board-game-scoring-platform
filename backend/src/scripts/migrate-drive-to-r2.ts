import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';

// Import Mongoose Models
import Match from '../models/Match';
import BoardGame from '../models/BoardGame';
import User from '../models/User';
import Setting from '../models/Setting';
import { slugify } from '../utils/string';

// Cấu hình Cloudflare R2
const R2_ENDPOINT = process.env.R2_ENDPOINT || '';
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || '';
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || '';
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || 'bgscore-photos';
const R2_PUBLIC_URL = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');

const MONGODB_URL = process.env.MONGODB_URL || '';

const s3Client = new S3Client({
  region: 'auto',
  endpoint: R2_ENDPOINT,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

type TargetFolder = 'matches' | 'boardgames' | 'users' | 'icons';

interface FileItem {
  fileId: string;
  originalName: string;
  sourceType: 'match_attachment' | 'game_thumbnail' | 'user_avatar' | 'medal_icon';
  targetFolder: TargetFolder;
  sourceId?: string;
  sourceUrl?: string;
}

interface MigrationRecord {
  fileId: string;
  originalName: string;
  sourceType: string;
  targetFolder: string;
  sourceUrl?: string;
  r2Key: string;
  r2PublicUrl: string;
  contentType: string;
  sizeBytes: number;
  migratedAt: string;
  status: 'success' | 'failed';
  error?: string;
}

/**
 * Trích xuất Google Drive File ID từ URL hoặc chuỗi ID
 */
function extractDriveId(urlOrId?: string): string | null {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();
  if (/^[a-zA-Z0-9_-]{25,45}$/.test(trimmed)) {
    return trimmed;
  }
  const matchD = trimmed.match(/\/d\/([a-zA-Z0-9_-]{25,45})/);
  if (matchD) return matchD[1];

  const matchId = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{25,45})/);
  if (matchId) return matchId[1];

  return null;
}

/**
 * Tải file từ Google Drive theo File ID
 */
async function fetchDriveFile(fileId: string): Promise<{ buffer: Buffer; contentType: string }> {
  const downloadUrls = [
    `https://lh3.googleusercontent.com/d/${fileId}`,
    `https://lh3.googleusercontent.com/u/0/d/${fileId}`,
    `https://drive.google.com/uc?export=download&id=${fileId}`,
  ];

  let lastError: any = null;

  for (const url of downloadUrls) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const contentType = response.headers.get('content-type') || 'image/webp';

      if (contentType.includes('text/html') || buffer.length === 0) {
        throw new Error('Dữ liệu tải về không phải hình ảnh hoặc rỗng');
      }

      return { buffer, contentType };
    } catch (err: any) {
      lastError = err;
    }
  }

  throw lastError || new Error('Không thể tải file từ Google Drive sau khi thử các nguồn');
}

/**
 * Xác định đuôi mở rộng file từ Content-Type
 */
function getExtension(contentType: string, originalName: string): string {
  if (contentType.includes('webp')) return 'webp';
  if (contentType.includes('jpeg') || contentType.includes('jpg')) return 'jpg';
  if (contentType.includes('png')) return 'png';
  if (contentType.includes('svg')) return 'svg';
  if (contentType.includes('gif')) return 'gif';

  const extMatch = originalName.match(/\.([a-zA-Z0-9]+)$/);
  if (extMatch) return extMatch[1].toLowerCase();

  return 'webp';
}

async function runMigration() {
  console.log('========================================================');
  console.log('🚀 BẮT ĐẦU KÉO ẢNH GOOGLE DRIVE SANG CLOUDFLARE R2');
  console.log('📁 CẤU TRÚC PHÂN LOẠI THƯ MỤC R2:');
  console.log('   ├── matches/     (Kỷ niệm trận đấu)');
  console.log('   ├── boardgames/  (Thumbnail trò chơi)');
  console.log('   ├── users/       (Avatar người chơi)');
  console.log('   └── icons/       (Biểu tượng huy chương)');
  console.log('========================================================\n');

  console.log(`🔌 Đang kết nối tới MongoDB...`);
  await mongoose.connect(MONGODB_URL);
  console.log('✅ Đã kết nối cơ sở dữ liệu MongoDB thành công!\n');

  console.log('🔍 Đang thu thập và phân loại danh sách ảnh...');
  const fileItemsMap = new Map<string, FileItem>();

  // 1. Quét Match image attachments -> matches/
  const matches = await Match.find({ 'image_attachments.0': { $exists: true } }).lean();
  let matchImgCount = 0;
  for (const match of matches) {
    for (const att of match.image_attachments || []) {
      const fileId = extractDriveId(att.fileId) || extractDriveId(att.url);
      if (fileId && !fileItemsMap.has(fileId)) {
        fileItemsMap.set(fileId, {
          fileId,
          originalName: att.fileName || `match_${fileId}.webp`,
          sourceType: 'match_attachment',
          targetFolder: 'matches',
          sourceId: match._id.toString(),
          sourceUrl: att.url,
        });
        matchImgCount++;
      }
    }
  }
  console.log(`  - 📸 matches/: ${matchImgCount} ảnh kỷ niệm trận đấu`);

  // 2. Quét BoardGame thumbnails -> boardgames/
  const games = await BoardGame.find({
    $or: [
      { thumbnail_url: { $exists: true, $ne: '' } },
      { thumbnail_drive_id: { $exists: true, $ne: '' } },
    ],
  }).lean();
  let gameThumbCount = 0;
  for (const game of games) {
    const fileId = extractDriveId((game as any).thumbnail_drive_id) || extractDriveId(game.thumbnail_url);
    if (fileId && !fileItemsMap.has(fileId)) {
      fileItemsMap.set(fileId, {
        fileId,
        originalName: `${slugify(game.name)}_thumb.webp`,
        sourceType: 'game_thumbnail',
        targetFolder: 'boardgames',
        sourceId: game._id.toString(),
        sourceUrl: game.thumbnail_url,
      });
      gameThumbCount++;
    }
  }
  console.log(`  - 🎲 boardgames/: ${gameThumbCount} ảnh thumbnail trò chơi`);

  // 3. Quét User avatars -> users/
  const users = await User.find({
    avatar_url: { $regex: /googleusercontent\.com/i },
  }).lean();
  let userAvatarCount = 0;
  for (const user of users) {
    const fileId = extractDriveId(user.avatar_url);
    if (fileId && !fileItemsMap.has(fileId)) {
      fileItemsMap.set(fileId, {
        fileId,
        originalName: `${slugify(user.name)}_avatar.webp`,
        sourceType: 'user_avatar',
        targetFolder: 'users',
        sourceId: user._id.toString(),
        sourceUrl: user.avatar_url,
      });
      userAvatarCount++;
    }
  }
  console.log(`  - 👤 users/: ${userAvatarCount} ảnh đại diện người chơi`);

  // 4. Quét Settings (Medal icons) -> icons/
  const medalSetting = await Setting.findOne({ key: 'medal_icons' }).lean();
  let medalCount = 0;
  if (medalSetting && medalSetting.value) {
    const val = medalSetting.value as Record<string, string>;
    for (const [rank, url] of Object.entries(val)) {
      const fileId = extractDriveId(url);
      if (fileId && !fileItemsMap.has(fileId)) {
        fileItemsMap.set(fileId, {
          fileId,
          originalName: `medal_${rank}.png`,
          sourceType: 'medal_icon',
          targetFolder: 'icons',
          sourceUrl: url,
        });
        medalCount++;
      }
    }
  }
  console.log(`  - 🏅 icons/: ${medalCount} biểu tượng huy chương`);

  const fileItems = Array.from(fileItemsMap.values());
  const totalFiles = fileItems.length;
  console.log(`\n📦 Tổng cộng: ${totalFiles} file duy nhất cần kéo sang R2\n`);

  if (totalFiles === 0) {
    console.log('Không có file nào cần chuyển đổi.');
    await mongoose.disconnect();
    return;
  }

  const migrationResults: Record<string, MigrationRecord> = {};
  let successCount = 0;
  let failCount = 0;
  let totalBytes = 0;

  console.log('--------------------------------------------------------');
  console.log('⚡ BẮT ĐẦU TẢI & ĐẨY LÊN R2 THEO THƯ MỤC');
  console.log('--------------------------------------------------------');

  for (let i = 0; i < totalFiles; i++) {
    const item = fileItems[i];
    const indexStr = `[${i + 1}/${totalFiles}]`;

    try {
      process.stdout.write(`${indexStr} [${item.targetFolder}] "${item.originalName}"... `);

      // 1. Tải ảnh từ Google Drive
      const { buffer, contentType } = await fetchDriveFile(item.fileId);
      const ext = getExtension(contentType, item.originalName);

      // 2. Tạo R2 Key chuẩn hóa theo thư mục đích: matches/, boardgames/, users/, icons/
      const rawBaseName = item.originalName.replace(/\.[^/.]+$/, '');
      const baseCleanName = slugify(rawBaseName).replace(/\.+/g, '-');
      const r2Key = `${item.targetFolder}/drive_${item.fileId}_${baseCleanName}.${ext}`;

      // 3. Đẩy lên Cloudflare R2
      await s3Client.send(
        new PutObjectCommand({
          Bucket: R2_BUCKET_NAME,
          Key: r2Key,
          Body: buffer,
          ContentType: contentType,
        })
      );

      const r2PublicUrl = `${R2_PUBLIC_URL}/${r2Key}`;
      totalBytes += buffer.length;
      successCount++;

      migrationResults[item.fileId] = {
        fileId: item.fileId,
        originalName: item.originalName,
        sourceType: item.sourceType,
        targetFolder: item.targetFolder,
        sourceUrl: item.sourceUrl,
        r2Key,
        r2PublicUrl,
        contentType,
        sizeBytes: buffer.length,
        migratedAt: new Date().toISOString(),
        status: 'success',
      };

      const sizeKb = (buffer.length / 1024).toFixed(1);
      console.log(`✅ OK (${sizeKb} KB) -> ${r2Key}`);
    } catch (err: any) {
      failCount++;
      console.log(`❌ THẤT BẠI: ${err.message}`);

      migrationResults[item.fileId] = {
        fileId: item.fileId,
        originalName: item.originalName,
        sourceType: item.sourceType,
        targetFolder: item.targetFolder,
        sourceUrl: item.sourceUrl,
        r2Key: '',
        r2PublicUrl: '',
        contentType: '',
        sizeBytes: 0,
        migratedAt: new Date().toISOString(),
        status: 'failed',
        error: err.message,
      };
    }
  }

  // 4. Lưu kết quả ánh xạ ra file JSON
  const mappingFilePath = path.join(__dirname, 'drive-to-r2-mapping.json');
  fs.writeFileSync(mappingFilePath, JSON.stringify(migrationResults, null, 2), 'utf-8');

  console.log('\n========================================================');
  console.log('🎉 KẾT QUẢ DI CHUYỂN HOÀN TẤT');
  console.log('========================================================');
  console.log(`- Tổng số file:         ${totalFiles}`);
  console.log(`- Thành công:           ${successCount} file ✅`);
  console.log(`- Thất bại:             ${failCount} file ❌`);
  console.log(`- Tổng dung lượng:      ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`- Tệp ánh xạ đã lưu:    ${mappingFilePath}`);
  console.log('\nℹ️  Database hiện tại KHÔNG bị thay đổi.');
  console.log('    Mọi hình ảnh đã được phân loại ngăn nắp trên Cloudflare R2!');

  await mongoose.disconnect();
  console.log('\n🔌 Đã ngắt kết nối database an toàn.');
}

runMigration().catch((error) => {
  console.error('\n💥 Lỗi nghiêm trọng khi thực thi migration:', error);
  process.exit(1);
});
