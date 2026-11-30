import assert from 'assert';
import { describe, it, beforeEach } from 'node:test';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import Group from '../../src/models/Group';
import GroupMember from '../../src/models/GroupMember';
import User from '../../src/models/User';
import { requireGroupContext, requireGroupRole } from '../../src/middlewares/group.middleware';
import { checkPermission } from '../../src/middlewares/permission.middleware';
import { cache } from '../../src/utils/cache';

describe('Group Middleware (requireGroupContext & requireGroupRole)', () => {
  beforeEach(() => {
    cache.flush();
  });

  describe('requireGroupContext', () => {
    it('fallbacks to default group when X-Group-Id header is missing (Homefun App flow)', async () => {
      const defaultGroupId = new mongoose.Types.ObjectId();
      const mockDefaultGroup = {
        _id: defaultGroupId,
        name: 'CLB Homefun',
        slug: 'homefun',
        is_default: true,
      };

      const origFindOne = Group.findOne;
      Group.findOne = ((query: any) => ({
        lean: () => Promise.resolve(query.is_default ? mockDefaultGroup : null),
      })) as any;

      try {
        const req: any = { headers: {} };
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

        const next = () => {
          nextCalled = true;
        };

        await requireGroupContext(req, res, next);

        assert.strictEqual(nextCalled, true);
        assert.ok(req.group);
        assert.strictEqual(req.group.name, 'CLB Homefun');
        assert.strictEqual(req.group.is_default, true);
      } finally {
        Group.findOne = origFindOne;
      }
    });

    it('returns 400 if X-Group-Id is an invalid ObjectId', async () => {
      const req: any = {
        headers: { 'x-group-id': 'invalid-object-id' },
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

      assert.strictEqual(nextCalled, false);
      assert.strictEqual(statusCode, 400);
      assert.strictEqual(responseJson.success, false);
      assert.match(responseJson.message, /không hợp lệ/);
    });

    it('returns 404 if group is not found', async () => {
      const validId = new mongoose.Types.ObjectId().toString();
      const req: any = {
        headers: { 'x-group-id': validId },
      };
      let statusCode = 200;
      let responseJson: any = null;

      const origFindById = Group.findById;
      Group.findById = (() => ({
        lean: () => Promise.resolve(null),
      })) as any;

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

      try {
        await requireGroupContext(req, res, () => {});
        assert.strictEqual(statusCode, 404);
        assert.strictEqual(responseJson.success, false);
        assert.match(responseJson.message, /không tồn tại/);
      } finally {
        Group.findById = origFindById;
      }
    });

    it('injects group and groupRole when group and membership are valid', async () => {
      const groupId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();
      const mockGroup = {
        _id: groupId,
        name: 'Chiến Binh Catan',
        is_public: false,
      };
      const mockMember = {
        _id: new mongoose.Types.ObjectId(),
        group_id: groupId,
        user_id: userId,
        role: 'ADMIN',
      };

      const req: any = {
        headers: { 'x-group-id': groupId.toString() },
        user: { _id: userId, role: 'USER' },
      };

      const origGroupFindById = Group.findById;
      const origMemberFindOne = GroupMember.findOne;

      Group.findById = (() => ({
        lean: () => Promise.resolve(mockGroup),
      })) as any;

      GroupMember.findOne = (() => ({
        lean: () => Promise.resolve(mockMember),
      })) as any;

      let nextCalled = false;
      const res: any = {
        status: () => ({ json: () => {} }),
      };

      try {
        await requireGroupContext(req, res, () => {
          nextCalled = true;
        });

        assert.strictEqual(nextCalled, true);
        assert.strictEqual(req.groupRole, 'ADMIN');
        assert.strictEqual(req.groupMember._id.toString(), mockMember._id.toString());
      } finally {
        Group.findById = origGroupFindById;
        GroupMember.findOne = origMemberFindOne;
      }
    });

    it('returns 403 when an authenticated non-admin user has no X-Group-Id and is not a member of default group', async () => {
      const defaultGroupId = new mongoose.Types.ObjectId();
      const newUserId = new mongoose.Types.ObjectId();
      const mockDefaultGroup = {
        _id: defaultGroupId,
        name: 'CLB Homefun',
        slug: 'homefun',
        is_default: true,
        is_public: true,
      };

      const origGroupFindOne = Group.findOne;
      const origMemberFindOne = GroupMember.findOne;
      Group.findOne = ((query: any) => ({
        lean: () => Promise.resolve(query.is_default ? mockDefaultGroup : null),
      })) as any;
      GroupMember.findOne = (() => ({
        lean: () => Promise.resolve(null),
      })) as any;

      let statusCode = 200;
      let responseJson: any = null;
      let nextCalled = false;

      const req: any = {
        headers: {},
        user: { _id: newUserId, role: 'USER' },
      };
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

      try {
        await requireGroupContext(req, res, () => {
          nextCalled = true;
        });

        assert.strictEqual(nextCalled, false);
        assert.strictEqual(statusCode, 403);
        assert.strictEqual(responseJson.success, false);
      } finally {
        Group.findOne = origGroupFindOne;
        GroupMember.findOne = origMemberFindOne;
      }
    });

    it('returns 403 when user is not a member of a private group', async () => {
      const groupId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();
      const mockGroup = {
        _id: groupId,
        name: 'Private Club',
        is_public: false,
      };

      const req: any = {
        headers: { 'x-group-id': groupId.toString() },
        user: { _id: userId, role: 'USER' },
      };

      const origGroupFindById = Group.findById;
      const origMemberFindOne = GroupMember.findOne;

      Group.findById = (() => ({
        lean: () => Promise.resolve(mockGroup),
      })) as any;

      GroupMember.findOne = (() => ({
        lean: () => Promise.resolve(null), // Not a member
      })) as any;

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

      try {
        await requireGroupContext(req, res, () => {
          nextCalled = true;
        });

        assert.strictEqual(nextCalled, false);
        assert.strictEqual(statusCode, 403);
        assert.match(responseJson.message, /không phải là thành viên/);
      } finally {
        Group.findById = origGroupFindById;
        GroupMember.findOne = origMemberFindOne;
      }
    });

    it('returns 403 when member of Group A tampers X-Group-Id to access public Group B', async () => {
      const groupBId = new mongoose.Types.ObjectId();
      const userAId = new mongoose.Types.ObjectId();
      const mockPublicGroupB = {
        _id: groupBId,
        name: 'Public Group B',
        is_public: true,
      };

      const token = jwt.sign({ id: userAId.toString() }, process.env.JWT_SECRET || 'fallback-secret');
      const req: any = {
        headers: {
          authorization: `Bearer ${token}`,
          'x-group-id': groupBId.toString(),
        },
      };

      const origUserFindById = User.findById;
      const origGroupFindById = Group.findById;
      const origMemberFindOne = GroupMember.findOne;

      User.findById = (() => ({
        select: () => ({
          lean: () => Promise.resolve({ _id: userAId, name: 'Member A', role: 'USER' }),
        }),
      })) as any;
      Group.findById = (() => ({
        lean: () => Promise.resolve(mockPublicGroupB),
      })) as any;
      GroupMember.findOne = (() => ({
        lean: () => Promise.resolve(null),
      })) as any;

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

      try {
        await requireGroupContext(req, res, () => {
          nextCalled = true;
        });

        assert.strictEqual(nextCalled, false);
        assert.strictEqual(statusCode, 403);
        assert.strictEqual(responseJson.success, false);
        assert.match(responseJson.message, /không phải là thành viên/);
      } finally {
        User.findById = origUserFindById;
        Group.findById = origGroupFindById;
        GroupMember.findOne = origMemberFindOne;
      }
    });
  });

  describe('requireGroupRole', () => {
    it('allows access when user has the required group role', () => {
      const middleware = requireGroupRole('OWNER', 'ADMIN');
      const req: any = { groupRole: 'OWNER' };
      let nextCalled = false;
      const res: any = {};

      middleware(req, res, () => {
        nextCalled = true;
      });

      assert.strictEqual(nextCalled, true);
    });

    it('blocks access with 403 when user role is insufficient', () => {
      const middleware = requireGroupRole('OWNER');
      const req: any = { groupRole: 'MEMBER' };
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

      middleware(req, res, () => {
        nextCalled = true;
      });

      assert.strictEqual(nextCalled, false);
      assert.strictEqual(statusCode, 403);
      assert.match(responseJson.message, /yêu cầu quyền/);
    });

    it('bypasses check for System Admin', () => {
      const middleware = requireGroupRole('OWNER');
      const req: any = { groupRole: 'MEMBER', user: { role: 'ADMIN' } };
      let nextCalled = false;
      const res: any = {};

      middleware(req, res, () => {
        nextCalled = true;
      });

      assert.strictEqual(nextCalled, true);
    });
  });

  describe('PENDING / REMOVED isolation & Group-level checkPermission', () => {
    it('blocks PENDING and REMOVED members from accessing group context with 403', async () => {
      const groupId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();
      const origGroupFindById = Group.findById;
      const origMemberFindOne = GroupMember.findOne;

      try {
        Group.findById = (() => ({
          lean: () => Promise.resolve({ _id: groupId, name: 'CLB Test', is_public: false }),
        })) as any;

        // 1. PENDING member
        GroupMember.findOne = (() => ({
          lean: () =>
            Promise.resolve({
              _id: new mongoose.Types.ObjectId(),
              group_id: groupId,
              user_id: userId,
              role: 'MEMBER',
              status: 'PENDING',
            }),
        })) as any;

        let statusCode = 200;
        let responseJson: any = null;
        const reqPending: any = {
          headers: { 'x-group-id': groupId.toString() },
          user: { _id: userId, role: 'USER' },
        };
        const res: any = {
          status: (code: number) => {
            statusCode = code;
            return { json: (data: any) => { responseJson = data; } };
          },
        };

        await requireGroupContext(reqPending, res, () => {});
        assert.strictEqual(statusCode, 403);
        assert.strictEqual(responseJson.code, 'GROUP_MEMBERSHIP_PENDING');

        // 2. REMOVED member
        cache.flush();
        GroupMember.findOne = (() => ({
          lean: () =>
            Promise.resolve({
              _id: new mongoose.Types.ObjectId(),
              group_id: groupId,
              user_id: userId,
              role: 'MEMBER',
              status: 'REMOVED',
            }),
        })) as any;

        statusCode = 200;
        await requireGroupContext(reqPending, res, () => {});
        assert.strictEqual(statusCode, 403);
        assert.match(responseJson.message, /không phải là thành viên/);
      } finally {
        Group.findById = origGroupFindById;
        GroupMember.findOne = origMemberFindOne;
      }
    });

    it('enforces GroupMember.permissions (default READ only, allows CREATE when granted)', () => {
      const createMatchCheck = checkPermission('MATCH', 'CREATE');
      const readMatchCheck = checkPermission('MATCH', 'READ');

      let statusCode = 200;
      const res: any = {
        status: (code: number) => {
          statusCode = code;
          return { json: () => {} };
        },
      };

      // Default MEMBER with only READ
      const reqReadOnly: any = {
        user: { _id: new mongoose.Types.ObjectId(), role: 'USER' },
        groupRole: 'MEMBER',
        groupMember: { permissions: { MATCH: ['READ'] } },
      };

      let nextCalled = false;
      readMatchCheck(reqReadOnly, res, () => {
        nextCalled = true;
      });
      assert.strictEqual(nextCalled, true);

      nextCalled = false;
      createMatchCheck(reqReadOnly, res, () => {
        nextCalled = true;
      });
      assert.strictEqual(nextCalled, false);
      assert.strictEqual(statusCode, 403);

      // MEMBER granted MATCH: CREATE
      const reqGranted: any = {
        user: { _id: new mongoose.Types.ObjectId(), role: 'USER' },
        groupRole: 'MEMBER',
        groupMember: { permissions: { MATCH: ['READ', 'CREATE'] } },
      };
      createMatchCheck(reqGranted, res, () => {
        nextCalled = true;
      });
      assert.strictEqual(nextCalled, true);
    });
  });
});
