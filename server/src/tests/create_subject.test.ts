
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { subjectsTable, usersTable } from '../db/schema';
import { type CreateSubjectInput } from '../schema';
import { createSubject } from '../handlers/create_subject';
import { eq, and } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'test@example.com',
  username: 'testuser',
  password_hash: 'hashedpassword123'
};

// Test subject input
const testInput: CreateSubjectInput = {
  user_id: 1,
  name: 'Mathematics',
  color: '#FF5733'
};

describe('createSubject', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a subject successfully', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const userId = userResult[0].id;
    const input = { ...testInput, user_id: userId };

    const result = await createSubject(input);

    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(userId);
    expect(result.name).toEqual('Mathematics');
    expect(result.color).toEqual('#FF5733');
    expect(result.total_minutes).toEqual(0);
    expect(result.session_count).toEqual(0);
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save subject to database', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const userId = userResult[0].id;
    const input = { ...testInput, user_id: userId };

    const result = await createSubject(input);

    // Verify subject was saved to database
    const subjects = await db.select()
      .from(subjectsTable)
      .where(eq(subjectsTable.id, result.id))
      .execute();

    expect(subjects).toHaveLength(1);
    expect(subjects[0].name).toEqual('Mathematics');
    expect(subjects[0].color).toEqual('#FF5733');
    expect(subjects[0].user_id).toEqual(userId);
    expect(subjects[0].total_minutes).toEqual(0);
    expect(subjects[0].session_count).toEqual(0);
  });

  it('should throw error when user does not exist', async () => {
    const input = { ...testInput, user_id: 999 };

    await expect(createSubject(input)).rejects.toThrow(/user not found/i);
  });

  it('should throw error when subject name already exists for user', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const userId = userResult[0].id;
    const input = { ...testInput, user_id: userId };

    // Create first subject
    await createSubject(input);

    // Try to create another subject with same name
    const duplicateInput = { ...input, color: '#00FF00' };

    await expect(createSubject(duplicateInput)).rejects.toThrow(/subject name already exists/i);
  });

  it('should allow same subject name for different users', async () => {
    // Create two test users
    const user1Result = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        email: 'test2@example.com',
        username: 'testuser2',
        password_hash: 'hashedpassword456'
      })
      .returning()
      .execute();

    const userId1 = user1Result[0].id;
    const userId2 = user2Result[0].id;

    // Create subject for first user
    const input1 = { ...testInput, user_id: userId1 };
    const result1 = await createSubject(input1);

    // Create subject with same name for second user
    const input2 = { ...testInput, user_id: userId2, color: '#00FF00' };
    const result2 = await createSubject(input2);

    expect(result1.name).toEqual('Mathematics');
    expect(result2.name).toEqual('Mathematics');
    expect(result1.user_id).toEqual(userId1);
    expect(result2.user_id).toEqual(userId2);
    expect(result1.id).not.toEqual(result2.id);
  });

  it('should handle valid color format', async () => {
    // Create test user first
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Test various valid color formats
    const validColors = ['#FF5733', '#ABCDEF', '#123456'];

    for (let i = 0; i < validColors.length; i++) {
      const input = {
        user_id: userId,
        name: `Subject${i}`,
        color: validColors[i]
      };

      const result = await createSubject(input);
      expect(result.color).toEqual(validColors[i]);
    }
  });
});
