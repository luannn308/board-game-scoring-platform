import mongoose from 'mongoose';
import Group, { IGroup } from '../models/Group';
import GroupMember, {
  DEFAULT_MEMBER_PERMISSIONS,
  GroupMemberPermissions,
  OWNER_PERMISSIONS,
} from '../models/GroupMember';
import GroupBoardGame from '../models/GroupBoardGame';
import BoardGame, { ScoringType } from '../models/BoardGame';
import User, { PermissionAction, PermissionResource } from '../models/User';
import Match from '../models/Match';
import MatchPlayer from '../models/MatchPlayer';
import { cache } from '../utils/cache';
import { createAuditLog, AuditContext } from '../utils/auditLogger';
import { ensureUniqueBoardGameSlug } from './boardGame.service';
import { escapeRegex } from '../utils/string';

export interface CreateGroupDTO {
  name: string;
  description?: string;
  avatar_url?: string;
  is_public?: boolean;
}

export interface QuickCreateGroupBoardGameDTO {
  name: string;
  description?: string;
  thumbnail_url?: string;
  min_players?: number;
  max_players?: number;
  min_play_time?: number;
  max_play_time?: number;
}

const VALID_RESOURCES: PermissionResource[] = ['MATCH', 'BOARDGAME', 'USER', 'CATEGORY'];
const VALID_ACTIONS: PermissionAction[] = ['READ', 'CREATE', 'EDIT', 'DELETE'];

export function sanitizeMemberPermissions(rawPermissions?: any): GroupMemberPermissions {
  const result: GroupMemberPermissions = {
    MATCH: ['READ'],
    BOARDGAME: ['READ'],
    USER: ['READ'],
    CATEGORY: ['READ'],
  };

  if (!rawPermissions || typeof rawPermissions !== 'object') {
    return result;
  }

  for (const resource of VALID_RESOURCES) {
    const incoming = rawPermissions[resource];
    if (Array.isArray(incoming)) {
      const cleaned = Array.from(
        new Set(incoming.filter((act): act is PermissionAction => VALID_ACTIONS.includes(act)))
      );
      if (!cleaned.includes('READ')) {
        cleaned.unshift('READ');
      }
      result[resource] = cleaned;
    }
  }

  return result;
}

export function getEffectivePermissions(
  role?: string,
  permissions?: any
): GroupMemberPermissions {
  if (role === 'OWNER' || role === 'ADMIN') {
    return {
      MATCH: [...(OWNER_PERMISSIONS.MATCH || [])],
      BOARDGAME: [...(OWNER_PERMISSIONS.BOARDGAME || [])],
      USER: [...(OWNER_PERMISSIONS.USER || [])],
      CATEGORY: [...(OWNER_PERMISSIONS.CATEGORY || [])],
    };
  }
  return sanitizeMemberPermissions(permissions);
}

/**
 * Tạo slug định danh từ tên nhóm
 */
export function generateSlug(name: string): string {
  const baseSlug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `${baseSlug || 'nhom'}-${randomSuffix}`;
}

/**
 * Sinh mã mời tham gia nhóm ngẫu nhiên
 */
export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'BG-';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Lấy danh sách các nhóm mà người dùng đang tham gia (hoặc đang chờ duyệt)
 */
export const getUserGroupsLogic = async (userId: string | mongoose.Types.ObjectId) => {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const memberships = await GroupMember.find({ user_id: userObjectId }).lean();

  const visibleMemberships = memberships.filter((m: any) => (m.status || 'ACTIVE') !== 'REMOVED');

  if (!visibleMemberships.length) {
    // Người dùng mới chưa tham gia nhóm nào: trả về danh sách rỗng để hiển thị luồng Onboarding
    return [];
  }

  const groupIds = visibleMemberships.map((m) => m.group_id);
  const groups = await Group.find({ _id: { $in: groupIds } }).lean();

  const memberMap = new Map<string, any>();
  visibleMemberships.forEach((m) => {
    memberMap.set(m.group_id.toString(), m);
  });

  return groups.map((g) => {
    const member = memberMap.get(g._id.toString());
    const myRole = member?.role || 'MEMBER';
    const myStatus = member?.status || 'ACTIVE';
    const myPermissions =
      myStatus === 'ACTIVE'
        ? getEffectivePermissions(myRole, member?.permissions)
        : { ...DEFAULT_MEMBER_PERMISSIONS };

    return {
      ...g,
      invite_code: myStatus === 'ACTIVE' ? g.invite_code : undefined,
      my_role: myRole,
      my_status: myStatus,
      my_permissions: myPermissions,
    };
  });
};

