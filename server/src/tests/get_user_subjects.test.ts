
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, subjectsTable } from '../db/schema';
import { getUserSubjects } from '../handlers/get_user_subjects';

describe('getUserSubjects', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when user has no subjects', async () => {
    // Create user without subjects
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();

    const result = await getUserSubjects(user.id);

    expect(result).toEqual([]);
  });

  it('should return user subjects ordered by creation date (newest first)', async () => {
    // Create user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();

    // Create subjects with different timestamps
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);

    await db.insert(subjectsTable)
      .values([
        {
          user_id: user.id,
          name: 'Oldest Subject',
          color: '#FF0000',
          created_at: twoDaysAgo
        },
        {
          user_id: user.id,
          name: 'Middle Subject',
          color: '#00FF00',
          created_at: yesterday
        },
        {
          user_id: user.id,
          name: 'Newest Subject',
          color: '#0000FF',
          created_at: now
        }
      ])
      .execute();

    const result = await getUserSubjects(user.id);

    expect(result).toHaveLength(3);
    expect(result[0].name).toEqual('Newest Subject');
    expect(result[1].name).toEqual('Middle Subject');
    expect(result[2].name).toEqual('Oldest Subject');
  });

  it('should only return subjects for the specified user', async () => {
    // Create two users
    const [user1] = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        username: 'user1',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        username: 'user2',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();

    // Create subjects for both users
    await db.insert(subjectsTable)
      .values([
        {
          user_id: user1.id,
          name: 'User1 Subject',
          color: '#FF0000'
        },
        {
          user_id: user2.id,
          name: 'User2 Subject',
          color: '#00FF00'
        }
      ])
      .execute();

    const result = await getUserSubjects(user1.id);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('User1 Subject');
    expect(result[0].user_id).toEqual(user1.id);
  });

  it('should return subjects with all required fields', async () => {
    // Create user
    const [user] = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();

    // Create subject with specific values
    await db.insert(subjectsTable)
      .values({
        user_id: user.id,
        name: 'Mathematics',
        color: '#FF6B6B',
        total_minutes: 120,
        session_count: 5
      })
      .execute();

    const result = await getUserSubjects(user.id);

    expect(result).toHaveLength(1);
    const subject = result[0];
    expect(subject.id).toBeDefined();
    expect(subject.user_id).toEqual(user.id);
    expect(subject.name).toEqual('Mathematics');
    expect(subject.color).toEqual('#FF6B6B');
    expect(subject.total_minutes).toEqual(120);
    expect(subject.session_count).toEqual(5);
    expect(subject.created_at).toBeInstanceOf(Date);
  });
});
