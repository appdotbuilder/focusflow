
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, studyGroupsTable, groupMembershipsTable } from '../db/schema';
import { getUserGroups } from '../handlers/get_user_groups';

describe('getUserGroups', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return groups where user is owner', async () => {
    // Create test users
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: 'user1@test.com',
          username: 'user1',
          password_hash: 'hash1'
        },
        {
          email: 'user2@test.com',
          username: 'user2',
          password_hash: 'hash2'
        }
      ])
      .returning()
      .execute();

    // Create groups owned by user1
    const [group1, group2] = await db.insert(studyGroupsTable)
      .values([
        {
          name: 'Math Study Group',
          description: 'Studying calculus',
          owner_id: user1.id,
          max_members: 10,
          is_public: true,
          invite_code: 'MATH01'
        },
        {
          name: 'Physics Group',
          description: null,
          owner_id: user1.id,
          max_members: 5,
          is_public: false,
          invite_code: 'PHYS01'
        }
      ])
      .returning()
      .execute();

    // Create group owned by user2 (should not be returned)
    await db.insert(studyGroupsTable)
      .values({
        name: 'CS Group',
        description: 'Computer Science',
        owner_id: user2.id,
        max_members: 15,
        is_public: true,
        invite_code: 'CS2024'
      })
      .execute();

    const result = await getUserGroups(user1.id);

    expect(result).toHaveLength(2);
    expect(result.map(g => g.name)).toContain('Math Study Group');
    expect(result.map(g => g.name)).toContain('Physics Group');
    expect(result.map(g => g.name)).not.toContain('CS Group');
    
    const mathGroup = result.find(g => g.name === 'Math Study Group');
    expect(mathGroup?.owner_id).toBe(user1.id);
    expect(mathGroup?.description).toBe('Studying calculus');
    expect(mathGroup?.is_public).toBe(true);
  });

  it('should return groups where user is a member', async () => {
    // Create test users
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: 'user1@test.com',
          username: 'user1',
          password_hash: 'hash1'
        },
        {
          email: 'user2@test.com',
          username: 'user2',
          password_hash: 'hash2'
        }
      ])
      .returning()
      .execute();

    // Create group owned by user2
    const [group] = await db.insert(studyGroupsTable)
      .values({
        name: 'Study Circle',
        description: 'General study group',
        owner_id: user2.id,
        max_members: 20,
        is_public: true,
        invite_code: 'STUDY1'
      })
      .returning()
      .execute();

    // Add user1 as member of the group
    await db.insert(groupMembershipsTable)
      .values({
        group_id: group.id,
        user_id: user1.id,
        role: 'member'
      })
      .execute();

    const result = await getUserGroups(user1.id);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Study Circle');
    expect(result[0].owner_id).toBe(user2.id);
    expect(result[0].description).toBe('General study group');
  });

  it('should return both owned and member groups without duplicates', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'user@test.com',
        username: 'testuser',
        password_hash: 'hash'
      })
      .returning()
      .execute();

    // Create group owned by user
    const [ownedGroup] = await db.insert(studyGroupsTable)
      .values({
        name: 'My Group',
        description: 'Owned by me',
        owner_id: user.id,
        max_members: 10,
        is_public: true,
        invite_code: 'MINE01'
      })
      .returning()
      .execute();

    // Create another user and their group
    const [otherUser] = await db.insert(usersTable)
      .values({
        email: 'other@test.com',
        username: 'other',
        password_hash: 'hash2'
      })
      .returning()
      .execute();

    const [memberGroup] = await db.insert(studyGroupsTable)
      .values({
        name: 'Other Group',
        description: 'Joined this one',
        owner_id: otherUser.id,
        max_members: 15,
        is_public: false,
        invite_code: 'OTHER1'
      })
      .returning()
      .execute();

    // Add user as member of the other group
    await db.insert(groupMembershipsTable)
      .values({
        group_id: memberGroup.id,
        user_id: user.id,
        role: 'member'
      })
      .execute();

    const result = await getUserGroups(user.id);

    expect(result).toHaveLength(2);
    const groupNames = result.map(g => g.name);
    expect(groupNames).toContain('My Group');
    expect(groupNames).toContain('Other Group');
    
    // Verify no duplicates by checking unique IDs
    const uniqueIds = new Set(result.map(g => g.id));
    expect(uniqueIds.size).toBe(2);
  });

  it('should return empty array when user has no groups', async () => {
    // Create test user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'lonely@test.com',
        username: 'lonely',
        password_hash: 'hash'
      })
      .returning()
      .execute();

    const result = await getUserGroups(user.id);

    expect(result).toHaveLength(0);
    expect(result).toEqual([]);
  });

  it('should handle user with only inactive memberships', async () => {
    // Create test users
    const [user1, user2] = await db.insert(usersTable)
      .values([
        {
          email: 'user1@test.com',
          username: 'user1',
          password_hash: 'hash1'
        },
        {
          email: 'user2@test.com',
          username: 'user2',
          password_hash: 'hash2'
        }
      ])
      .returning()
      .execute();

    // Create group owned by user2
    const [group] = await db.insert(studyGroupsTable)
      .values({
        name: 'Inactive Group',
        description: 'Left this group',
        owner_id: user2.id,
        max_members: 10,
        is_public: true,
        invite_code: 'INACT1'
      })
      .returning()
      .execute();

    // Add user1 as inactive member
    await db.insert(groupMembershipsTable)
      .values({
        group_id: group.id,
        user_id: user1.id,
        role: 'member',
        is_active: false
      })
      .execute();

    const result = await getUserGroups(user1.id);

    // Should still return the group since we're checking membership regardless of active status
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Inactive Group');
  });
});
