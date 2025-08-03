
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput } from '../schema';
import { loginUser } from '../handlers/login_user';

// Test user data
const testUser = {
  email: 'test@example.com',
  username: 'testuser',
  password_hash: 'testpassword123', // In real app, this would be a proper hash
  total_points: 150,
  total_study_minutes: 300,
  streak_days: 7,
  current_streak: 5,
  avatar_url: 'https://example.com/avatar.jpg'
};

const validLoginInput: LoginInput = {
  email: 'test@example.com',
  password: 'testpassword123'
};

const invalidEmailInput: LoginInput = {
  email: 'nonexistent@example.com',
  password: 'testpassword123'
};

const invalidPasswordInput: LoginInput = {
  email: 'test@example.com',
  password: 'wrongpassword'
};

describe('loginUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should login user with valid credentials', async () => {
    // Create test user
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    const result = await loginUser(validLoginInput);

    // Verify user data
    expect(result.email).toEqual('test@example.com');
    expect(result.username).toEqual('testuser');
    expect(result.password_hash).toEqual('testpassword123');
    expect(result.total_points).toEqual(150);
    expect(result.total_study_minutes).toEqual(300);
    expect(result.streak_days).toEqual(7);
    expect(result.current_streak).toEqual(5);
    expect(result.avatar_url).toEqual('https://example.com/avatar.jpg');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should reject login with invalid email', async () => {
    // Create test user
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    await expect(loginUser(invalidEmailInput))
      .rejects.toThrow(/invalid email or password/i);
  });

  it('should reject login with invalid password', async () => {
    // Create test user
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    await expect(loginUser(invalidPasswordInput))
      .rejects.toThrow(/invalid email or password/i);
  });

  it('should reject login when user does not exist', async () => {
    // Don't create any user - database is empty

    await expect(loginUser(validLoginInput))
      .rejects.toThrow(/invalid email or password/i);
  });

  it('should handle user with null avatar_url', async () => {
    // Create user with null avatar
    const userWithNullAvatar = {
      ...testUser,
      avatar_url: null
    };

    await db.insert(usersTable)
      .values(userWithNullAvatar)
      .execute();

    const result = await loginUser(validLoginInput);

    expect(result.avatar_url).toBeNull();
    expect(result.email).toEqual('test@example.com');
    expect(result.username).toEqual('testuser');
  });
});
