import dotenv from 'dotenv';
dotenv.config();

const MONGODB_URL = process.env.MONGODB_URL || '';

import mongoose from 'mongoose';

async function removeLegacy() {
  console.log('========================================================');
  console.log('🧹 BẮT ĐẦU XÓA CÁC TRƯỜNG LEGACY KHỎI DATABASE');
  console.log('========================================================\n');

  console.log(`🔌 Đang kết nối tới MongoDB...`);
  await mongoose.connect(MONGODB_URL);
  console.log('✅ Kết nối MongoDB thành công!\n');

  const db = mongoose.connection.db;
  if (!db) throw new Error('Không lấy được database connection');

  // 1. Xóa trong matches (image_attachments)
  console.log('📸 1. Đang làm sạch mảng image_attachments trong matches...');
  const matches = await db.collection('matches').find({ 'image_attachments.0': { $exists: true } }).toArray();
  let cleanedMatchCount = 0;
  for (const match of matches) {
    let changed = false;
    const cleanedAtts = (match.image_attachments || []).map((att: any) => {
      if ('legacy_drive_url' in att || 'legacy_drive_file_id' in att) {
        changed = true;
        const { legacy_drive_url, legacy_drive_file_id, ...rest } = att;
        return rest;
      }
      return att;
    });

    if (changed) {
      await db.collection('matches').updateOne(
        { _id: match._id },
        { $set: { image_attachments: cleanedAtts } }
      );
      cleanedMatchCount++;
    }
  }
  console.log(`  -> Đã làm sạch ${cleanedMatchCount} trận đấu.`);

  // 2. Xóa trong boardgames
  console.log('🎲 2. Đang xóa legacy_thumbnail_* trong boardgames...');
  const bgRes = await db.collection('boardgames').updateMany(
    {},
    {
      $unset: {
        legacy_thumbnail_url: '',
        legacy_thumbnail_drive_id: '',
      },
    }
  );
  console.log(`  -> Đã làm sạch ${bgRes.modifiedCount} trò chơi.`);

  // 3. Xóa trong users
  console.log('👤 3. Đang xóa legacy_avatar_url trong users...');
  const userRes = await db.collection('users').updateMany(
    {},
    {
      $unset: {
        legacy_avatar_url: '',
      },
    }
  );
  console.log(`  -> Đã làm sạch ${userRes.modifiedCount} người chơi.`);

  // 4. Xóa trong settings
  console.log('🏅 4. Đang xóa legacy_value trong settings...');
  const settingRes = await db.collection('settings').updateMany(
    {},
    {
      $unset: {
        legacy_value: '',
      },
    }
  );
  console.log(`  -> Đã làm sạch ${settingRes.modifiedCount} cài đặt.`);

  // 5. Kiểm tra nghiệm thu
  console.log('\n🔍 5. Kiểm tra nghiệm thu sau khi xóa...');
  let remainingLegacyCount = 0;
  for (const colName of ['matches', 'boardgames', 'users', 'settings']) {
    const docs = await db.collection(colName).find({}).toArray();
    for (const doc of docs) {
      const json = JSON.stringify(doc);
      if (json.includes('legacy_')) {
        remainingLegacyCount++;
        console.log(`  ⚠️  [${colName}] còn trường legacy trong doc: ${doc._id}`);
      }
    }
  }

  console.log('\n========================================================');
  if (remainingLegacyCount === 0) {
    console.log('🎉 XUẤT SẮC: ĐÃ XÓA 100% CÁC TRƯỜNG LEGACY TRONG DATABASE!');
    console.log('   (Dữ liệu DB hiện tại hoàn toàn sạch đẹp và gọn gàng)');
  } else {
    console.log(`⚠️  Còn lại ${remainingLegacyCount} bản ghi cần kiểm tra.`);
  }
  console.log('========================================================\n');

  await mongoose.disconnect();
  console.log('🔌 Đã ngắt kết nối database an toàn.');
}

removeLegacy().catch((err) => {
  console.error('Lỗi khi xóa legacy:', err);
  process.exit(1);
});
