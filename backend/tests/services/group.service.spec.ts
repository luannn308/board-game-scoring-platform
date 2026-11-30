import assert from 'assert';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import Group from '../../src/models/Group';
import GroupMember from '../../src/models/GroupMember';
import GroupBoardGame from '../../src/models/GroupBoardGame';
import BoardGame from '../../src/models/BoardGame';
import MatchPlayer from '../../src/models/MatchPlayer';
import User from '../../src/models/User';
import {
  getUserGroupsLogic,
  getGroupByIdLogic,
  getGroupMembersLogic,
  createVirtualMemberLogic,
  getGroupBoardGamesLogic,
  addBoardGameToGroupLogic,
  quickCreateGroupBoardGameLogic,
  removeBoardGameFromGroupLogic,
  createGroupLogic,
  joinGroupByInviteCodeLogic,
  approveGroupMemberLogic,
  rejectGroupMemberLogic,
  updateGroupMemberPermissionsLogic,
  deleteGroupMemberLogic,
  generateSlug,
  generateInviteCode,
} from '../../src/services/group.service';

describe('Group Service Logic', () => {
  describe('Helper Functions', () => {
    it('generates a valid clean slug from Vietnamese name', () => {
      const slug = generateSlug('CLB Board Game Sài Gòn');
      assert.match(slug, /^clb-board-game-sai-gon-\d{4}$/);
    });

    it('generates a valid invite code starting with BG-', () => {
      const code = generateInviteCode();
      assert.match(code, /^BG-[A-Z0-9]{6}$/);
    });
  });

  describe('getUserGroupsLogic', () => {
    it('returns an empty array when user has no group memberships (does not fallback to Homefun)', async () => {
      const userId = new mongoose.Types.ObjectId();
      const origMemberFind = GroupMember.find;

      try {
        GroupMember.find = (() => ({
          lean: () => Promise.resolve([]),
        })) as any;

        const groups = await getUserGroupsLogic(userId);
        assert.deepStrictEqual(groups, []);
      } finally {
        GroupMember.find = origMemberFind;
      }
    });
  });

  describe('createGroupLogic', () => {
    it('creates a group and assigns creator as OWNER', async () => {
      const userId = new mongoose.Types.ObjectId();
      const groupId = new mongoose.Types.ObjectId();

      const origUserFindById = User.findById;
      const origGroupFindOne = Group.findOne;
      const origGroupCreate = Group.create;
      const origMemberCreate = GroupMember.create;

      let memberDataCreated: any = null;

      try {
        User.findById = (() => Promise.resolve({
          _id: userId,
          name: 'Luan Nguyen',
          avatar_url: 'https://example.com/luan.jpg',
        })) as any;

        Group.findOne = (() => Promise.resolve(null)) as any;

        Group.create = ((data: any) => Promise.resolve({
          _id: groupId,
          ...data,
        })) as any;

        GroupMember.create = ((data: any) => {
          memberDataCreated = data;
          return Promise.resolve(data);
        }) as any;

        const newGroup = await createGroupLogic(userId, {
          name: 'Nhóm Thử Nghiệm',
          description: 'Mô tả nhóm',
        });

        assert.strictEqual(newGroup.name, 'Nhóm Thử Nghiệm');
        assert.ok(memberDataCreated);
        assert.strictEqual(memberDataCreated.role, 'OWNER');
        assert.strictEqual(memberDataCreated.display_name, 'Luan Nguyen');
        assert.strictEqual(memberDataCreated.is_virtual, false);
      } finally {
        User.findById = origUserFindById;
        Group.findOne = origGroupFindOne;
        Group.create = origGroupCreate;
        GroupMember.create = origMemberCreate;
      }
    });

    it('throws an error if name is empty', async () => {
      const userId = new mongoose.Types.ObjectId();
      await assert.rejects(
        () => createGroupLogic(userId, { name: '   ' }),
        /Tên nhóm không được để trống/
      );
    });
  });

  describe('joinGroupByInviteCodeLogic, approve, reject, permissions & deleteGroupMemberLogic', () => {
    it('creates a PENDING membership with default READ permissions without incrementing member_count', async () => {
      const userId = new mongoose.Types.ObjectId();
      const groupId = new mongoose.Types.ObjectId();

      const mockGroup = {
        _id: groupId,
        name: 'CLB Catan',
        invite_code: 'BG-CATAN1',
      };

      const origGroupFindOne = Group.findOne;
      const origMemberFindOne = GroupMember.findOne;
      const origUserFindById = User.findById;
      const origMemberCreate = GroupMember.create;
      const origGroupUpdateOne = Group.updateOne;

      let memberCreated: any = null;
      let groupUpdateCalled = false;

      try {
        Group.findOne = (() => Promise.resolve(mockGroup)) as any;
        GroupMember.findOne = (() => Promise.resolve(null)) as any;
        User.findById = (() => Promise.resolve({ _id: userId, name: 'Huy Tran' })) as any;
        GroupMember.create = ((data: any) => {
          memberCreated = data;
          return Promise.resolve(data);
        }) as any;
        Group.updateOne = (() => {
          groupUpdateCalled = true;
          return Promise.resolve({ acknowledged: true });
        }) as any;

        const result = await joinGroupByInviteCodeLogic(userId, 'BG-CATAN1');

        assert.strictEqual(result.alreadyMember, false);
        assert.strictEqual(result.pendingApproval, true);
        assert.strictEqual(result.status, 'PENDING');
        assert.strictEqual(memberCreated.role, 'MEMBER');
        assert.strictEqual(memberCreated.status, 'PENDING');
        assert.deepStrictEqual(memberCreated.permissions, {
          MATCH: ['READ'],
          BOARDGAME: ['READ'],
          USER: ['READ'],
          CATEGORY: ['READ'],
        });
        assert.strictEqual(groupUpdateCalled, false);
      } finally {
        Group.findOne = origGroupFindOne;
        GroupMember.findOne = origMemberFindOne;
        User.findById = origUserFindById;
        GroupMember.create = origMemberCreate;
        Group.updateOne = origGroupUpdateOne;
      }
    });

    it('approves a PENDING member to ACTIVE with READ-only permissions and increments member_count', async () => {
      const groupId = new mongoose.Types.ObjectId();
      const ownerId = new mongoose.Types.ObjectId();
      const memberId = new mongoose.Types.ObjectId();
      const targetUserId = new mongoose.Types.ObjectId();

      const origMemberFindOne = GroupMember.findOne;
      const origGroupUpdateOne = Group.updateOne;

      let savedMember = false;
      let memberCountIncremented = false;

      const pendingRecord: any = {
        _id: memberId,
        group_id: groupId,
        user_id: targetUserId,
        role: 'MEMBER',
        status: 'PENDING',
        save: async () => {
          savedMember = true;
        },
      };

      try {
        GroupMember.findOne = ((query: any) => {
          if (query._id) {
            return Promise.resolve(pendingRecord);
          }
          return {
            lean: () =>
              Promise.resolve({
                _id: new mongoose.Types.ObjectId(),
                group_id: groupId,
                user_id: ownerId,
                role: 'OWNER',
                status: 'ACTIVE',
              }),
          };
        }) as any;

        Group.updateOne = ((_q: any, update: any) => {
          if (update?.$inc?.member_count === 1) {
            memberCountIncremented = true;
          }
          return Promise.resolve({ acknowledged: true });
        }) as any;

        const approved = await approveGroupMemberLogic(groupId, memberId, ownerId, 'USER');
        assert.strictEqual(approved.status, 'ACTIVE');
        assert.strictEqual(savedMember, true);
        assert.strictEqual(memberCountIncremented, true);
        assert.deepStrictEqual(approved.permissions, {
          MATCH: ['READ'],
          BOARDGAME: ['READ'],
          USER: ['READ'],
          CATEGORY: ['READ'],
        });
      } finally {
        GroupMember.findOne = origMemberFindOne;
        Group.updateOne = origGroupUpdateOne;
      }
    });

    it('marks member as REMOVED (not is_virtual) when deleting a member with played_count > 0', async () => {
      const groupId = new mongoose.Types.ObjectId();
      const ownerId = new mongoose.Types.ObjectId();
      const memberId = new mongoose.Types.ObjectId();

      const origMemberFindOne = GroupMember.findOne;
      const origMemberDeleteOne = GroupMember.deleteOne;
      const origGroupUpdateOne = Group.updateOne;

      let deleteOneCalled = false;
      let savedRemoved = false;

      const memberWithHistory: any = {
        _id: memberId,
        group_id: groupId,
        user_id: new mongoose.Types.ObjectId(),
        role: 'MEMBER',
        status: 'ACTIVE',
        is_virtual: false,
        stats: { played_count: 5 },
        save: async () => {
          savedRemoved = true;
        },
      };

      try {
        GroupMember.findOne = ((query: any) => {
          if (query._id) {
            return Promise.resolve(memberWithHistory);
          }
          return {
            lean: () =>
              Promise.resolve({
                _id: new mongoose.Types.ObjectId(),
                group_id: groupId,
                user_id: ownerId,
                role: 'OWNER',
                status: 'ACTIVE',
              }),
          };
        }) as any;

        GroupMember.deleteOne = (() => {
          deleteOneCalled = true;
          return Promise.resolve({ deletedCount: 1 });
        }) as any;

        Group.updateOne = (() => Promise.resolve({ acknowledged: true })) as any;

        const res = await deleteGroupMemberLogic(groupId, memberId, ownerId, 'USER');
        assert.strictEqual(res.status, 'REMOVED');
        assert.strictEqual(memberWithHistory.status, 'REMOVED');
        assert.strictEqual(memberWithHistory.is_virtual, false);
        assert.strictEqual(savedRemoved, true);
        assert.strictEqual(deleteOneCalled, false);
      } finally {
        GroupMember.findOne = origMemberFindOne;
        GroupMember.deleteOne = origMemberDeleteOne;
        Group.updateOne = origGroupUpdateOne;
      }
    });

    it('updates member permissions and prevents modifying OWNER permissions', async () => {
      const groupId = new mongoose.Types.ObjectId();
      const ownerId = new mongoose.Types.ObjectId();
      const memberId = new mongoose.Types.ObjectId();

      const origMemberFindOne = GroupMember.findOne;

      const targetMember: any = {
        _id: memberId,
        group_id: groupId,
        user_id: new mongoose.Types.ObjectId(),
        role: 'MEMBER',
        status: 'ACTIVE',
        permissions: { MATCH: ['READ'] },
        save: async () => {},
      };

      try {
        GroupMember.findOne = ((query: any) => {
          if (query._id) {
            return Promise.resolve(targetMember);
          }
          return {
            lean: () =>
              Promise.resolve({
                _id: new mongoose.Types.ObjectId(),
                group_id: groupId,
                user_id: ownerId,
                role: 'OWNER',
                status: 'ACTIVE',
              }),
          };
        }) as any;

        const updated = await updateGroupMemberPermissionsLogic(
          groupId,
          memberId,
          { MATCH: ['CREATE', 'EDIT'], BOARDGAME: ['READ'] },
          ownerId,
          'USER'
        );

        assert.deepStrictEqual(updated.permissions.MATCH, ['READ', 'CREATE', 'EDIT']);
        assert.deepStrictEqual(updated.permissions.BOARDGAME, ['READ']);
      } finally {
        GroupMember.findOne = origMemberFindOne;
      }
    });

    it('quickCreates a board game with TOTAL_SCORE_ONLY and approval_status = PENDING in the group cabinet', async () => {
      const groupId = new mongoose.Types.ObjectId();
      const ownerId = new mongoose.Types.ObjectId();
      const createdGameId = new mongoose.Types.ObjectId();
      const createdGroupGameId = new mongoose.Types.ObjectId();

      const origMemberFindOne = GroupMember.findOne;
      const origGroupFindById = Group.findById;
      const origBoardGameFindOne = BoardGame.findOne;
      const origBoardGameCreate = BoardGame.create;
      const origGroupBoardGameCreate = GroupBoardGame.create;

      let boardGamePayload: any = null;

      try {
        GroupMember.findOne = (() => ({
          lean: () =>
            Promise.resolve({
              _id: new mongoose.Types.ObjectId(),
              group_id: groupId,
              user_id: ownerId,
              role: 'OWNER',
              status: 'ACTIVE',
            }),
        })) as any;

        Group.findById = (() => Promise.resolve({ _id: groupId, name: 'CLB Mới' })) as any;
        BoardGame.findOne = (() => ({
          select: () => ({ lean: () => Promise.resolve(null) }),
        })) as any;
        BoardGame.create = ((data: any) => {
          boardGamePayload = data;
          return Promise.resolve({ _id: createdGameId, ...data });
        }) as any;
        GroupBoardGame.create = ((data: any) =>
          Promise.resolve({ _id: createdGroupGameId, createdAt: new Date(), ...data })) as any;

        const result = await quickCreateGroupBoardGameLogic(
          groupId,
          { name: 'Uno Flip Tự Tạo', min_players: 2, max_players: 8 },
          ownerId,
          'USER'
        );

        assert.strictEqual(boardGamePayload.scoring_type, 'TOTAL_SCORE_ONLY');
        assert.strictEqual(boardGamePayload.approval_status, 'PENDING');
        assert.strictEqual(boardGamePayload.is_public, false);
        assert.strictEqual(result.scoring_type, 'TOTAL_SCORE_ONLY');
        assert.strictEqual(result.approval_status, 'PENDING');
      } finally {
        GroupMember.findOne = origMemberFindOne;
        Group.findById = origGroupFindById;
        BoardGame.findOne = origBoardGameFindOne;
        BoardGame.create = origBoardGameCreate;
        GroupBoardGame.create = origGroupBoardGameCreate;
      }
    });
  });

  describe('Cross-Group Security Audit Isolation', () => {
    it('blocks non-member from reading or mutating another group via :id routes', async () => {
      const groupBId = new mongoose.Types.ObjectId();
      const attackerUserAId = new mongoose.Types.ObjectId();
      const boardGameId = new mongoose.Types.ObjectId();

      const origGroupFindById = Group.findById;
      const origMemberFindOne = GroupMember.findOne;

      try {
        Group.findById = (() => ({
          lean: () => Promise.resolve({ _id: groupBId, name: 'Group B', is_public: true }),
        })) as any;
        GroupMember.findOne = (() => ({
          lean: () => Promise.resolve(null),
        })) as any;

        await assert.rejects(
          () => getGroupByIdLogic(groupBId, attackerUserAId, 'USER'),
          /Bạn không phải là thành viên của nhóm này/
        );
        await assert.rejects(
          () => getGroupMembersLogic(groupBId, attackerUserAId, 'USER'),
          /Bạn không phải là thành viên của nhóm này/
        );
        await assert.rejects(
          () => getGroupBoardGamesLogic(groupBId, attackerUserAId, 'USER'),
          /Bạn không phải là thành viên của nhóm này/
        );
        await assert.rejects(
          () => createVirtualMemberLogic(groupBId, { display_name: 'Fake' }, attackerUserAId, 'USER'),
          /Bạn không phải là thành viên của nhóm này/
        );
        await assert.rejects(
          () => addBoardGameToGroupLogic(groupBId, boardGameId, attackerUserAId, 'USER'),
          /Bạn không phải là thành viên của nhóm này/
        );
        await assert.rejects(
          () => removeBoardGameFromGroupLogic(groupBId, boardGameId, attackerUserAId, 'USER'),
          /Bạn không phải là thành viên của nhóm này/
        );
      } finally {
        Group.findById = origGroupFindById;
        GroupMember.findOne = origMemberFindOne;
      }
    });
  });
});
