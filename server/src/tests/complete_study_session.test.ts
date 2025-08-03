
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, subjectsTable, studySessionsTable } from '../db/schema';
import { type CompleteStudySessionInput } from '../schema';
import { completeStudySession } from '../handlers/complete_study_session';
import { eq } from 'drizzle-orm';

describe('completeStudySession', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testSubjectId: number;
  let testSessionId: number;

  beforeEach(async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashed_password',
        total_points: 100,
        total_study_minutes: 50
      })
      .returning()
      .execute();
    testUserId = users[0].id;

    // Create test subject
    const subjects = await db.insert(subjectsTable)
      .values({
        user_id: testUserId,
        name: 'Mathematics',
        color: '#FF0000',
        total_minutes: 30,
        session_count: 2
      })
      .returning()
      .execute();
    testSubjectId = subjects[0].id;

    // Create test study session (incomplete)
    const sessions = await db.insert(studySessionsTable)
      .values({
        user_id: testUserId,
        subject_id: testSubjectId,
        duration_minutes: 25, // Original planned duration
        session_type: 'focus',
        started_at: new Date(Date.now() - 30 * 60000) // 30 minutes ago
      })
      .returning()
      .execute();
    testSessionId = sessions[0].id;
  });

  it('should complete a study session successfully', async () => {
    const input: CompleteStudySessionInput = {
      session_id: testSessionId,
      actual_duration_minutes: 30
    };

    const result = await completeStudySession(input);

    // Verify session completion
    expect(result.id).toEqual(testSessionId);
    expect(result.duration_minutes).toEqual(30);
    expect(result.points_earned).toEqual(60); // 30 minutes * 2 points per minute
    expect(result.completed_at).toBeInstanceOf(Date);
    expect(result.completed_at).not.toBeNull();
  });

  it('should update session in database', async () => {
    const input: CompleteStudySessionInput = {
      session_id: testSessionId,
      actual_duration_minutes: 45
    };

    await completeStudySession(input);

    // Verify database was updated
    const sessions = await db.select()
      .from(studySessionsTable)
      .where(eq(studySessionsTable.id, testSessionId))
      .execute();

    const session = sessions[0];
    expect(session.duration_minutes).toEqual(45);
    expect(session.points_earned).toEqual(90);
    expect(session.completed_at).toBeInstanceOf(Date);
  });

  it('should update user stats', async () => {
    const input: CompleteStudySessionInput = {
      session_id: testSessionId,
      actual_duration_minutes: 20
    };

    await completeStudySession(input);

    // Verify user stats were updated
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, testUserId))
      .execute();

    const user = users[0];
    expect(user.total_points).toEqual(140); // 100 + (20 * 2)
    expect(user.total_study_minutes).toEqual(70); // 50 + 20
  });

  it('should update subject stats when session has subject', async () => {
    const input: CompleteStudySessionInput = {
      session_id: testSessionId,
      actual_duration_minutes: 35
    };

    await completeStudySession(input);

    // Verify subject stats were updated
    const subjects = await db.select()
      .from(subjectsTable)
      .where(eq(subjectsTable.id, testSubjectId))
      .execute();

    const subject = subjects[0];
    expect(subject.total_minutes).toEqual(65); // 30 + 35
    expect(subject.session_count).toEqual(3); // 2 + 1
  });

  it('should handle session without subject', async () => {
    // Create session without subject
    const sessionsWithoutSubject = await db.insert(studySessionsTable)
      .values({
        user_id: testUserId,
        subject_id: null,
        duration_minutes: 25,
        session_type: 'focus',
        started_at: new Date()
      })
      .returning()
      .execute();

    const input: CompleteStudySessionInput = {
      session_id: sessionsWithoutSubject[0].id,
      actual_duration_minutes: 15
    };

    const result = await completeStudySession(input);

    expect(result.points_earned).toEqual(30); // 15 * 2
    expect(result.subject_id).toBeNull();
  });

  it('should throw error if session not found', async () => {
    const input: CompleteStudySessionInput = {
      session_id: 99999,
      actual_duration_minutes: 30
    };

    expect(completeStudySession(input)).rejects.toThrow(/not found/i);
  });

  it('should throw error if session already completed', async () => {
    // Complete the session first
    await completeStudySession({
      session_id: testSessionId,
      actual_duration_minutes: 30
    });

    // Try to complete again
    const input: CompleteStudySessionInput = {
      session_id: testSessionId,
      actual_duration_minutes: 25
    };

    expect(completeStudySession(input)).rejects.toThrow(/already completed/i);
  });

  it('should calculate points correctly for different durations', async () => {
    const testCases = [
      { duration: 1, expectedPoints: 2 },
      { duration: 15, expectedPoints: 30 },
      { duration: 60, expectedPoints: 120 },
      { duration: 90, expectedPoints: 180 }
    ];

    for (let i = 0; i < testCases.length; i++) {
      const testCase = testCases[i];
      
      // Create new session for each test
      const sessions = await db.insert(studySessionsTable)
        .values({
          user_id: testUserId,
          subject_id: testSubjectId,
          duration_minutes: 25,
          session_type: 'focus',
          started_at: new Date()
        })
        .returning()
        .execute();

      const result = await completeStudySession({
        session_id: sessions[0].id,
        actual_duration_minutes: testCase.duration
      });

      expect(result.points_earned).toEqual(testCase.expectedPoints);
    }
  });
});
