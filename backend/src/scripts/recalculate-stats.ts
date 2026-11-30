import dotenv from 'dotenv';
dotenv.config();
import connectDB from '../config/db';
import { recalculateAllStatsLogic } from '../services/stats.service';
import mongoose from 'mongoose';

async function run() {
    console.log('Đang kết nối cơ sở dữ liệu...');
    await connectDB();
    console.log('Bắt đầu tính toán lại toàn bộ thống kê (recalculate all stats)...');
    await recalculateAllStatsLogic();
    console.log('✅ Đã tính toán lại toàn bộ thống kê thành công!');
    await mongoose.disconnect();
    process.exit(0);
}

run().catch((err) => {
    console.error('❌ Lỗi khi chạy script recalculate stats:', err);
    process.exit(1);
});
