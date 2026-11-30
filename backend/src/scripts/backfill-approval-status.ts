import dotenv from 'dotenv';
dotenv.config();
import connectDB from '../config/db';
import BoardGame from '../models/BoardGame';

export async function backfillApprovalStatusLogic(options?: { silent?: boolean }) {
  const log = (msg: string) => {
    if (!options?.silent) {
      console.log(msg);
    }
  };

  log('--- BẮT ĐẦU BACKFILL APPROVAL_STATUS CHO BOARD GAMES ---');

  const result = await BoardGame.updateMany(
    { approval_status: { $nin: ['PENDING', 'REJECTED', 'APPROVED'] } },
    { $set: { approval_status: 'APPROVED' } }
  );

  log(`--- HOÀN TẤT: Đã cập nhật ${result.modifiedCount} games sang APPROVAL_STATUS = APPROVED ---`);

  return {
    matchedCount: result.matchedCount,
    modifiedCount: result.modifiedCount,
  };
}

async function run() {
  await connectDB();
  await backfillApprovalStatusLogic();
  process.exit(0);
}

if (require.main === module) {
  run();
}