/**
 * Kiểm tra tư cách thành viên (và vai trò tùy chọn) của người dùng trong một nhóm cụ thể
 */
export const assertGroupMembership = async (
  groupId: string | mongoose.Types.ObjectId,
  requesterId?: string | mongoose.Types.ObjectId,
  requesterRole?: string,
  allowedRoles?: Array<'OWNER' | 'ADMIN' | 'MEMBER'>
) => {
  if (!requesterId) {
    throw new Error('Vui lòng đăng nhập để truy cập nhóm');
  }

  if (requesterRole === 'ADMIN') {
    return null;
  }

  const member = await GroupMember.findOne({
    group_id: new mongoose.Types.ObjectId(groupId),
    user_id: new mongoose.Types.ObjectId(requesterId),
  }).lean();

  if (!member || (member.status || 'ACTIVE') === 'REMOVED') {
    throw new Error('Bạn không phải là thành viên của nhóm này');
  }

  if (member.status === 'PENDING') {
    throw new Error('Yêu cầu tham gia nhóm của bạn đang chờ Chủ nhóm phê duyệt');
  }

  if (allowedRoles && !allowedRoles.includes(member.role)) {
    throw new Error('Chỉ quản trị viên hoặc chủ nhóm mới có quyền thực hiện thao tác này');
  }

  return member;
};

/**
 * Kiểm tra quyền thao tác theo đối tượng (resource) & hành động (action) trong nhóm
 */
export const assertGroupResourcePermission = async (
  groupId: string | mongoose.Types.ObjectId,
  requesterId?: string | mongoose.Types.ObjectId,
  requesterRole?: string,
  resource?: PermissionResource,
  action?: PermissionAction
) => {
  const member = await assertGroupMembership(groupId, requesterId, requesterRole);
  if (!member) {
    return null;
  }

  if (member.role === 'OWNER' || member.role === 'ADMIN') {
    return member;
  }

  if (resource && action) {
    const effective = getEffectivePermissions(member.role, member.permissions);
    if (effective[resource]?.includes(action)) {
      return member;
    }
  }

  throw new Error('Chỉ quản trị viên hoặc chủ nhóm mới có quyền thực hiện thao tác này');
};

/**
 * Xem chi tiết thông tin một nhóm
 */
export const getGroupByIdLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  userId?: string | mongoose.Types.ObjectId,
  userRole?: string
) => {
  const group = await Group.findById(groupId).lean();
  if (!group) {
    throw new Error('Nhóm không tồn tại');
  }

  const member = await assertGroupMembership(group._id, userId, userRole);

  return {
    ...group,
    my_role: member ? member.role : userRole === 'ADMIN' ? 'OWNER' : null,
    my_status: member ? member.status || 'ACTIVE' : userRole === 'ADMIN' ? 'ACTIVE' : null,
    my_permissions: member
      ? getEffectivePermissions(member.role, member.permissions)
      : userRole === 'ADMIN'
        ? getEffectivePermissions('OWNER')
        : null,
  };
};

/**
 * Tạo nhóm mới và gán người tạo làm OWNER
 */
