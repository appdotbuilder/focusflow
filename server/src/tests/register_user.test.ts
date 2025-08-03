
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterInput } from '../schema';
import { registerUser } from '../handlers/register_user';
import { eq } from 'drizzle-orm';

const testInput: RegisterInput = {
  email: 'test@example.com',
  username: 'testuser',
  password: 'password123'
};

describe('registerUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should register a new user', async () => {
    const result = await registerUser(testInput);

    // Basic field validation
    expect(result.email).toEqual('test@example.com');
    expect(result.username).toEqual('testuser');
    expect(result.password_hash).toBeDefined();
    expect(result.password_hash).not.toEqual('password123'); // Should be hashed
    expect(result.total_points).toEqual(0);
    expect(result.total_study_minutes).toEqual(0);
    expect(result.streak_days).toEqual(0);
    expect(result.current_streak).toEqual(0);
    expect(result.avatar_url).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save user to database', async () => {
    const result = await registerUser(testInput);

    // Query database to verify user was saved
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].email).toEqual('test@example.com');
    expect(users[0].username).toEqual('testuser');
    expect(users[0].password_hash).toBeDefined();
    expect(users[0].total_points).toEqual(0);
    expect(users[0].created_at).toBeInstanceOf(Date);
  });

  it('should hash the password', async () => {
    const result = await registerUser(testInput);

    // Password should be hashed, not plain text
    expect(result.password_hash).not.toEqual('password123');
    expect(result.password_hash.length).toBeGreaterThan(20); // Hashed passwords are longer
    
    // Verify hash can be validated
    const isValid = await Bun.password.verify('password123', result.password_hash);
    expect(isValid).toBe(true);
  });

  it('should reject duplicate email', async () => {
    // Register first user
    await registerUser(testInput);

    // Try to register another user with same email
    const duplicateInput: RegisterInput = {
      email: 'test@example.com', // Same email
      username: 'differentuser',
      password: 'password456'
    };

    await expect(registerUser(duplicateInput)).rejects.toThrow(/email already exists/i);
  });

  it('should reject duplicate username', async () => {
    // Register first user
    await registerUser(testInput);

    // Try to register another user with same username
    const duplicateInput: RegisterInput = {
      email: 'different@example.com',
      username: 'testuser', // Same username
      password: 'password456'
    };

    await expect(registerUser(duplicateInput)).rejects.toThrow(/username is already taken/i);
  });

  it('should initialize user stats to zero', async () => {
    const result = await registerUser(testInput);

    expect(result.total_points).toEqual(0);
    expect(result.total_study_minutes).toEqual(0);
    expect(result.streak_days).toEqual(0);
    expect(result.current_streak).toEqual(0);
    expect(result.avatar_url).toBeNull();
  });
});
