import dotenv from 'dotenv';
dotenv.config();

const MONGODB_URL = process.env.MONGODB_URL || '';
process.env.MONGODB_URL = MONGODB_URL;

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import connectDB from '../config/db';
import { recalculateAllStatsLogic } from '../services/stats.service';
import { cache } from '../utils/cache';

interface MigrationRecord {
  fileId: string;
  r2PublicUrl: string;
  status: string;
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

async function run() {
  console.log('========================================================');
  console.log('🔄 ĐỒNG BỘ URL CLOUDFLARE R2 CHO TOÀN BỘ STATS & OVERVIEW');
  console.log('========================================================\n');

  console.log('🔌 Đang kết nối cơ sở dữ liệu MongoDB...');
  await connectDB();

  // 1. Tính toán lại toàn bộ stats logic (recalculateAllStatsLogic)
  // Vì User.avatar_url và BoardGame.thumbnail_url đã là Cloudflare R2,
  // khi recalculate, stats sẽ tự động kéo URL mới sang!
  console.log('\n📊 BƯỚC 1: Đang chạy recalculateAllStatsLogic()...');
  await recalculateAllStatsLogic();
  console.log('✅ Đã tính toán lại toàn bộ stats từ dữ liệu gốc thành công!');

  // 2. Nạp file mapping để quét triệt để mọi ngóc ngách còn sót
  console.log('\n🔍 BƯỚC 2: Quét kiểm tra và thay thế mọi URL Google Drive còn sót trong stats...');
  const mappingFilePath = path.join(__dirname, 'drive-to-r2-mapping.json');
  const mapping: Record<string, MigrationRecord> = JSON.parse(
    fs.readFileSync(mappingFilePath, 'utf-8')
  );

  const db = mongoose.connection.db;
  if (!db) throw new Error('Không lấy được database connection');

  // Quét collection users
  const users = await db.collection('users').find({}).toArray();
  let userStatsUpdated = 0;
  for (const user of users) {
    let updated = false;
    const stats = user.stats || {};

    const checkAndUpdateThumb = (obj: any) => {
      if (obj && obj.thumbnail_url && obj.thumbnail_url.includes('googleusercontent.com')) {
        const fileId = extractDriveId(obj.thumbnail_url);
        if (fileId && mapping[fileId]) {
          obj.thumbnail_url = mapping[fileId].r2PublicUrl;
          updated = true;
        }
      }
    };

    checkAndUpdateThumb(stats.most_won_game);
    checkAndUpdateThumb(stats.most_played_game);
    checkAndUpdateThumb(stats.most_lost_game);
    checkAndUpdateThumb(stats.last_played_game);
    checkAndUpdateThumb(stats.least_recently_played_game);

    if (Array.isArray(stats.top_record_games)) {
      stats.top_record_games.forEach((g: any) => checkAndUpdateThumb(g));
    }

    if (updated) {
      await db.collection('users').updateOne({ _id: user._id }, { $set: { stats } });
      userStatsUpdated++;
    }
  }
  console.log(`  - 👤 Users: Đã cập nhật triệt để stats cho ${userStatsUpdated} người chơi.`);

  // Quét collection boardgames
  const boardgames = await db.collection('boardgames').find({}).toArray();
  let bgOverviewUpdated = 0;
  for (const bg of boardgames) {
    let updated = false;
    const overview = bg.overview_stats || {};

    if (overview.highest_score_player && overview.highest_score_player.avatar_url?.includes('googleusercontent.com')) {
      const fileId = extractDriveId(overview.highest_score_player.avatar_url);
      if (fileId && mapping[fileId]) {
        overview.highest_score_player.avatar_url = mapping[fileId].r2PublicUrl;
        updated = true;
      }
    }

    if (Array.isArray(overview.leaderboard)) {
      overview.leaderboard.forEach((item: any) => {
        if (item.avatar_url && item.avatar_url.includes('googleusercontent.com')) {
          const fileId = extractDriveId(item.avatar_url);
          if (fileId && mapping[fileId]) {
            item.avatar_url = mapping[fileId].r2PublicUrl;
            updated = true;
          }
        }
      });
    }

    if (updated) {
      await db.collection('boardgames').updateOne({ _id: bg._id }, { $set: { overview_stats: overview } });
      bgOverviewUpdated++;
    }
  }
  console.log(`  - 🎲 BoardGames: Đã cập nhật triệt để overview_stats cho ${bgOverviewUpdated} trò chơi.`);

  // 3. Xóa cache
  try {
    cache.flush();
    console.log('🧹 Đã xóa toàn bộ bộ nhớ cache (cache.flush).');
  } catch (err) {
    // ignore
  }

  // 4. Quét nghiệm thu lần cuối
  console.log('\n🔎 BƯỚC 3: Nghiệm thu toàn bộ database...');
  let remainingDriveUrls = 0;
  for (const colName of ['matches', 'boardgames', 'users', 'settings']) {
    const docs = await db.collection(colName).find({}).toArray();
    for (const doc of docs) {
      function check(obj: any, currentPath: string) {
        if (!obj) return;
        if (typeof obj === 'string') {
          if (obj.includes('googleusercontent.com') && !currentPath.includes('legacy_')) {
            remainingDriveUrls++;
            console.log(`  ⚠️  [${colName}] field ${currentPath}: ${obj}`);
          }
        } else if (Array.isArray(obj)) {
          obj.forEach((it, idx) => check(it, `${currentPath}[${idx}]`));
        } else if (typeof obj === 'object') {
          for (const k of Object.keys(obj)) {
            check(obj[k], `${currentPath}.${k}`);
          }
        }
      }
      check(doc, '');
    }
  }

  console.log('\n========================================================');
  if (remainingDriveUrls === 0) {
    console.log('🎉 XUẤT SẮC: 100% TẤT CẢ HÌNH ẢNH TRONG HỆ THỐNG ĐÃ LÀ CLOUDFLARE R2!');
    console.log('   (Không còn bất kỳ link Google Drive nào ngoài các trường legacy_* để backup)');
  } else {
    console.log(`⚠️  Còn lại ${remainingDriveUrls} link Drive cần kiểm tra thêm.`);
  }
  console.log('========================================================\n');

  await mongoose.disconnect();
  console.log('🔌 Đã ngắt kết nối database an toàn.');
}

run().catch((err) => {
  console.error('Lỗi khi cập nhật stats sang R2:', err);
  process.exit(1);
});
