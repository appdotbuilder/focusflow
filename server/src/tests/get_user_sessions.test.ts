
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, studySessionsTable, subjectsTable } from '../db/schema';
import { getUserSessions } from '../handlers/get_user_sessions';

// Test data setup
const testUser = {
  email: 'test@example.com',
  username: 'testuser',
  password_hash: 'hashedpassword123'
};

const testSubject = {
  name: 'Mathematics',
  color: '#FF5733'
};

describe('getUserSessions', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return user sessions ordered by most recent first', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test subject
    const subjectResult = await db.insert(subjectsTable)
      .values({
        ...testSubject,
        user_id: userId
      })
      .returning()
      .execute();
    const subjectId = subjectResult[0].id;

    // Create multiple sessions with different timestamps
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const twoHoursAgo = new Date(now.getTime() - 7200000);

    await db.insert(studySessionsTable).values([
      {
        user_id: userId,
        subject_id: subjectId,
        duration_minutes: 25,
        points_earned: 50,
        session_type: 'focus',
        started_at: twoHoursAgo,
        completed_at: new Date(twoHoursAgo.getTime() + 1500000),
        notes: 'First session'
      },
      {
        user_id: userId,
        subject_id: subjectId,
        duration_minutes: 50,
        points_earned: 100,
        session_type: 'focus',
        started_at: oneHourAgo,
        completed_at: new Date(oneHourAgo.getTime() + 3000000),
        notes: 'Second session'
      },
      {
        user_id: userId,
        subject_id: null,
        duration_minutes: 15,
        points_earned: 25,
        session_type: 'short_break',
        started_at: now,
        completed_at: null,
        notes: null
      }
    ]).execute();

    const results = await getUserSessions(userId);

    expect(results).toHaveLength(3);
    
    // Verify ordering - most recent first
    expect(results[0].notes).toEqual(null); // Most recent (now)
    expect(results[1].notes).toEqual('Second session'); // Middle (oneHourAgo)
    expect(results[2].notes).toEqual('First session'); // Oldest (twoHoursAgo)

    // Verify basic fields
    results.forEach(session => {
      expect(session.id).toBeDefined();
      expect(session.user_id).toEqual(userId);
      expect(session.duration_minutes).toBeGreaterThan(0);
      expect(session.points_earned).toBeGreaterThanOrEqual(0);
      expect(session.started_at).toBeInstanceOf(Date);
      expect(['focus', 'short_break', 'long_break']).toContain(session.session_type);
    });
  });

  it('should limit results when limit parameter is provided', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create multiple sessions
    const sessions = Array.from({ length: 5 }, (_, i) => ({
      user_id: userId,
      subject_id: null,
      duration_minutes: 25,
      points_earned: 50,
      session_type: 'focus' as const,
      started_at: new Date(Date.now() - (i * 3600000)), // Different times
      notes: `Session ${i + 1}`
    }));

    await db.insert(studySessionsTable).values(sessions).execute();

    const results = await getUserSessions(userId, 3);

    expect(results).toHaveLength(3);
    
    // Should return the 3 most recent sessions
    expect(results[0].notes).toEqual('Session 1');
    expect(results[1].notes).toEqual('Session 2');
    expect(results[2].notes).toEqual('Session 3');
  });

  it('should return empty array for user with no sessions', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    const results = await getUserSessions(userId);

    expect(results).toHaveLength(0);
  });

  it('should only return sessions for the specified user', async () => {
    // Create two test users
    const user1Result = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const user1Id = user1Result[0].id;

    const user2Result = await db.insert(usersTable)
      .values({
        email: 'test2@example.com',
        username: 'testuser2',
        password_hash: 'hashedpassword456'
      })
      .returning()
      .execute();
    const user2Id = user2Result[0].id;

    // Create sessions for both users
    await db.insert(studySessionsTable).values([
      {
        user_id: user1Id,
        subject_id: null,
        duration_minutes: 25,
        points_earned: 50,
        session_type: 'focus',
        notes: 'User 1 session'
      },
      {
        user_id: user2Id,
        subject_id: null,
        duration_minutes: 30,
        points_earned: 60,
        session_type: 'focus',
        notes: 'User 2 session'
      }
    ]).execute();

    const user1Results = await getUserSessions(user1Id);
    const user2Results = await getUserSessions(user2Id);

    expect(user1Results).toHaveLength(1);
    expect(user2Results).toHaveLength(1);
    expect(user1Results[0].notes).toEqual('User 1 session');
    expect(user2Results[0].notes).toEqual('User 2 session');
  });

  it('should handle sessions with nullable fields correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create session with nullable fields
    await db.insert(studySessionsTable).values({
      user_id: userId,
      subject_id: null, // nullable
      duration_minutes: 25,
      points_earned: 50,
      session_type: 'focus',
      completed_at: null, // nullable
      notes: null // nullable
    }).execute();

    const results = await getUserSessions(userId);

    expect(results).toHaveLength(1);
    expect(results[0].subject_id).toBeNull();
    expect(results[0].completed_at).toBeNull();
    expect(results[0].notes).toBeNull();
  });
});
