import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import connectDB from '../config/db';
import BoardGame from '../models/BoardGame';
import { ensureUniqueBoardGameSlug } from '../services/boardGame.service';

export interface BackfillSlugsSummary {
  totalGames: number;
  slugsBackfilled: number;
  visibilityInitialized: number;
}

export async function backfillBoardGameSlugsLogic(options?: {
  silent?: boolean;
}): Promise<BackfillSlugsSummary> {
  const log = (msg: string) => {
    if (!options?.silent) {
      console.log(msg);
    }
  };

  log('--- BẮT ĐẦU BACKFILL SLUG & IS_PUBLIC CHO BOARD GAMES ---');

  const games = await BoardGame.find({})
    .select('_id name slug is_public')
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  let slugsBackfilled = 0;
  let visibilityInitialized = 0;

  for (const game of games) {
    const updateFields: Record<string, any> = {};

    if (!game.slug || !String(game.slug).trim()) {
      updateFields.slug = await ensureUniqueBoardGameSlug(game.name, game._id);
      slugsBackfilled += 1;
    }

    if (typeof game.is_public !== 'boolean') {
      updateFields.is_public = true;
      visibilityInitialized += 1;
    }

    if (Object.keys(updateFields).length > 0) {
      await BoardGame.updateOne({ _id: game._id }, { $set: updateFields });
      log(`   -> Cập nhật "${game.name}": ${JSON.stringify(updateFields)}`);
    }
  }

  log(`--- HOÀN TẤT: ${games.length} games, thêm slug cho ${slugsBackfilled} games, khởi tạo is_public cho ${visibilityInitialized} games ---`);

  return {
    totalGames: games.length,
    slugsBackfilled,
    visibilityInitialized,
  };
}

async function run() {
  console.log('Đang kết nối cơ sở dữ liệu MongoDB Atlas...');
  await connectDB();
  await backfillBoardGameSlugsLogic();
  await mongoose.disconnect();
  console.log('Đã ngắt kết nối cơ sở dữ liệu an toàn.');
  process.exit(0);
}

if (require.main === module) {
  run().catch((err) => {
    console.error('❌ Lỗi khi thực thi backfill slug script:', err);
    process.exit(1);
  });
}
