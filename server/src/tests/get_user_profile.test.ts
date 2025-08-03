
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { getUserProfile } from '../handlers/get_user_profile';

describe('getUserProfile', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should get user profile by id', async () => {
    // Create test user
    const testUser = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashed_password',
        total_points: 150,
        total_study_minutes: 480,
        streak_days: 7,
        current_streak: 4,
        avatar_url: 'https://example.com/avatar.jpg'
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    const result = await getUserProfile(userId);

    expect(result.id).toEqual(userId);
    expect(result.email).toEqual('test@example.com');
    expect(result.username).toEqual('testuser');
    expect(result.password_hash).toEqual('hashed_password');
    expect(result.total_points).toEqual(150);
    expect(result.total_study_minutes).toEqual(480);
    expect(result.streak_days).toEqual(7);
    expect(result.current_streak).toEqual(4);
    expect(result.avatar_url).toEqual('https://example.com/avatar.jpg');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should get user profile with null avatar_url', async () => {
    // Create test user with null avatar
    const testUser = await db.insert(usersTable)
      .values({
        email: 'noavatar@example.com',
        username: 'noavataruser',
        password_hash: 'hashed_password',
        total_points: 0,
        total_study_minutes: 0,
        streak_days: 0,
        current_streak: 0,
        avatar_url: null
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    const result = await getUserProfile(userId);

    expect(result.id).toEqual(userId);
    expect(result.email).toEqual('noavatar@example.com');
    expect(result.username).toEqual('noavataruser');
    expect(result.avatar_url).toBeNull();
    expect(result.total_points).toEqual(0);
    expect(result.total_study_minutes).toEqual(0);
    expect(result.streak_days).toEqual(0);
    expect(result.current_streak).toEqual(0);
  });

  it('should throw error for non-existent user', async () => {
    const nonExistentUserId = 99999;

    await expect(getUserProfile(nonExistentUserId))
      .rejects.toThrow(/User with id 99999 not found/i);
  });

  it('should return user with default values', async () => {
    // Create user using database defaults
    const testUser = await db.insert(usersTable)
      .values({
        email: 'default@example.com',
        username: 'defaultuser',
        password_hash: 'hashed_password'
        // Let other fields use default values
      })
      .returning()
      .execute();

    const userId = testUser[0].id;

    const result = await getUserProfile(userId);

    expect(result.id).toEqual(userId);
    expect(result.email).toEqual('default@example.com');
    expect(result.username).toEqual('defaultuser');
    expect(result.total_points).toEqual(0);
    expect(result.total_study_minutes).toEqual(0);
    expect(result.streak_days).toEqual(0);
    expect(result.current_streak).toEqual(0);
    expect(result.avatar_url).toBeNull();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });
});
