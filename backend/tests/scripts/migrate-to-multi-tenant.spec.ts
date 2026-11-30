import assert from 'assert';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import User from '../../src/models/User';
import Group from '../../src/models/Group';
import GroupMember from '../../src/models/GroupMember';
import GroupBoardGame from '../../src/models/GroupBoardGame';
import BoardGame from '../../src/models/BoardGame';
import Match from '../../src/models/Match';
import MatchPlayer from '../../src/models/MatchPlayer';
import { migrateToMultiTenantLogic } from '../../src/scripts/migrate-to-multi-tenant';

describe('Multi-Tenant Migration Logic (Zero Data Loss)', () => {
  it('throws an error if no user exists in database', async () => {
    const origFindOne = User.findOne;
    try {
      (User as any).findOne = () => ({
        sort: () => Promise.resolve(null),
        then: (cb: any) => Promise.resolve(cb(null)),
      });

      await assert.rejects(
        () => migrateToMultiTenantLogic({ silent: true }),
        /Không tìm thấy bất kỳ tài khoản người dùng nào/
      );
    } finally {
      User.findOne = origFindOne;
    }
  });

  it('successfully migrates users, games and matches to default CLB Homefun group', async () => {
    const adminId = new mongoose.Types.ObjectId();
    const normalUserId = new mongoose.Types.ObjectId();
    const fakeGroupId = new mongoose.Types.ObjectId();
    const gameId = new mongoose.Types.ObjectId();

    const mockAdmin = {
      _id: adminId,
      name: 'Admin User',
      role: 'ADMIN',
      avatar_url: 'https://example.com/admin.jpg',
    };

    const mockUser = {
      _id: normalUserId,
      name: 'Player One',
      role: 'USER',
      avatar_url: 'https://example.com/p1.jpg',
    };

    const mockGame = {
      _id: gameId,
      name: 'Catan',
    };

    // Stubs
    const origUserFindOne = User.findOne;
    const origUserFind = User.find;
    const origGroupFindOne = Group.findOne;
    const origGroupCreate = Group.create;
    const origGroupUpdateOne = Group.updateOne;
    const origMemberFindOne = GroupMember.findOne;
    const origMemberCreate = GroupMember.create;
    const origMemberCount = GroupMember.countDocuments;
    const origGameFind = BoardGame.find;
    const origGroupGameFindOne = GroupBoardGame.findOne;
    const origGroupGameCreate = GroupBoardGame.create;
    const origGroupGameCount = GroupBoardGame.countDocuments;
    const origMatchUpdateMany = Match.updateMany;
    const origMatchCount = Match.countDocuments;
    const origPlayerUpdateMany = MatchPlayer.updateMany;

    const createdMembers: any[] = [];
    const createdGames: any[] = [];
    let matchUpdateFilter: any = null;
    let playerUpdateFilter: any = null;

    try {
      (User as any).findOne = () => Promise.resolve(mockAdmin);
      (User as any).find = () => Promise.resolve([mockAdmin, mockUser]);

      (Group as any).findOne = () => Promise.resolve(null);
      (Group as any).create = (data: any) =>
        Promise.resolve({
          _id: fakeGroupId,
          ...data,
        });
      (Group as any).updateOne = () => Promise.resolve({ acknowledged: true });

      (GroupMember as any).findOne = () => Promise.resolve(null);
      (GroupMember as any).create = (data: any) => {
        createdMembers.push(data);
        return Promise.resolve(data);
      };
      (GroupMember as any).countDocuments = () => Promise.resolve(2);

      (BoardGame as any).find = () => Promise.resolve([mockGame]);
      (GroupBoardGame as any).findOne = () => Promise.resolve(null);
      (GroupBoardGame as any).create = (data: any) => {
        createdGames.push(data);
        return Promise.resolve(data);
      };
      (GroupBoardGame as any).countDocuments = () => Promise.resolve(1);

      (Match as any).updateMany = (filter: any) => {
        matchUpdateFilter = filter;
        return Promise.resolve({ modifiedCount: 105 });
      };
      (Match as any).countDocuments = (filter: any) => {
        if (filter?.$or) return Promise.resolve(0); // 0 orphan matches
        return Promise.resolve(105);
      };

      (MatchPlayer as any).updateMany = (filter: any) => {
        playerUpdateFilter = filter;
        return Promise.resolve({ modifiedCount: 420 });
      };

      const result = await migrateToMultiTenantLogic({ silent: true });

      // Verifications
      assert.strictEqual(result.groupName, 'CLB Homefun');
      assert.strictEqual(result.isDefault, true);
      assert.strictEqual(result.ownerId, adminId.toString());
      assert.strictEqual(result.newMembersAdded, 2);
      assert.strictEqual(result.newGamesAdded, 1);
      assert.strictEqual(result.matchesMigrated, 105);
      assert.strictEqual(result.totalMatchesInGroup, 105);
      assert.strictEqual(result.orphanMatchesCount, 0);

      // Verify Admin gets OWNER role and normal user gets MEMBER role
      const ownerMember = createdMembers.find((m) => m.user_id.equals(adminId));
      const regularMember = createdMembers.find((m) => m.user_id.equals(normalUserId));
      assert.strictEqual(ownerMember.role, 'OWNER');
      assert.strictEqual(regularMember.role, 'MEMBER');

      // Verify filter excludes already-tagged matches
      assert.ok(matchUpdateFilter?.$or);
      assert.ok(playerUpdateFilter?.$or);
    } finally {
      User.findOne = origUserFindOne;
      User.find = origUserFind;
      Group.findOne = origGroupFindOne;
      Group.create = origGroupCreate;
      Group.updateOne = origGroupUpdateOne;
      GroupMember.findOne = origMemberFindOne;
      GroupMember.create = origMemberCreate;
      GroupMember.countDocuments = origMemberCount;
      BoardGame.find = origGameFind;
      GroupBoardGame.findOne = origGroupGameFindOne;
      GroupBoardGame.create = origGroupGameCreate;
      GroupBoardGame.countDocuments = origGroupGameCount;
      Match.updateMany = origMatchUpdateMany;
      Match.countDocuments = origMatchCount;
      MatchPlayer.updateMany = origPlayerUpdateMany;
    }
  });
});
