import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

async function runBackup() {
  const mongoUrl = process.env.MONGODB_URL || '';
  if (!mongoUrl) {
    throw new Error('MONGODB_URL không được cấu hình trong .env');
  }

  console.log('🔄 Đang kết nối tới MongoDB...');
  await mongoose.connect(mongoUrl);
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Không thể kết nối tới Database');
  }

  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupDir = path.resolve(__dirname, '../../backups', `backup_${timestamp}`);

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  console.log(`📂 Thư mục backup: ${backupDir}`);

  // Lấy danh sách toàn bộ collections
  const collections = await db.listCollections().toArray();
  const summary: Record<string, number> = {};

  for (const colInfo of collections) {
    const colName = colInfo.name;
    // Bỏ qua system collections nếu có
    if (colName.startsWith('system.')) continue;

    const collection = db.collection(colName);
    const count = await collection.countDocuments();
    const docs = await collection.find({}).toArray();

    const filePath = path.join(backupDir, `${colName}.json`);
    fs.writeFileSync(filePath, JSON.stringify(docs, null, 2), 'utf-8');

    summary[colName] = count;
    console.log(`  ✅ Đã backup collection [${colName}]: ${count} documents -> ${colName}.json`);
  }

  const metaPath = path.join(backupDir, '_metadata.json');
  const metadata = {
    backup_at: now.toISOString(),
    database_name: db.databaseName,
    collections_count: Object.keys(summary).length,
    summary,
  };
  fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2), 'utf-8');

  console.log('\n========================================');
  console.log('🎉 BACKUP DATABASE THÀNH CÔNG RỰC RỠ!');
  console.log(`📁 Đường dẫn: ${backupDir}`);
  console.log('📊 Thống kê:');
  for (const [col, count] of Object.entries(summary)) {
    console.log(`   - ${col.padEnd(20)}: ${count} bản ghi`);
  }
  console.log('========================================\n');

  await mongoose.disconnect();
}

runBackup().catch((err) => {
  console.error('❌ Lỗi khi backup database:', err);
  process.exit(1);
});
