import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import '../models/Category';
import '../models/User';
import '../models/BoardGame';
import '../models/Group';
import '../models/GroupMember';
import '../models/GroupBoardGame';
import '../models/Match';
import '../models/MatchPlayer';

import Group from '../models/Group';
import GroupMember from '../models/GroupMember';
import GroupBoardGame from '../models/GroupBoardGame';
import { _updateGroupMemberStats, _updateGroupBoardGameStats } from '../services/group.service';

async function recalculateGroupStats() {
  const mongoUrl = process.env.MONGODB_URL || '';
  console.log('🔄 Đang kết nối tới MongoDB...');
  await mongoose.connect(mongoUrl);

  const groups = await Group.find({}).lean();
  console.log(`📌 Tìm thấy ${groups.length} nhóm để tính toán chỉ số thống kê.`);

  for (const group of groups) {
    console.log(`\n======================================================`);
    console.log(`🏢 Đang xử lý Nhóm: ${group.name} (${group.slug}) - ID: ${group._id}`);
    console.log(`======================================================`);

    // 1. Thống kê GroupMembers
    const members = await GroupMember.find({ group_id: group._id });
    console.log(`  👥 Đang cập nhật stats cho ${members.length} thành viên...`);
    let memberCount = 0;
    for (const member of members) {
      const stats = await _updateGroupMemberStats(group._id, member._id);
      if (stats && stats.played_count > 0) {
        console.log(`     ✅ [${member.display_name}]: ${stats.played_count} trận | ${stats.win_count} thắng | WinRate: ${stats.win_rate}%`);
      }
      memberCount++;
    }
    console.log(`  ✨ Hoàn tất cập nhật ${memberCount} thành viên.`);

    // 2. Thống kê GroupBoardGames
    const games = await GroupBoardGame.find({ group_id: group._id });
    console.log(`  🎲 Đang cập nhật stats cho ${games.length} board games trong tủ nhóm...`);
    let gameCount = 0;
    for (const game of games) {
      if (game.board_game_id) {
        const stats = await _updateGroupBoardGameStats(group._id, game.board_game_id);
        if (stats && stats.total_played > 0) {
          console.log(`     ✅ [Game ${game.board_game_id}]: ${stats.total_played} lượt chơi | Kỷ lục: ${stats.highest_score}đ (bởi ${stats.highest_score_player?.name || 'N/A'})`);
        }
        gameCount++;
      }
    }
    console.log(`  ✨ Hoàn tất cập nhật ${gameCount} board games.`);
  }

  console.log('\n🎉 TÍNH TOÁN & LƯU CHỈ SỐ STATS CỐ ĐỊNH THÀNH CÔNG RỰC RỠ!\n');
  await mongoose.disconnect();
}

recalculateGroupStats().catch((err) => {
  console.error('❌ Lỗi:', err);
  process.exit(1);
});