export const createGroupLogic = async (userId: string | mongoose.Types.ObjectId, data: CreateGroupDTO) => {
  if (!data.name || !data.name.trim()) {
    throw new Error('Tên nhóm không được để trống');
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const user = await User.findById(userObjectId);
  if (!user) {
    throw new Error('Người dùng không tồn tại');
  }

  let slug = generateSlug(data.name);
  let inviteCode = generateInviteCode();

  // Đảm bảo invite_code duy nhất
  let existingCode = await Group.findOne({ invite_code: inviteCode });
  while (existingCode) {
    inviteCode = generateInviteCode();
    existingCode = await Group.findOne({ invite_code: inviteCode });
  }

  const newGroup = await Group.create({
    name: data.name.trim(),
    slug,
    description: data.description?.trim(),
    avatar_url: data.avatar_url?.trim(),
    created_by: userObjectId,
    invite_code: inviteCode,
    is_default: false,
    is_public: !!data.is_public,
    member_count: 1,
    match_count: 0,
  });

  // Tạo bản ghi GroupMember cho OWNER
  await GroupMember.create({
    group_id: newGroup._id,
    user_id: userObjectId,
    display_name: user.name,
    avatar_url: user.avatar_url,
    role: 'OWNER',
    status: 'ACTIVE',
    permissions: getEffectivePermissions('OWNER'),
    is_virtual: false,
    joined_at: new Date(),
  });

  return newGroup;
};

/**
 * Tham gia nhóm bằng mã mời (Invite Code - Luồng 1 chiều chờ Chủ nhóm duyệt)
 */
export const joinGroupByInviteCodeLogic = async (
  userId: string | mongoose.Types.ObjectId,
  inviteCode: string
) => {
  const trimmedCode = (inviteCode || '').trim().toUpperCase();
  if (!trimmedCode) {
    throw new Error('Mã mời không được để trống');
  }

  const group = await Group.findOne({ invite_code: trimmedCode });
  if (!group) {
    throw new Error('Mã mời không hợp lệ hoặc nhóm không tồn tại');
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  const existingMember = await GroupMember.findOne({
    group_id: group._id,
    user_id: userObjectId,
  });

  if (existingMember) {
    const currentStatus = existingMember.status || 'ACTIVE';
    if (currentStatus === 'ACTIVE') {
      return {
        alreadyMember: true,
        pendingApproval: false,
        status: 'ACTIVE',
        group,
        member: existingMember,
      };
    }

    if (currentStatus === 'PENDING') {
      return {
        alreadyMember: false,
        pendingApproval: true,
        status: 'PENDING',
        group,
        member: existingMember,
      };
    }

    // Trường hợp thành viên từng ở trạng thái REMOVED xin gia nhập lại
    existingMember.status = 'PENDING';
    existingMember.permissions = { ...DEFAULT_MEMBER_PERMISSIONS };
    existingMember.joined_at = new Date();
    if (typeof (existingMember as any).save === 'function') {
      await existingMember.save();
    } else {
      await GroupMember.updateOne(
        { _id: existingMember._id },
        {
          $set: {
            status: 'PENDING',
            permissions: { ...DEFAULT_MEMBER_PERMISSIONS },
            joined_at: existingMember.joined_at,
          },
        }
      );
    }

    cache.del(`group:member:${group._id}:${userObjectId}`);

    return {
      alreadyMember: false,
      pendingApproval: true,
      status: 'PENDING',
      group,
      member: existingMember,
    };
  }

  const user = await User.findById(userObjectId);
  const newMember = await GroupMember.create({
    group_id: group._id,
    user_id: userObjectId,
    display_name: user?.name || 'Thành viên mới',
    avatar_url: user?.avatar_url,
    role: 'MEMBER',
    status: 'PENDING',
    permissions: { ...DEFAULT_MEMBER_PERMISSIONS },
    is_virtual: false,
    joined_at: new Date(),
  });

  cache.del(`group:detail:${group._id}`);
  cache.del(`group:member:${group._id}:${userObjectId}`);

  return {
    alreadyMember: false,
    pendingApproval: true,
    status: 'PENDING',
    group,
    member: newMember,
  };
};

/**
 * Chủ nhóm / Quản trị nhóm duyệt yêu cầu tham gia nhóm (PENDING -> ACTIVE)
 */
export const approveGroupMemberLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  memberId: string | mongoose.Types.ObjectId,
  requesterId: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  await assertGroupMembership(groupId, requesterId, requesterRole, ['OWNER', 'ADMIN']);

  const member = await GroupMember.findOne({
    _id: new mongoose.Types.ObjectId(memberId),
    group_id: new mongoose.Types.ObjectId(groupId),
  });

  if (!member) {
    throw new Error('Không tìm thấy yêu cầu tham gia nhóm');
  }

  if ((member.status || 'ACTIVE') === 'ACTIVE') {
    return member;
  }

  member.status = 'ACTIVE';
  member.permissions = { ...DEFAULT_MEMBER_PERMISSIONS };
  member.joined_at = new Date();

  if (typeof (member as any).save === 'function') {
    await member.save();
  } else {
    await GroupMember.updateOne(
      { _id: member._id },
      {
        $set: {
          status: 'ACTIVE',
          permissions: { ...DEFAULT_MEMBER_PERMISSIONS },
          joined_at: member.joined_at,
        },
      }
    );
  }

  await Group.updateOne({ _id: new mongoose.Types.ObjectId(groupId) }, { $inc: { member_count: 1 } });
  cache.del(`group:detail:${groupId}`);
  if (member.user_id) {
    cache.del(`group:member:${groupId}:${member.user_id}`);
  }

  return member;
};

/**
 * Chủ nhóm / Quản trị nhóm từ chối yêu cầu tham gia nhóm (PENDING)
 */
export const rejectGroupMemberLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  memberId: string | mongoose.Types.ObjectId,
  requesterId: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  await assertGroupMembership(groupId, requesterId, requesterRole, ['OWNER', 'ADMIN']);

  const member = await GroupMember.findOne({
    _id: new mongoose.Types.ObjectId(memberId),
    group_id: new mongoose.Types.ObjectId(groupId),
  });

  if (!member) {
    throw new Error('Không tìm thấy yêu cầu tham gia nhóm');
  }

  if ((member.status || 'ACTIVE') !== 'PENDING') {
    throw new Error('Chỉ có thể từ chối thành viên đang ở trạng thái chờ duyệt');
  }

  const playedCount = member.stats?.played_count || 0;
  if (playedCount > 0) {
    member.status = 'REMOVED';
    if (typeof (member as any).save === 'function') {
      await member.save();
    } else {
      await GroupMember.updateOne({ _id: member._id }, { $set: { status: 'REMOVED' } });
    }
  } else {
    await GroupMember.deleteOne({ _id: member._id });
  }

  cache.del(`group:detail:${groupId}`);
  if (member.user_id) {
    cache.del(`group:member:${groupId}:${member.user_id}`);
  }

  return { success: true, message: 'Đã từ chối yêu cầu tham gia nhóm' };
};

