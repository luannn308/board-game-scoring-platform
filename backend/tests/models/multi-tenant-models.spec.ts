import assert from 'assert';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import Group from '../../src/models/Group';
import GroupMember from '../../src/models/GroupMember';
import GroupBoardGame from '../../src/models/GroupBoardGame';
import Match from '../../src/models/Match';
import MatchPlayer from '../../src/models/MatchPlayer';

describe('Multi-Tenant Models Schema Validation', () => {
  describe('Group Model', () => {
    it('creates a valid Group instance with default values', () => {
      const creatorId = new mongoose.Types.ObjectId();
      const group = new Group({
        name: 'CLB Homefun',
        slug: 'homefun',
        invite_code: 'HOMEFUN',
        created_by: creatorId,
        is_default: true,
      });

      assert.strictEqual(group.name, 'CLB Homefun');
      assert.strictEqual(group.slug, 'homefun');
      assert.strictEqual(group.invite_code, 'HOMEFUN');
      assert.strictEqual(group.is_default, true);
      assert.strictEqual(group.is_public, false);
      assert.strictEqual(group.status, 'ACTIVE');
      assert.strictEqual(group.member_count, 1);
      assert.strictEqual(group.match_count, 0);

      const err = group.validateSync();
      assert.strictEqual(err, undefined);
    });

    it('fails validation when required fields are missing', () => {
      const group = new Group({});
      const err = group.validateSync();

      assert.ok(err);
      if (err) {
        assert.ok(err.errors['name']);
        assert.ok(err.errors['slug']);
        assert.ok(err.errors['invite_code']);
        assert.ok(err.errors['created_by']);
      }
    });
  });

  describe('GroupMember Model', () => {
    it('creates a standard real member with default values', () => {
      const groupId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();

      const member = new GroupMember({
        group_id: groupId,
        user_id: userId,
        display_name: 'Luan Nguyen',
        role: 'OWNER',
      });

      assert.strictEqual(member.role, 'OWNER');
      assert.strictEqual(member.is_virtual, false);
      assert.ok(member.joined_at instanceof Date);

      const err = member.validateSync();
      assert.strictEqual(err, undefined);
    });

    it('creates a virtual member with user_id = null', () => {
      const groupId = new mongoose.Types.ObjectId();

      const virtualMember = new GroupMember({
        group_id: groupId,
        user_id: null,
        display_name: 'Bạn chơi vãng lai',
        is_virtual: true,
      });

      assert.strictEqual(virtualMember.user_id, null);
      assert.strictEqual(virtualMember.is_virtual, true);
      assert.strictEqual(virtualMember.role, 'MEMBER');

      const err = virtualMember.validateSync();
      assert.strictEqual(err, undefined);
    });

    it('fails validation if display_name or group_id is missing', () => {
      const member = new GroupMember({});
      const err = member.validateSync();

      assert.ok(err);
      if (err) {
        assert.ok(err.errors['group_id']);
        assert.ok(err.errors['display_name']);
      }
    });
  });

  describe('GroupBoardGame Model', () => {
    it('creates a valid GroupBoardGame record', () => {
      const groupId = new mongoose.Types.ObjectId();
      const boardGameId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();

      const groupGame = new GroupBoardGame({
        group_id: groupId,
        board_game_id: boardGameId,
        added_by: userId,
      });

      assert.strictEqual(groupGame.is_custom, false);
      const err = groupGame.validateSync();
      assert.strictEqual(err, undefined);
    });

    it('creates a custom GroupBoardGame without standard board_game_id', () => {
      const groupId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();

      const customGame = new GroupBoardGame({
        group_id: groupId,
        custom_name: 'Board Game Tự Chế',
        is_custom: true,
        added_by: userId,
      });

      assert.strictEqual(customGame.is_custom, true);
      assert.strictEqual(customGame.custom_name, 'Board Game Tự Chế');
      const err = customGame.validateSync();
      assert.strictEqual(err, undefined);
    });
  });

  describe('Match and MatchPlayer Multi-Tenant Integration', () => {
    it('allows Match with group_id', () => {
      const groupId = new mongoose.Types.ObjectId();
      const boardGameId = new mongoose.Types.ObjectId();

      const match = new Match({
        group_id: groupId,
        board_game_id: boardGameId,
        player_count: 4,
      });

      assert.strictEqual(match.group_id?.toString(), groupId.toString());
      const err = match.validateSync();
      assert.strictEqual(err, undefined);
    });

    it('allows Match without group_id for backward compatibility (pre-migration)', () => {
      const boardGameId = new mongoose.Types.ObjectId();

      const match = new Match({
        board_game_id: boardGameId,
        player_count: 2,
      });

      assert.strictEqual(match.group_id, undefined);
      const err = match.validateSync();
      assert.strictEqual(err, undefined);
    });

    it('allows MatchPlayer with group_id and group_member_id', () => {
      const matchId = new mongoose.Types.ObjectId();
      const userId = new mongoose.Types.ObjectId();
      const groupId = new mongoose.Types.ObjectId();
      const groupMemberId = new mongoose.Types.ObjectId();

      const matchPlayer = new MatchPlayer({
        match_id: matchId,
        user_id: userId,
        group_id: groupId,
        group_member_id: groupMemberId,
        total_score: 10,
        is_winner: true,
      });

      assert.strictEqual(matchPlayer.group_id?.toString(), groupId.toString());
      assert.strictEqual(matchPlayer.group_member_id?.toString(), groupMemberId.toString());
      const err = matchPlayer.validateSync();
      assert.strictEqual(err, undefined);
    });
  });
});
