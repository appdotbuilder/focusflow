
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, studyGroupsTable, groupMembershipsTable } from '../db/schema';
import { type JoinGroupInput } from '../schema';
import { joinStudyGroup } from '../handlers/join_study_group';
import { eq, and } from 'drizzle-orm';

// Helper function to create test user
const createTestUser = async (email: string, username: string) => {
  const result = await db.insert(usersTable)
    .values({
      email,
      username,
      password_hash: 'test_hash',
      total_points: 0,
      total_study_minutes: 0,
      streak_days: 0,
      current_streak: 0
    })
    .returning()
    .execute();
  return result[0];
};

// Helper function to create test study group
const createTestGroup = async (ownerId: number, maxMembers: number = 10) => {
  const result = await db.insert(studyGroupsTable)
    .values({
      name: 'Test Study Group',
      description: 'A group for testing',
      owner_id: ownerId,
      max_members: maxMembers,
      is_public: true,
      invite_code: 'TEST123'
    })
    .returning()
    .execute();
  return result[0];
};

describe('joinStudyGroup', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should join group using group_id', async () => {
    const owner = await createTestUser('owner@test.com', 'owner');
    const user = await createTestUser('user@test.com', 'user');
    const group = await createTestGroup(owner.id);

    const input: JoinGroupInput = {
      user_id: user.id,
      group_id: group.id
    };

    const result = await joinStudyGroup(input);

    expect(result.group_id).toEqual(group.id);
    expect(result.user_id).toEqual(user.id);
    expect(result.role).toEqual('member');
    expect(result.is_active).toEqual(true);
    expect(result.id).toBeDefined();
    expect(result.joined_at).toBeInstanceOf(Date);
  });

  it('should join group using invite_code', async () => {
    const owner = await createTestUser('owner@test.com', 'owner');
    const user = await createTestUser('user@test.com', 'user');
    const group = await createTestGroup(owner.id);

    const input: JoinGroupInput = {
      user_id: user.id,
      invite_code: 'TEST123'
    };

    const result = await joinStudyGroup(input);

    expect(result.group_id).toEqual(group.id);
    expect(result.user_id).toEqual(user.id);
    expect(result.role).toEqual('member');
    expect(result.is_active).toEqual(true);
  });

  it('should save membership to database', async () => {
    const owner = await createTestUser('owner@test.com', 'owner');
    const user = await createTestUser('user@test.com', 'user');
    const group = await createTestGroup(owner.id);

    const input: JoinGroupInput = {
      user_id: user.id,
      group_id: group.id
    };

    const result = await joinStudyGroup(input);

    const memberships = await db.select()
      .from(groupMembershipsTable)
      .where(eq(groupMembershipsTable.id, result.id))
      .execute();

    expect(memberships).toHaveLength(1);
    expect(memberships[0].group_id).toEqual(group.id);
    expect(memberships[0].user_id).toEqual(user.id);
    expect(memberships[0].role).toEqual('member');
    expect(memberships[0].is_active).toEqual(true);
  });

  it('should throw error for invalid invite code', async () => {
    const user = await createTestUser('user@test.com', 'user');

    const input: JoinGroupInput = {
      user_id: user.id,
      invite_code: 'INVALID'
    };

    expect(joinStudyGroup(input)).rejects.toThrow(/invalid invite code/i);
  });

  it('should throw error for non-existent group_id', async () => {
    const user = await createTestUser('user@test.com', 'user');

    const input: JoinGroupInput = {
      user_id: user.id,
      group_id: 999
    };

    expect(joinStudyGroup(input)).rejects.toThrow(/study group not found/i);
  });

  it('should throw error if user is already a member', async () => {
    const owner = await createTestUser('owner@test.com', 'owner');
    const user = await createTestUser('user@test.com', 'user');
    const group = await createTestGroup(owner.id);

    // Create existing membership
    await db.insert(groupMembershipsTable)
      .values({
        group_id: group.id,
        user_id: user.id,
        role: 'member',
        is_active: true
      })
      .execute();

    const input: JoinGroupInput = {
      user_id: user.id,
      group_id: group.id
    };

    expect(joinStudyGroup(input)).rejects.toThrow(/already a member/i);
  });

  it('should throw error when group is at maximum capacity', async () => {
    const owner = await createTestUser('owner@test.com', 'owner');
    const user = await createTestUser('user@test.com', 'user');
    const group = await createTestGroup(owner.id, 2);

    // Fill group to capacity
    const member1 = await createTestUser('member1@test.com', 'member1');
    const member2 = await createTestUser('member2@test.com', 'member2');
    
    await db.insert(groupMembershipsTable)
      .values([
        {
          group_id: group.id,
          user_id: member1.id,
          role: 'member',
          is_active: true
        },
        {
          group_id: group.id,
          user_id: member2.id,
          role: 'member',
          is_active: true
        }
      ])
      .execute();

    const input: JoinGroupInput = {
      user_id: user.id,
      group_id: group.id
    };

    expect(joinStudyGroup(input)).rejects.toThrow(/maximum capacity/i);
  });

  it('should throw error when neither group_id nor invite_code provided', async () => {
    const user = await createTestUser('user@test.com', 'user');

    const input: JoinGroupInput = {
      user_id: user.id
    };

    expect(joinStudyGroup(input)).rejects.toThrow(/group_id or invite_code must be provided/i);
  });

  it('should not count inactive memberships toward capacity', async () => {
    const owner = await createTestUser('owner@test.com', 'owner');
    const user = await createTestUser('user@test.com', 'user');
    const group = await createTestGroup(owner.id, 2);

    // Create inactive membership (should not count toward capacity)
    const inactiveMember = await createTestUser('inactive@test.com', 'inactive');
    await db.insert(groupMembershipsTable)
      .values({
        group_id: group.id,
        user_id: inactiveMember.id,
        role: 'member',
        is_active: false
      })
      .execute();

    const input: JoinGroupInput = {
      user_id: user.id,
      group_id: group.id
    };

    const result = await joinStudyGroup(input);

    expect(result.group_id).toEqual(group.id);
    expect(result.user_id).toEqual(user.id);
    expect(result.is_active).toEqual(true);
  });
});