/**
 * Cập nhật phân quyền chi tiết của thành viên trong nhóm
 */
export const updateGroupMemberPermissionsLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  memberId: string | mongoose.Types.ObjectId,
  permissions: any,
  requesterId: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  await assertGroupMembership(groupId, requesterId, requesterRole, ['OWNER', 'ADMIN']);

  const member = await GroupMember.findOne({
    _id: new mongoose.Types.ObjectId(memberId),
    group_id: new mongoose.Types.ObjectId(groupId),
  });

  if (!member) {
    throw new Error('Không tìm thấy thành viên trong nhóm');
  }

  if (member.role === 'OWNER') {
    throw new Error('Không thể chỉnh sửa quyền của chủ sở hữu nhóm');
  }

  if (member.status === 'REMOVED') {
    throw new Error('Không thể chỉnh sửa quyền của thành viên đã rời nhóm');
  }

  const sanitized = sanitizeMemberPermissions(permissions);
  member.permissions = sanitized;

  if (typeof (member as any).save === 'function') {
    await member.save();
  } else {
    await GroupMember.updateOne({ _id: member._id }, { $set: { permissions: sanitized } });
  }

  if (member.user_id) {
    cache.del(`group:member:${groupId}:${member.user_id}`);
  }

  return member;
};

/**
 * Lấy danh sách thành viên của nhóm (bao gồm cả người chơi ảo)
 */
export const getGroupMembersLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  requesterId?: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  if (requesterId) {
    await assertGroupMembership(groupId, requesterId, requesterRole);
  }

  const members = await GroupMember.find({
    group_id: new mongoose.Types.ObjectId(groupId),
  })
    .populate('user_id', 'name email avatar_url role')
    .sort({ role: 1, joined_at: 1 })
    .lean();

  return members;
};

/**
 * Tạo người chơi ảo (Virtual Player) trong nhóm
 */
export const createVirtualMemberLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  data: { display_name: string; avatar_url?: string },
  requesterId?: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  if (requesterId) {
    await assertGroupMembership(groupId, requesterId, requesterRole, ['OWNER', 'ADMIN']);
  }

  if (!data.display_name?.trim()) {
    throw new Error('Tên người chơi không được để trống');
  }

  const group = await Group.findById(groupId);
  if (!group) {
    throw new Error('Nhóm không tồn tại');
  }

  const newMember = await GroupMember.create({
    group_id: new mongoose.Types.ObjectId(groupId),
    user_id: null,
    display_name: data.display_name.trim(),
    avatar_url: data.avatar_url?.trim(),
    role: 'MEMBER',
    status: 'ACTIVE',
    permissions: { ...DEFAULT_MEMBER_PERMISSIONS },
    is_virtual: true,
    joined_at: new Date(),
  });

  await Group.updateOne({ _id: group._id }, { $inc: { member_count: 1 } });
  cache.del(`group:detail:${group._id}`);

  return newMember;
};

/**
 * Xóa thành viên hoặc người chơi ảo khỏi nhóm
 * - Nếu đã có lịch sử trận đấu (played_count > 0 hoặc có trong MatchPlayer): chuyển sang status = 'REMOVED' (không bật is_virtual = true)
 * - Nếu chưa có lịch sử trận đấu: xóa bản ghi GroupMember
 */
