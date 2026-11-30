import assert from 'assert';
import { describe, it, beforeEach } from 'node:test';
import mongoose from 'mongoose';
import BoardGame from '../../src/models/BoardGame';
import Group from '../../src/models/Group';
import GroupMember from '../../src/models/GroupMember';
import GroupBoardGame from '../../src/models/GroupBoardGame';
import AuditLog from '../../src/models/AuditLog';
import {
  approveBoardGameLogic,
  rejectBoardGameLogic,
  createBoardGameLogic,
} from '../../src/services/boardGame.service';
import {
  getAllGroupsForAdminLogic,
  updateGroupStatusLogic,
} from '../../src/services/group.service';
import { requireGroupContext } from '../../src/middlewares/group.middleware';
import { cache } from '../../src/utils/cache';

describe('Admin Multi-Group Phase 1 Logic', () => {
  beforeEach(() => {
    cache.flush();
    AuditLog.create = (() => Promise.resolve({})) as any;
    AuditLog.prototype.save = (() => Promise.resolve({})) as any;
  });

  describe('BoardGame Approval Workflow', () => {
    it('approves a pending game, marks it public and approved, and assigns to Homefun', async () => {
      const gameId = new mongoose.Types.ObjectId();
      const homefunGroupId = new mongoose.Types.ObjectId();

      const mockGame: any = {
        _id: gameId,
        name: 'Mèo Nổ',
        slug: 'meo-no',
        approval_status: 'PENDING',
        is_public: false,
        rejection_reason: 'Old reason',
        toObject: function () {
          return { ...this };
        },
        save: async function () {
          return this;
        },
      };

      const origFindById = BoardGame.findById;
      const origGroupFindOne = Group.findOne;
      const origGroupBgFindOneAndUpdate = GroupBoardGame.findOneAndUpdate;

      let groupBoardGameUpserted: any = null;

      BoardGame.findById = ((id: any) => Promise.resolve(mockGame)) as any;
      Group.findOne = (() => ({
        lean: () => Promise.resolve({ _id: homefunGroupId, slug: 'homefun', is_default: true }),
      })) as any;
      GroupBoardGame.findOneAndUpdate = ((query: any, update: any, options: any) => {
        groupBoardGameUpserted = { query, update, options };
        return Promise.resolve(update);
      }) as any;

      try {
        const updated = await approveBoardGameLogic(
          gameId.toString(),
          { name: 'Mèo Nổ Bản Chuẩn' },
          { actor: { _id: new mongoose.Types.ObjectId(), name: 'Admin' } }
        );

        assert.strictEqual(updated.approval_status, 'APPROVED');
        assert.strictEqual(updated.is_public, true);
        assert.strictEqual((updated as any).rejection_reason, undefined);
        assert.strictEqual(updated.name, 'Mèo Nổ Bản Chuẩn');
        assert.ok(groupBoardGameUpserted);
        assert.strictEqual(groupBoardGameUpserted.query.group_id.toString(), homefunGroupId.toString());
      } finally {
        BoardGame.findById = origFindById;
        Group.findOne = origGroupFindOne;
        GroupBoardGame.findOneAndUpdate = origGroupBgFindOneAndUpdate;
      }
    });

    it('rejects a game with reason and keeps is_public false', async () => {
      const gameId = new mongoose.Types.ObjectId();
      const mockGame: any = {
        _id: gameId,
        name: 'Game Vi Phạm',
        approval_status: 'PENDING',
        is_public: false,
        toObject: function () {
          return { ...this };
        },
        save: async function () {
          return this;
        },
      };

      const origFindById = BoardGame.findById;
      BoardGame.findById = ((id: any) => Promise.resolve(mockGame)) as any;

      try {
        // Rejection without reason must fail
        await assert.rejects(
          async () => {
            await rejectBoardGameLogic(gameId.toString(), '');
          },
          /Lý do từ chối không được để trống/
        );

        const rejected = await rejectBoardGameLogic(
          gameId.toString(),
          'Thiếu thông tin cột điểm và ảnh mờ',
          { actor: { _id: new mongoose.Types.ObjectId(), name: 'Admin' } }
        );

        assert.strictEqual(rejected.approval_status, 'REJECTED');
        assert.strictEqual(rejected.is_public, false);
        assert.strictEqual(rejected.rejection_reason, 'Thiếu thông tin cột điểm và ảnh mờ');
      } finally {
        BoardGame.findById = origFindById;
      }
    });

    it('automatically assigns to Homefun when game is created at Admin with APPROVED status', async () => {
      const homefunGroupId = new mongoose.Types.ObjectId();
      const origGroupFindOne = Group.findOne;
      const origGroupBgFindOneAndUpdate = GroupBoardGame.findOneAndUpdate;
      const origSave = BoardGame.prototype.save;
      const origFindOne = BoardGame.findOne;

      let groupBoardGameUpserted: any = null;

      BoardGame.prototype.save = async function () {
        (this as any)._id = new mongoose.Types.ObjectId();
        return this;
      };
      BoardGame.findOne = (() => ({
        select: () => ({
          lean: () => Promise.resolve(null),
        }),
      })) as any;

      Group.findOne = (() => ({
        lean: () => Promise.resolve({ _id: homefunGroupId, slug: 'homefun', is_default: true }),
      })) as any;
      GroupBoardGame.findOneAndUpdate = ((query: any, update: any, options: any) => {
        groupBoardGameUpserted = { query, update, options };
        return Promise.resolve(update);
      }) as any;

      try {
        const game = await createBoardGameLogic(
          {
            name: 'Ma Sói Deluxe',
            scoring_type: 'WINNER_ONLY',
            min_players: 5,
            max_players: 18,
            approval_status: 'APPROVED',
          },
          { actor: { _id: new mongoose.Types.ObjectId(), name: 'Admin' } }
        );

        assert.strictEqual(game.approval_status, 'APPROVED');
        assert.strictEqual(game.is_public, true);
        assert.ok(groupBoardGameUpserted);
        assert.strictEqual(groupBoardGameUpserted.query.group_id.toString(), homefunGroupId.toString());
      } finally {
        Group.findOne = origGroupFindOne;
        GroupBoardGame.findOneAndUpdate = origGroupBgFindOneAndUpdate;
        BoardGame.prototype.save = origSave;
        BoardGame.findOne = origFindOne;
      }
    });
  });

  describe('Super-Admin Groups Management', () => {
    it('retrieves paginated list of groups for Super-Admin', async () => {
      const origFind = Group.find;
      const origCount = Group.countDocuments;

      const mockGroups = [
        {
          _id: new mongoose.Types.ObjectId(),
          name: 'CLB Homefun',
          slug: 'homefun',
          status: 'ACTIVE',
          member_count: 10,
          match_count: 50,
        },
        {
          _id: new mongoose.Types.ObjectId(),
          name: 'Hà Nội Board Game Hub',
          slug: 'hanoi-hub',
          status: 'SUSPENDED',
          member_count: 4,
          match_count: 2,
        },
      ];

      Group.find = (() => ({
        populate: () => ({
          sort: () => ({
            skip: () => ({
              limit: () => ({
                lean: () => Promise.resolve(mockGroups),
              }),
            }),
          }),
        }),
      })) as any;
      Group.countDocuments = (() => Promise.resolve(2)) as any;

      try {
        const res = await getAllGroupsForAdminLogic({ search: 'hub', status: 'SUSPENDED' });
        assert.strictEqual(res.totalResults, 2);
        assert.strictEqual(res.results.length, 2);
        assert.strictEqual(res.page, 1);
      } finally {
        Group.find = origFind;
        Group.countDocuments = origCount;
      }
    });

    it('updates group status between ACTIVE and SUSPENDED, and blocks suspending default group', async () => {
      const defaultGroupId = new mongoose.Types.ObjectId();
      const regularGroupId = new mongoose.Types.ObjectId();

      const defaultGroup: any = {
        _id: defaultGroupId,
        name: 'CLB Homefun',
        slug: 'homefun',
        is_default: true,
        status: 'ACTIVE',
        toObject: function () {
          return { ...this };
        },
        save: async function () {
          return this;
        },
      };

      const regularGroup: any = {
        _id: regularGroupId,
        name: 'Nhóm Thử Nghiệm',
        slug: 'nhom-thu-nghiem',
        is_default: false,
        status: 'ACTIVE',
        toObject: function () {
          return { ...this };
        },
        save: async function () {
          return this;
        },
      };

      const origFindById = Group.findById;
      Group.findById = ((id: any) => {
        if (id.toString() === defaultGroupId.toString()) return Promise.resolve(defaultGroup);
        if (id.toString() === regularGroupId.toString()) return Promise.resolve(regularGroup);
        return Promise.resolve(null);
      }) as any;

      try {
        // Suspending default group must throw
        await assert.rejects(
          async () => {
            await updateGroupStatusLogic(defaultGroupId.toString(), 'SUSPENDED');
          },
          /Không thể tạm dừng hoạt động nhóm mặc định/
        );

        // Suspending regular group must succeed
        const updated = await updateGroupStatusLogic(regularGroupId.toString(), 'SUSPENDED');
        assert.strictEqual(updated.status, 'SUSPENDED');
      } finally {
        Group.findById = origFindById;
      }
    });
  });

  describe('Group Middleware Suspension Gatekeeper', () => {
    it('blocks regular users with 403 GROUP_SUSPENDED when group is suspended', async () => {
      const suspendedGroupId = new mongoose.Types.ObjectId();
      const mockGroup = {
        _id: suspendedGroupId,
        name: 'Nhóm Tạm Dừng',
        status: 'SUSPENDED',
      };

      const origFindById = Group.findById;
      Group.findById = (() => ({
        lean: () => Promise.resolve(mockGroup),
      })) as any;

      try {
        const req: any = {
          headers: { 'x-group-id': suspendedGroupId.toString() },
          user: { _id: new mongoose.Types.ObjectId(), role: 'USER' },
        };

        let statusCode = 200;
        let responseJson: any = null;
        let nextCalled = false;

        const res: any = {
          status: (code: number) => {
            statusCode = code;
            return {
              json: (data: any) => {
                responseJson = data;
              },
            };
          },
        };

        await requireGroupContext(req, res, () => {
          nextCalled = true;
        });

        assert.strictEqual(statusCode, 403);
        assert.strictEqual(responseJson.code, 'GROUP_SUSPENDED');
        assert.strictEqual(nextCalled, false);
      } finally {
        Group.findById = origFindById;
      }
    });

    it('allows System Admin to access group context even when group is suspended', async () => {
      const suspendedGroupId = new mongoose.Types.ObjectId();
      const mockGroup = {
        _id: suspendedGroupId,
        name: 'Nhóm Tạm Dừng',
        status: 'SUSPENDED',
      };

      const origFindById = Group.findById;
      const origMemberFindOne = GroupMember.findOne;
      Group.findById = (() => ({
        lean: () => Promise.resolve(mockGroup),
      })) as any;
      GroupMember.findOne = (() => ({
        lean: () => Promise.resolve(null),
      })) as any;

      try {
        const req: any = {
          headers: { 'x-group-id': suspendedGroupId.toString() },
          user: { _id: new mongoose.Types.ObjectId(), role: 'ADMIN' },
        };

        let nextCalled = false;
        const res: any = {
          status: () => ({ json: () => {} }),
        };

        await requireGroupContext(req, res, () => {
          nextCalled = true;
        });

        assert.strictEqual(nextCalled, true);
        assert.strictEqual(req.group.name, 'Nhóm Tạm Dừng');
        assert.strictEqual(req.groupRole, 'OWNER');
      } finally {
        Group.findById = origFindById;
        GroupMember.findOne = origMemberFindOne;
      }
    });
  });
});
