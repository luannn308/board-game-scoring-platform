import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import connectDB from '../config/db';
import User from '../models/User';
import Group from '../models/Group';
import GroupMember from '../models/GroupMember';
import GroupBoardGame from '../models/GroupBoardGame';
import BoardGame from '../models/BoardGame';
import Match from '../models/Match';
import MatchPlayer from '../models/MatchPlayer';

export interface MigrationSummary {
  groupId: string;
  groupName: string;
  isDefault: boolean;
  ownerId: string;
  newMembersAdded: number;
  totalMembers: number;
  newGamesAdded: number;
  totalGamesInLibrary: number;
  matchesMigrated: number;
  totalMatchesInGroup: number;
  orphanMatchesCount: number;
}

export async function migrateToMultiTenantLogic(options?: { silent?: boolean }): Promise<MigrationSummary> {
  const log = (msg: string) => {
    if (!options?.silent) {
      console.log(msg);
    }
  };

  log('--- BẮT ĐẦU MIGRATION MULTI-TENANT CHO NHÓM HOMEFUN ---');

  // Bước 1: Tìm tài khoản Admin hoặc người dùng đầu tiên của hệ thống
  log('1. Đang tìm tài khoản quản trị viên sở hữu nhóm...');
  let admin = await User.findOne({ role: 'ADMIN' });
  if (!admin) {
    admin = await User.findOne().sort({ createdAt: 1 });
  }
  if (!admin) {
    throw new Error('Không tìm thấy bất kỳ tài khoản người dùng nào trong cơ sở dữ liệu để gán làm chủ sở hữu nhóm!');
  }
  log(`   -> Tìm thấy chủ sở hữu: ${admin.name} (${admin._id})`);

  // Bước 2: Tìm hoặc tạo "CLB Homefun"
  log('2. Đang kiểm tra / khởi tạo nhóm mặc định CLB Homefun...');
  let homefunGroup = await Group.findOne({ slug: 'homefun' });
  if (!homefunGroup) {
    homefunGroup = await Group.create({
      name: 'CLB Homefun',
      slug: 'homefun',
      invite_code: 'HOMEFUN',
      description: 'Không gian lưu trữ điểm số & lịch sử thi đấu chính thức của CLB Homefun',
      created_by: admin._id,
      is_default: true,
      is_public: false,
      member_count: 1,
      match_count: 0,
    });
    log('   -> Đã khởi tạo mới CLB Homefun.');
  } else {
    if (!homefunGroup.is_default) {
      homefunGroup.is_default = true;
      await homefunGroup.save();
    }
    log('   -> CLB Homefun đã tồn tại, tiếp tục xử lý idempotent.');
  }

  // Bước 3: Di chuyển tất cả Users thành GroupMember của Homefun
  log('3. Đang đồng bộ người dùng vào danh sách thành viên nhóm...');
  const allUsers = await User.find({});
  let newMembersAdded = 0;

  for (const user of allUsers) {
    const existingMember = await GroupMember.findOne({
      group_id: homefunGroup._id,
      user_id: user._id,
    });

    if (!existingMember) {
      const isOwner = user._id.equals(admin._id);
      const memberRole = isOwner ? 'OWNER' : (user.role === 'ADMIN' ? 'ADMIN' : 'MEMBER');

      await GroupMember.create({
        group_id: homefunGroup._id,
        user_id: user._id,
        display_name: user.name,
        avatar_url: user.avatar_url,
        role: memberRole,
        is_virtual: false,
        joined_at: (user as any).createdAt || new Date(),
      });
      newMembersAdded++;
    }
  }
  const totalMembers = await GroupMember.countDocuments({ group_id: homefunGroup._id });
  log(`   -> Đã thêm mới ${newMembersAdded} thành viên. Tổng số thành viên nhóm: ${totalMembers}.`);

  // Bước 4: Thêm toàn bộ các BoardGame vào tủ game của nhóm Homefun
  log('4. Đang đồng bộ danh mục board game vào tủ game của nhóm...');
  const allBoardGames = await BoardGame.find({});
  let newGamesAdded = 0;

  for (const game of allBoardGames) {
    const existingGroupGame = await GroupBoardGame.findOne({
      group_id: homefunGroup._id,
      board_game_id: game._id,
    });

    if (!existingGroupGame) {
      await GroupBoardGame.create({
        group_id: homefunGroup._id,
        board_game_id: game._id,
        custom_name: game.name,
        is_custom: false,
        added_by: admin._id,
      });
      newGamesAdded++;
    }
  }
  const totalGamesInLibrary = await GroupBoardGame.countDocuments({ group_id: homefunGroup._id });
  log(`   -> Đã thêm mới ${newGamesAdded} game vào tủ. Tổng số game trong tủ: ${totalGamesInLibrary}.`);

  // Bước 5: Cập nhật group_id cho tất cả Matches và MatchPlayers chưa có group_id
  log('5. Đang gắn group_id cho các ván đấu lịch sử và người chơi tham gia...');
  const matchFilter = {
    $or: [{ group_id: { $exists: false } }, { group_id: null }],
  };

  const matchUpdateRes = await Match.updateMany(matchFilter, {
    $set: { group_id: homefunGroup._id },
  });
  const matchesMigrated = matchUpdateRes.modifiedCount || 0;

  await MatchPlayer.updateMany(matchFilter, {
    $set: { group_id: homefunGroup._id },
  });

  const totalMatchesInGroup = await Match.countDocuments({ group_id: homefunGroup._id });
  const orphanMatchesCount = await Match.countDocuments(matchFilter);

  // Cập nhật thống kê member_count và match_count cho nhóm
  await Group.updateOne(
    { _id: homefunGroup._id },
    {
      $set: {
        member_count: totalMembers,
        match_count: totalMatchesInGroup,
      },
    }
  );

  log(`   -> Đã di chuyển ${matchesMigrated} ván đấu vào CLB Homefun.`);
  log(`   -> Tổng số ván đấu trong nhóm: ${totalMatchesInGroup}. Ván đấu mồ côi còn lại: ${orphanMatchesCount}.`);
  log('--- MIGRATION HOÀN TẤT THÀNH CÔNG VỚI NGUYÊN TẮC ZERO DATA LOSS ✅ ---');

  return {
    groupId: homefunGroup._id.toString(),
    groupName: homefunGroup.name,
    isDefault: homefunGroup.is_default,
    ownerId: admin._id.toString(),
    newMembersAdded,
    totalMembers,
    newGamesAdded,
    totalGamesInLibrary,
    matchesMigrated,
    totalMatchesInGroup,
    orphanMatchesCount,
  };
}

async function run() {
  console.log('Đang kết nối cơ sở dữ liệu MongoDB Atlas...');
  await connectDB();
  await migrateToMultiTenantLogic();
  await mongoose.disconnect();
  console.log('Đã ngắt kết nối cơ sở dữ liệu an toàn.');
  process.exit(0);
}

if (require.main === module) {
  run().catch((err) => {
    console.error('❌ Lỗi khi thực thi migration script:', err);
    process.exit(1);
  });
}