export const deleteGroupMemberLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  memberId: string | mongoose.Types.ObjectId,
  requestUserId: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  await assertGroupMembership(groupId, requestUserId, requesterRole, ['OWNER', 'ADMIN']);

  const member = await GroupMember.findOne({
    _id: new mongoose.Types.ObjectId(memberId),
    group_id: new mongoose.Types.ObjectId(groupId),
  });

  if (!member) {
    throw new Error('Không tìm thấy thành viên trong nhóm');
  }

  if (member.role === 'OWNER') {
    throw new Error('Không thể xóa chủ sở hữu nhóm');
  }

  const previousStatus = member.status || 'ACTIVE';
  if (previousStatus === 'REMOVED') {
    return {
      success: true,
      status: 'REMOVED',
      message: 'Thành viên này đã rời nhóm trước đó',
    };
  }

  let hasMatchHistory = (member.stats?.played_count || 0) > 0;
  if (!hasMatchHistory && typeof MatchPlayer.findOne === 'function') {
    const targetPlayerId = member.user_id || member._id;
    const matchPlayerRecord = await MatchPlayer.findOne({
      group_id: new mongoose.Types.ObjectId(groupId),
      user_id: targetPlayerId,
    })
      .select('_id')
      .lean();
    hasMatchHistory = !!matchPlayerRecord;
  }

  if (hasMatchHistory) {
    member.status = 'REMOVED';
    if (typeof (member as any).save === 'function') {
      await member.save();
    } else {
      await GroupMember.updateOne({ _id: member._id }, { $set: { status: 'REMOVED' } });
    }

    if (previousStatus === 'ACTIVE') {
      await Group.updateOne({ _id: new mongoose.Types.ObjectId(groupId) }, { $inc: { member_count: -1 } });
    }
    cache.del(`group:detail:${groupId}`);
    if (member.user_id) {
      cache.del(`group:member:${groupId}:${member.user_id}`);
    }

    return {
      success: true,
      status: 'REMOVED',
      message: 'Đã xóa thành viên khỏi nhóm và giữ nguyên lịch sử trận đấu',
    };
  }

  await GroupMember.deleteOne({ _id: member._id });
  if (previousStatus === 'ACTIVE') {
    await Group.updateOne({ _id: new mongoose.Types.ObjectId(groupId) }, { $inc: { member_count: -1 } });
  }
  cache.del(`group:detail:${groupId}`);
  if (member.user_id) {
    cache.del(`group:member:${groupId}:${member.user_id}`);
  }

  return {
    success: true,
    status: 'DELETED',
    message: 'Đã xóa thành viên khỏi nhóm',
  };
};

/**
 * Liên kết Người chơi ảo vào tài khoản User thật
 */
export const linkVirtualMemberLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  memberId: string | mongoose.Types.ObjectId,
  targetUserId: string | mongoose.Types.ObjectId,
  requesterId?: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  if (requesterId) {
    await assertGroupMembership(groupId, requesterId, requesterRole, ['OWNER', 'ADMIN']);
  }

  const member = await GroupMember.findOne({
    _id: new mongoose.Types.ObjectId(memberId),
    group_id: new mongoose.Types.ObjectId(groupId),
    is_virtual: true,
  });

  if (!member) {
    throw new Error('Không tìm thấy người chơi ảo hợp lệ để liên kết');
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new Error('Tài khoản người dùng cần liên kết không tồn tại');
  }

  // Kiểm tra user thật đã tham gia nhóm chưa
  const existingMembership = await GroupMember.findOne({
    group_id: new mongoose.Types.ObjectId(groupId),
    user_id: targetUser._id,
  });

  if (existingMembership) {
    throw new Error('Người dùng này đã là thành viên của nhóm');
  }

  member.user_id = targetUser._id;
  member.is_virtual = false;
  if (!member.avatar_url && targetUser.avatar_url) {
    member.avatar_url = targetUser.avatar_url;
  }
  await member.save();

  return member;
};

/**
 * Lấy danh sách các Board Games trong Tủ game của nhóm
 */
export const getGroupBoardGamesLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  requesterId?: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  if (requesterId) {
    await assertGroupMembership(groupId, requesterId, requesterRole);
  }

  const groupGames = await GroupBoardGame.find({
    group_id: new mongoose.Types.ObjectId(groupId),
  })
    .populate({
      path: 'board_game_id',
      populate: { path: 'category_ids', select: 'name' },
    })
    .sort({ createdAt: -1 })
    .lean();

  return groupGames
    .filter((gg) => gg.board_game_id)
    .map((gg) => {
      const bg = gg.board_game_id as any;
      return {
        _id: bg._id,
        group_board_game_id: gg._id,
        name: gg.custom_name || bg.name,
        description: bg.description,
        thumbnail_url: bg.thumbnail_url,
        min_players: bg.min_players,
        max_players: bg.max_players,
        min_play_time: bg.min_play_time,
        max_play_time: bg.max_play_time,
        scoring_type: bg.scoring_type,
        approval_status: bg.approval_status || 'APPROVED',
        category_ids: bg.category_ids,
        score_columns: bg.score_columns,
        factions: bg.factions,
        stats: gg.stats || {
          total_played: 0,
          highest_score: 0,
          highest_score_player: null,
          average_score: 0,
          last_played_at: null,
        },
        is_custom: gg.is_custom,
        added_at: gg.createdAt,
      };
    });
};

