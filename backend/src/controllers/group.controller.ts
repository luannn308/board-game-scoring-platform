import { Request, Response } from 'express';
import {
  getUserGroupsLogic,
  getGroupByIdLogic,
  createGroupLogic,
  joinGroupByInviteCodeLogic,
  approveGroupMemberLogic,
  rejectGroupMemberLogic,
  updateGroupMemberPermissionsLogic,
  getGroupMembersLogic,
  createVirtualMemberLogic,
  deleteGroupMemberLogic,
  linkVirtualMemberLogic,
  getGroupBoardGamesLogic,
  addBoardGameToGroupLogic,
  quickCreateGroupBoardGameLogic,
  removeBoardGameFromGroupLogic,
} from '../services/group.service';

function getErrorStatus(error: any, fallbackStatus: number): number {
  const msg = String(error?.message || '');
  if (
    msg.includes('không phải là thành viên') ||
    msg.includes('không có quyền') ||
    msg.includes('Chỉ quản trị viên') ||
    msg.includes('chờ Chủ nhóm phê duyệt')
  ) {
    return 403;
  }
  if (msg.includes('Vui lòng đăng nhập')) {
    return 401;
  }
  if (msg.includes('không tồn tại') || msg.includes('Không tìm thấy')) {
    return 404;
  }
  return fallbackStatus;
}

export const getMyGroups = async (req: any, res: Response) => {
  try {
    const groups = await getUserGroupsLogic(req.user._id);
    return res.status(200).json({
      success: true,
      data: groups,
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi lấy danh sách nhóm',
    });
  }
};

export const getGroupById = async (req: any, res: Response) => {
  try {
    const group = await getGroupByIdLogic(req.params.id, req.user?._id, req.user?.role);
    return res.status(200).json({
      success: true,
      data: group,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 404)).json({
      success: false,
      message: error.message || 'Không tìm thấy nhóm',
    });
  }
};

export const createGroup = async (req: any, res: Response) => {
  try {
    const { name, description, avatar_url, is_public } = req.body;
    const group = await createGroupLogic(req.user._id, {
      name,
      description,
      avatar_url,
      is_public,
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo nhóm thành công',
      data: group,
    });
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Lỗi khi tạo nhóm mới',
    });
  }
};

export const joinGroupByInviteCode = async (req: any, res: Response) => {
  try {
    const { invite_code } = req.body;
    const result = await joinGroupByInviteCodeLogic(req.user._id, invite_code);

    const message = result.alreadyMember
      ? 'Bạn đã là thành viên của nhóm này'
      : result.pendingApproval
        ? 'Đã gửi yêu cầu tham gia nhóm. Vui lòng chờ Chủ nhóm phê duyệt'
        : 'Tham gia nhóm thành công';

    return res.status(200).json({
      success: true,
      message,
      data: result,
    });
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Lỗi khi tham gia nhóm bằng mã mời',
    });
  }
};

export const approveGroupMember = async (req: any, res: Response) => {
  try {
    const member = await approveGroupMemberLogic(
      req.params.id,
      req.params.memberId,
      req.user._id,
      req.user?.role
    );

    return res.status(200).json({
      success: true,
      message: 'Đã phê duyệt thành viên vào nhóm',
      data: member,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi phê duyệt thành viên',
    });
  }
};

export const rejectGroupMember = async (req: any, res: Response) => {
  try {
    const result = await rejectGroupMemberLogic(
      req.params.id,
      req.params.memberId,
      req.user._id,
      req.user?.role
    );

    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi từ chối yêu cầu tham gia nhóm',
    });
  }
};

export const updateGroupMemberPermissions = async (req: any, res: Response) => {
  try {
    const { permissions } = req.body;
    const updatedMember = await updateGroupMemberPermissionsLogic(
      req.params.id,
      req.params.memberId,
      permissions ?? req.body,
      req.user._id,
      req.user?.role
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật quyền thành viên thành công',
      data: updatedMember,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi cập nhật quyền thành viên',
    });
  }
};

export const getGroupMembers = async (req: any, res: Response) => {
  try {
    const members = await getGroupMembersLogic(req.params.id, req.user?._id, req.user?.role);
    return res.status(200).json({
      success: true,
      data: members,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 500)).json({
      success: false,
      message: error.message || 'Lỗi khi lấy danh sách thành viên nhóm',
    });
  }
};

export const createVirtualMember = async (req: any, res: Response) => {
  try {
    const { display_name, avatar_url } = req.body;
    const member = await createVirtualMemberLogic(
      req.params.id,
      {
        display_name,
        avatar_url,
      },
      req.user?._id,
      req.user?.role
    );

    return res.status(201).json({
      success: true,
      message: 'Tạo người chơi ảo thành công',
      data: member,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi tạo người chơi ảo',
    });
  }
};

export const deleteGroupMember = async (req: any, res: Response) => {
  try {
    const result = await deleteGroupMemberLogic(
      req.params.id,
      req.params.memberId,
      req.user._id,
      req.user?.role
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: { status: result.status },
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi xóa thành viên khỏi nhóm',
    });
  }
};

export const linkVirtualMember = async (req: any, res: Response) => {
  try {
    const { target_user_id } = req.body;
    const updatedMember = await linkVirtualMemberLogic(
      req.params.id,
      req.params.memberId,
      target_user_id,
      req.user?._id,
      req.user?.role
    );

    return res.status(200).json({
      success: true,
      message: 'Liên kết tài khoản người chơi thành công',
      data: updatedMember,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi liên kết tài khoản',
    });
  }
};

export const getGroupBoardGames = async (req: any, res: Response) => {
  try {
    const games = await getGroupBoardGamesLogic(req.params.id, req.user?._id, req.user?.role);
    return res.status(200).json({
      success: true,
      count: games.length,
      data: games,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 500)).json({
      success: false,
      message: error.message || 'Lỗi khi lấy danh sách game của nhóm',
    });
  }
};

export const addBoardGameToGroup = async (req: any, res: Response) => {
  try {
    const { board_game_id } = req.body;
    const result = await addBoardGameToGroupLogic(
      req.params.id,
      board_game_id,
      req.user._id,
      req.user?.role
    );

    return res.status(201).json({
      success: true,
      message: 'Đã thêm game vào Tủ game của nhóm',
      data: result,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi thêm game vào nhóm',
    });
  }
};

export const quickCreateGroupBoardGame = async (req: any, res: Response) => {
  try {
    const result = await quickCreateGroupBoardGameLogic(
      req.params.id,
      req.body,
      req.user._id,
      req.user?.role
    );

    return res.status(201).json({
      success: true,
      message: 'Đã tạo game mới và thêm vào Tủ game của nhóm',
      data: result,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi tạo game nhanh cho nhóm',
    });
  }
};

export const removeBoardGameFromGroup = async (req: any, res: Response) => {
  try {
    const result = await removeBoardGameFromGroupLogic(
      req.params.id,
      req.params.gameId,
      req.user?._id,
      req.user?.role
    );

    return res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error: any) {
    return res.status(getErrorStatus(error, 400)).json({
      success: false,
      message: error.message || 'Lỗi khi xóa game khỏi nhóm',
    });
  }
};
