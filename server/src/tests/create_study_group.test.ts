
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, studyGroupsTable, groupMembershipsTable } from '../db/schema';
import { type CreateStudyGroupInput } from '../schema';
import { createStudyGroup } from '../handlers/create_study_group';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'testuser@example.com',
  username: 'testuser',
  password_hash: 'hashedpassword123'
};

// Test input for study group creation
const testInput: CreateStudyGroupInput = {
  name: 'Test Study Group',
  description: 'A group for testing purposes',
  owner_id: 1, // Will be set after user creation
  max_members: 25,
  is_public: true
};

describe('createStudyGroup', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a study group with all fields', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const user = userResult[0];
    const input = { ...testInput, owner_id: user.id };

    const result = await createStudyGroup(input);

    // Verify basic fields
    expect(result.name).toEqual('Test Study Group');
    expect(result.description).toEqual('A group for testing purposes');
    expect(result.owner_id).toEqual(user.id);
    expect(result.max_members).toEqual(25);
    expect(result.is_public).toEqual(true);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    
    // Verify invite code is generated
    expect(result.invite_code).toBeDefined();
    expect(result.invite_code).toHaveLength(6);
    expect(result.invite_code).toMatch(/^[A-Z0-9]{6}$/);
  });

  it('should create study group with null description', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const user = userResult[0];
    const input: CreateStudyGroupInput = {
      ...testInput,
      owner_id: user.id,
      description: null
    };

    const result = await createStudyGroup(input);

    expect(result.description).toBeNull();
    expect(result.name).toEqual('Test Study Group');
  });

  it('should save study group to database', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const user = userResult[0];
    const input = { ...testInput, owner_id: user.id };

    const result = await createStudyGroup(input);

    // Query the database to verify the group was saved
    const groups = await db.select()
      .from(studyGroupsTable)
      .where(eq(studyGroupsTable.id, result.id))
      .execute();

    expect(groups).toHaveLength(1);
    expect(groups[0].name).toEqual('Test Study Group');
    expect(groups[0].owner_id).toEqual(user.id);
    expect(groups[0].invite_code).toEqual(result.invite_code);
  });

  it('should create owner membership for creator', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const user = userResult[0];
    const input = { ...testInput, owner_id: user.id };

    const result = await createStudyGroup(input);

    // Verify owner membership was created
    const memberships = await db.select()
      .from(groupMembershipsTable)
      .where(eq(groupMembershipsTable.group_id, result.id))
      .execute();

    expect(memberships).toHaveLength(1);
    expect(memberships[0].user_id).toEqual(user.id);
    expect(memberships[0].group_id).toEqual(result.id);
    expect(memberships[0].role).toEqual('owner');
    expect(memberships[0].is_active).toEqual(true);
    expect(memberships[0].joined_at).toBeInstanceOf(Date);
  });

  it('should generate unique invite codes', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const user = userResult[0];
    const input = { ...testInput, owner_id: user.id };

    // Create multiple groups
    const group1 = await createStudyGroup({ ...input, name: 'Group 1' });
    const group2 = await createStudyGroup({ ...input, name: 'Group 2' });

    // Verify invite codes are different
    expect(group1.invite_code).not.toEqual(group2.invite_code);
    expect(group1.invite_code).toHaveLength(6);
    expect(group2.invite_code).toHaveLength(6);
  });

  it('should handle private study groups', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const user = userResult[0];
    const input: CreateStudyGroupInput = {
      ...testInput,
      owner_id: user.id,
      is_public: false
    };

    const result = await createStudyGroup(input);

    expect(result.is_public).toEqual(false);
    expect(result.name).toEqual('Test Study Group');
  });
});