/**
 * Thêm một Board Game từ Kho mẫu chung vào Tủ game của nhóm
 */
export const addBoardGameToGroupLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  boardGameId: string | mongoose.Types.ObjectId,
  addedByUserId: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  await assertGroupResourcePermission(groupId, addedByUserId, requesterRole, 'BOARDGAME', 'CREATE');

  const game = await BoardGame.findById(boardGameId);
  if (!game) {
    throw new Error('Board game không tồn tại trong kho mẫu');
  }

  const existing = await GroupBoardGame.findOne({
    group_id: new mongoose.Types.ObjectId(groupId),
    board_game_id: game._id,
  });

  if (existing) {
    throw new Error('Game này đã có sẵn trong Tủ game của nhóm');
  }

  const newGroupGame = await GroupBoardGame.create({
    group_id: new mongoose.Types.ObjectId(groupId),
    board_game_id: game._id,
    added_by: new mongoose.Types.ObjectId(addedByUserId),
    is_custom: false,
  });

  // Tính toán hoặc khởi tạo stats cho game trong tủ nhóm
  await _updateGroupBoardGameStats(groupId, game._id);

  return newGroupGame;
};

/**
 * Tạo game nhanh cho Tủ game của nhóm (Mặc định TOTAL_SCORE_ONLY & approval_status = 'PENDING')
 */
export const quickCreateGroupBoardGameLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  data: QuickCreateGroupBoardGameDTO,
  requesterId: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  await assertGroupResourcePermission(groupId, requesterId, requesterRole, 'BOARDGAME', 'CREATE');

  const name = (data?.name || '').trim();
  if (!name) {
    throw new Error('Tên board game không được để trống');
  }

  const group = await Group.findById(groupId);
  if (!group) {
    throw new Error('Nhóm không tồn tại');
  }

  const slug = await ensureUniqueBoardGameSlug(name);
  const minPlayers = Math.max(1, Number(data.min_players) || 2);
  const maxPlayers = Math.max(minPlayers, Number(data.max_players) || 6);
  const minPlayTime = Math.max(0, Number(data.min_play_time) || 15);
  const maxPlayTime = Math.max(minPlayTime, Number(data.max_play_time) || 60);

  const newGame = await BoardGame.create({
    name,
    slug,
    is_public: false,
    approval_status: 'PENDING',
    created_by_group_id: new mongoose.Types.ObjectId(groupId),
    description: data.description?.trim() || '',
    thumbnail_url: data.thumbnail_url?.trim() || '',
    min_players: minPlayers,
    max_players: maxPlayers,
    min_play_time: minPlayTime,
    max_play_time: maxPlayTime,
    scoring_type: ScoringType.TOTAL_SCORE_ONLY,
    score_columns: [
      {
        id: 'total_score',
        name: 'Điểm tổng',
        type: 'number',
      },
    ],
    factions: [],
    category_ids: [],
  });

  const newGroupGame = await GroupBoardGame.create({
    group_id: new mongoose.Types.ObjectId(groupId),
    board_game_id: newGame._id,
    added_by: new mongoose.Types.ObjectId(requesterId),
    is_custom: true,
  });

  cache.delPrefix('board-games:');

  return {
    _id: newGame._id,
    group_board_game_id: newGroupGame._id,
    name: newGame.name,
    description: newGame.description,
    thumbnail_url: newGame.thumbnail_url,
    min_players: newGame.min_players,
    max_players: newGame.max_players,
    min_play_time: newGame.min_play_time,
    max_play_time: newGame.max_play_time,
    scoring_type: newGame.scoring_type,
    approval_status: newGame.approval_status,
    category_ids: newGame.category_ids,
    score_columns: newGame.score_columns,
    factions: newGame.factions,
    stats: {
      total_played: 0,
      highest_score: 0,
      highest_score_player: null,
      average_score: 0,
      last_played_at: null,
    },
    is_custom: true,
    added_at: newGroupGame.createdAt,
  };
};

/**
 * Xóa Board Game khỏi Tủ game của nhóm
 */
