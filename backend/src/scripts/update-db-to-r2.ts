import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Import Models
import Match from '../models/Match';
import BoardGame from '../models/BoardGame';
import User from '../models/User';
import Setting from '../models/Setting';

const MONGODB_URL = process.env.MONGODB_URL || '';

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
}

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

async function runUpdate() {
  console.log('========================================================');
  console.log('🛡️  BẮT ĐẦU CẬP NHẬT DATABASE SANG CLOUDFLARE R2');
  console.log('🔒 CHẾ ĐỘ BACKUP 3 LỚP (FAIL-SAFE)');
  console.log('========================================================\n');

  console.log(`🔌 Đang kết nối tới MongoDB...`);
  await mongoose.connect(MONGODB_URL);
  console.log('✅ Kết nối MongoDB thành công!\n');

  // Đọc tệp ánh xạ mapping
  const mappingFilePath = path.join(__dirname, 'drive-to-r2-mapping.json');
  if (!fs.existsSync(mappingFilePath)) {
    throw new Error(`Không tìm thấy file ánh xạ tại: ${mappingFilePath}`);
  }
  const mapping: Record<string, MigrationRecord> = JSON.parse(
    fs.readFileSync(mappingFilePath, 'utf-8')
  );
  console.log(`📖 Đã nạp ${Object.keys(mapping).length} bản ghi ánh xạ từ drive-to-r2-mapping.json\n`);

  // BƯỚC 1: BACKUP TOÀN BỘ DỮ LIỆU GỐC RA FILE SNAPSHOT JSON
  console.log('📦 BƯỚC 1: Đang tạo tệp Snapshot JSON backup nguyên trạng...');
  const originalMatches = await Match.find({ 'image_attachments.0': { $exists: true } }).lean();
  const originalGames = await BoardGame.find({
    $or: [{ thumbnail_url: { $exists: true, $ne: '' } }, { thumbnail_drive_id: { $exists: true, $ne: '' } }],
  }).lean();
  const originalUsers = await User.find({ avatar_url: { $regex: /googleusercontent\.com/i } }).lean();
  const originalSettings = await Setting.find({ key: 'medal_icons' }).lean();

  const backupSnapshot = {
    createdAt: new Date().toISOString(),
    description: 'Bản sao lưu nguyên vẹn toàn bộ URL Google Drive trước khi chuyển sang Cloudflare R2',
    matches: originalMatches,
    boardgames: originalGames,
    users: originalUsers,
    settings: originalSettings,
  };

  const backupFilePath = path.join(__dirname, 'db-backup-pre-r2.json');
  fs.writeFileSync(backupFilePath, JSON.stringify(backupSnapshot, null, 2), 'utf-8');
  console.log(`✅ Đã lưu snapshot backup an toàn tại: ${backupFilePath}\n`);

  // BƯỚC 2: CẬP NHẬT MATCHES (Ảnh kỷ niệm ván đấu)
  console.log('📸 BƯỚC 2: Đang cập nhật ảnh kỷ niệm trận đấu (matches)...');
  let updatedMatchCount = 0;
  let updatedMatchImgCount = 0;

  for (const match of originalMatches) {
    let hasChange = false;
    const newAttachments = (match.image_attachments || []).map((att) => {
      const fileId = extractDriveId(att.fileId) || extractDriveId(att.url);
      const mapped = fileId ? mapping[fileId] : null;

      if (mapped && mapped.status === 'success') {
        hasChange = true;
        updatedMatchImgCount++;
        return {
          ...att,
          legacy_drive_url: (att as any).legacy_drive_url || att.url,
          legacy_drive_file_id: (att as any).legacy_drive_file_id || att.fileId,
          url: mapped.r2PublicUrl,
          fileId: mapped.r2Key,
        };
      }
      return att;
    });

    if (hasChange) {
      await Match.updateOne(
        { _id: match._id },
        { $set: { image_attachments: newAttachments } }
      );
      updatedMatchCount++;
    }
  }
  console.log(`  -> Đã cập nhật ${updatedMatchImgCount} ảnh trong ${updatedMatchCount} trận đấu.`);

  // BƯỚC 3: CẬP NHẬT BOARDGAMES (Thumbnail game)
  console.log('🎲 BƯỚC 3: Đang cập nhật thumbnail board game (boardgames)...');
  let updatedGameCount = 0;

  for (const game of originalGames) {
    const fileId = extractDriveId((game as any).thumbnail_drive_id) || extractDriveId(game.thumbnail_url);
    const mapped = fileId ? mapping[fileId] : null;

    if (mapped && mapped.status === 'success') {
      await BoardGame.updateOne(
        { _id: game._id },
        {
          $set: {
            legacy_thumbnail_url: (game as any).legacy_thumbnail_url || game.thumbnail_url,
            legacy_thumbnail_drive_id: (game as any).legacy_thumbnail_drive_id || (game as any).thumbnail_drive_id,
            thumbnail_url: mapped.r2PublicUrl,
            thumbnail_drive_id: mapped.r2Key,
          },
        }
      );
      updatedGameCount++;
    }
  }
  console.log(`  -> Đã cập nhật ${updatedGameCount} trò chơi.`);

  // BƯỚC 4: CẬP NHẬT USERS (Avatar người chơi)
  console.log('👤 BƯỚC 4: Đang cập nhật avatar thành viên (users)...');
  let updatedUserCount = 0;

  for (const user of originalUsers) {
    const fileId = extractDriveId(user.avatar_url);
    const mapped = fileId ? mapping[fileId] : null;

    if (mapped && mapped.status === 'success') {
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            legacy_avatar_url: (user as any).legacy_avatar_url || user.avatar_url,
            avatar_url: mapped.r2PublicUrl,
          },
        }
      );
      updatedUserCount++;
    }
  }
  console.log(`  -> Đã cập nhật ${updatedUserCount} avatar người chơi.`);

  // BƯỚC 5: CẬP NHẬT SETTINGS (Huy chương)
  console.log('🏅 BƯỚC 5: Đang cập nhật huy chương email (settings)...');
  let updatedSettingCount = 0;

  const medalSetting = await Setting.findOne({ key: 'medal_icons' });
  if (medalSetting && medalSetting.value) {
    const currentVal = medalSetting.value as Record<string, string>;
    const newVal = { ...currentVal };
    let hasSettingChange = false;

    for (const [rank, url] of Object.entries(currentVal)) {
      const fileId = extractDriveId(url);
      const mapped = fileId ? mapping[fileId] : null;
      if (mapped && mapped.status === 'success') {
        newVal[rank] = mapped.r2PublicUrl;
        hasSettingChange = true;
      }
    }

    if (hasSettingChange) {
      await Setting.updateOne(
        { _id: medalSetting._id },
        {
          $set: {
            legacy_value: (medalSetting as any).legacy_value || currentVal,
            value: newVal,
          },
        }
      );
      updatedSettingCount = 1;
    }
  }
  console.log(`  -> Đã cập nhật các icon huy chương: ${updatedSettingCount > 0 ? 'Thành công' : 'Bỏ qua'}.`);

  console.log('\n========================================================');
  console.log('🎉 CẬP NHẬT DATABASE THÀNH CÔNG RỰC RỠ!');
  console.log('========================================================');
  console.log(`- Trận đấu (matches):     ${updatedMatchCount} trận (${updatedMatchImgCount} ảnh)`);
  console.log(`- Trò chơi (boardgames):  ${updatedGameCount} game`);
  console.log(`- Người chơi (users):     ${updatedUserCount} thành viên`);
  console.log(`- Huy chương (settings):  ${updatedSettingCount} cài đặt`);
  console.log(`- Tệp Snapshot Backup:    ${backupFilePath}`);
  console.log('\n🛡️  Tất cả các bản ghi đều đã lưu song song URL Drive cũ vào các trường "legacy_*" để backup.');
  console.log('    Hệ thống web và app ngay bây giờ sẽ tải ảnh từ Cloudflare R2 với tốc độ siêu nhanh!');

  await mongoose.disconnect();
  console.log('\n🔌 Đã ngắt kết nối database an toàn.');
}

runUpdate().catch((error) => {
  console.error('\n💥 Lỗi khi cập nhật database:', error);
  process.exit(1);
});