export const removeBoardGameFromGroupLogic = async (
  groupId: string | mongoose.Types.ObjectId,
  boardGameId: string | mongoose.Types.ObjectId,
  requesterId?: string | mongoose.Types.ObjectId,
  requesterRole?: string
) => {
  if (requesterId) {
    await assertGroupResourcePermission(groupId, requesterId, requesterRole, 'BOARDGAME', 'DELETE');
  }

  const result = await GroupBoardGame.deleteOne({
    group_id: new mongoose.Types.ObjectId(groupId),
    board_game_id: new mongoose.Types.ObjectId(boardGameId),
  });

  if (result.deletedCount === 0) {
    throw new Error('Game này không nằm trong Tủ game của nhóm');
  }

  return { success: true, message: 'Đã xóa game khỏi Tủ game của nhóm' };
};

/**
 * Tính toán và lưu trước chỉ số thống kê (Materialized Stats) cho một thành viên trong nhóm
 */
export const _updateGroupMemberStats = async (
  groupId: string | mongoose.Types.ObjectId,
  userIdOrMemberId: string | mongoose.Types.ObjectId
) => {
  const groupObjId = new mongoose.Types.ObjectId(groupId);
  const targetObjId = new mongoose.Types.ObjectId(userIdOrMemberId);

  // Tìm GroupMember (có thể targetObjId là user_id hoặc chính là _id của virtual member)
  const member = await GroupMember.findOne({
    group_id: groupObjId,
    $or: [{ user_id: targetObjId }, { _id: targetObjId }],
  });

  if (!member) return null;

  const playerTargetId = member.user_id || member._id;

  const results = await MatchPlayer.aggregate([
    {
      $match: {
        group_id: groupObjId,
        user_id: playerTargetId,
        rank: { $ne: null },
      },
    },
    {
      $lookup: {
        from: 'matches',
        localField: 'match_id',
        foreignField: '_id',
        as: 'match',
      },
    },
    { $unwind: '$match' },
    {
      $group: {
        _id: null,
        played_count: { $sum: 1 },
        win_count: { $sum: { $cond: ['$is_winner', 1, 0] } },
        last_place_count: {
          $sum: { $cond: [{ $eq: ['$rank', '$match.player_count'] }, 1, 0] },
        },
        total_score: { $sum: '$total_score' },
        best_score: { $max: '$total_score' },
        average_score: { $avg: '$total_score' },
        average_rank: { $avg: '$rank' },
        last_played_at: { $max: '$match.play_date' },
        board_games: { $addToSet: '$match.board_game_id' },
      },
    },
  ]);

  const raw = results[0] || {
    played_count: 0,
    win_count: 0,
    last_place_count: 0,
    total_score: 0,
    best_score: 0,
    average_score: 0,
    average_rank: 0,
    last_played_at: null,
    board_games: [],
  };

  const played = raw.played_count || 0;
  const wins = raw.win_count || 0;
  const lastPlaces = raw.last_place_count || 0;

  const stats = {
    played_count: played,
    win_count: wins,
    win_rate: played > 0 ? Math.round((wins / played) * 10000) / 100 : 0,
    last_place_count: lastPlaces,
    last_place_rate: played > 0 ? Math.round((lastPlaces / played) * 10000) / 100 : 0,
    average_rank: played > 0 ? Math.round((raw.average_rank || 0) * 100) / 100 : 0,
    average_score: played > 0 ? Math.round((raw.average_score || 0) * 100) / 100 : 0,
    total_score: raw.total_score || 0,
    best_score: raw.best_score || 0,
    board_games_count: (raw.board_games || []).length,
    last_played_at: raw.last_played_at || null,
  };

  await GroupMember.findByIdAndUpdate(member._id, { $set: { stats } });
  cache.delPrefix(`users:overview:${groupObjId}:`);
  return stats;
};

/**
 * Tính toán và lưu trước chỉ số thống kê (Materialized Stats) cho một Board Game trong Tủ nhóm
 */
export const _updateGroupBoardGameStats = async (
  groupId: string | mongoose.Types.ObjectId,
  boardGameId: string | mongoose.Types.ObjectId
) => {
  const groupObjId = new mongoose.Types.ObjectId(groupId);
  const bgObjId = new mongoose.Types.ObjectId(boardGameId);

  const groupGame = await GroupBoardGame.findOne({
    group_id: groupObjId,
    board_game_id: bgObjId,
  });

  if (!groupGame) return null;

  const matches = await Match.find({
    group_id: groupObjId,
    board_game_id: bgObjId,
  })
    .select('_id play_date')
    .sort({ play_date: -1 })
    .lean();

  if (matches.length === 0) {
    const emptyStats = {
      total_played: 0,
      highest_score: 0,
      highest_score_player: null,
      average_score: 0,
      last_played_at: null,
    };
    await GroupBoardGame.findByIdAndUpdate(groupGame._id, { $set: { stats: emptyStats } });
    cache.delPrefix(`board-games:overview:${groupObjId}:`);
    return emptyStats;
  }

  const matchIds = matches.map((m) => m._id);
  const latestMatch = matches[0];

  const [aggResult, topPlayerAgg] = await Promise.all([
    MatchPlayer.aggregate([
      { $match: { match_id: { $in: matchIds }, rank: { $ne: null } } },
      {
        $group: {
          _id: null,
          highest_score: { $max: '$total_score' },
          average_score: { $avg: '$total_score' },
        },
      },
    ]),
    MatchPlayer.aggregate([
      { $match: { match_id: { $in: matchIds }, rank: { $ne: null } } },
      { $sort: { total_score: -1, rank: 1 } },
      { $limit: 1 },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'groupmembers',
          localField: 'user_id',
          foreignField: '_id',
          as: 'member',
        },
      },
      { $unwind: { path: '$member', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          user_id: 1,
          score: '$total_score',
          match_id: 1,
          name: { $ifNull: ['$user.name', { $ifNull: ['$member.display_name', 'Người chơi'] }] },
          avatar_url: { $ifNull: ['$user.avatar_url', '$member.avatar_url'] },
        },
      },
    ]),
  ]);

  const rawAgg = aggResult[0] || { highest_score: 0, average_score: 0 };
  const topPlayer = topPlayerAgg[0] || null;

  const stats = {
    total_played: matches.length,
    highest_score: rawAgg.highest_score || 0,
    highest_score_player: topPlayer
      ? {
          user_id: topPlayer.user_id,
          name: topPlayer.name,
          avatar_url: topPlayer.avatar_url,
          score: topPlayer.score,
          match_id: topPlayer.match_id,
        }
      : null,
    average_score: Math.round((rawAgg.average_score || 0) * 100) / 100,
    last_played_at: latestMatch.play_date || null,
  };

  await GroupBoardGame.findByIdAndUpdate(groupGame._id, { $set: { stats } });
  cache.delPrefix(`board-games:overview:${groupObjId}:`);
  return stats;
};

/**
 * Lấy danh sách toàn bộ các nhóm trên hệ thống có phân trang cho Super-Admin
 */
export const getAllGroupsForAdminLogic = async (
  filters: { search?: string; status?: string } = {},
  options: { page?: number; limit?: number } = {}
) => {
  const page = Math.max(1, options.page || 1);
  const limit = Math.max(1, Math.min(options.limit || 10, 100));
  const skip = (page - 1) * limit;

  const query: any = {};

  if (typeof filters.search === 'string' && filters.search.trim()) {
    const searchRegex = new RegExp(escapeRegex(filters.search.trim()), 'i');
    query.$or = [{ name: searchRegex }, { slug: searchRegex }];
  }

  if (filters.status && filters.status !== 'all') {
    query.status = filters.status;
  }

  const [groups, totalResults] = await Promise.all([
    Group.find(query)
      .populate('created_by', 'name email avatar_url')
      .sort({ is_default: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Group.countDocuments(query),
  ]);

  return {
    results: groups,
    totalResults,
    page,
    limit,
    totalPages: Math.ceil(totalResults / limit) || 1,
  };
};

/**
 * Cập nhật trạng thái nhóm (ACTIVE / SUSPENDED) dành riêng cho Super-Admin
 */
export const updateGroupStatusLogic = async (
  groupId: string,
  status: 'ACTIVE' | 'SUSPENDED',
  context?: AuditContext
) => {
  if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
    throw new Error('Trạng thái nhóm không hợp lệ');
  }

  const group = await Group.findById(groupId);
  if (!group) {
    throw new Error('Nhóm không tồn tại');
  }

  if (group.is_default && status === 'SUSPENDED') {
    throw new Error('Không thể tạm dừng hoạt động nhóm mặc định của hệ thống');
  }

  const beforeLogData = group.toObject();
  group.status = status;
  await group.save();

  // Xóa cache chi tiết nhóm
  cache.del(`group:detail:${groupId}`);
  cache.del('group:default');

  createAuditLog({
    context,
    action: 'UPDATE',
    resource: 'USER',
    resourceId: group._id as mongoose.Types.ObjectId,
    summary: `Người dùng ${context?.actor?.name || 'System'} đã chuyển trạng thái nhóm ${group.name} thành ${status}`,
    before: beforeLogData,
    after: group.toObject(),
  });

  return group;
};
