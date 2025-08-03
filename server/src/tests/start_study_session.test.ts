
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, subjectsTable, studySessionsTable } from '../db/schema';
import { type CreateStudySessionInput } from '../schema';
import { startStudySession } from '../handlers/start_study_session';
import { eq } from 'drizzle-orm';

describe('startStudySession', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testSubjectId: number;

  beforeEach(async () => {
    // Create a test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create a test subject
    const subjectResult = await db.insert(subjectsTable)
      .values({
        user_id: testUserId,
        name: 'Mathematics',
        color: '#FF5733'
      })
      .returning()
      .execute();
    testSubjectId = subjectResult[0].id;
  });

  const testInput: CreateStudySessionInput = {
    user_id: 0, // Will be set in tests
    subject_id: 0, // Will be set in tests
    duration_minutes: 25,
    session_type: 'focus',
    notes: 'Starting pomodoro session'
  };

  it('should start a study session with subject', async () => {
    const input = { ...testInput, user_id: testUserId, subject_id: testSubjectId };
    const result = await startStudySession(input);

    expect(result.user_id).toEqual(testUserId);
    expect(result.subject_id).toEqual(testSubjectId);
    expect(result.duration_minutes).toEqual(25);
    expect(result.session_type).toEqual('focus');
    expect(result.notes).toEqual('Starting pomodoro session');
    expect(result.points_earned).toEqual(0);
    expect(result.id).toBeDefined();
    expect(result.started_at).toBeInstanceOf(Date);
    expect(result.completed_at).toBeNull();
  });

  it('should start a study session without subject', async () => {
    const input = { ...testInput, user_id: testUserId };
    delete (input as any).subject_id;

    const result = await startStudySession(input);

    expect(result.user_id).toEqual(testUserId);
    expect(result.subject_id).toBeNull();
    expect(result.duration_minutes).toEqual(25);
    expect(result.session_type).toEqual('focus');
    expect(result.notes).toEqual('Starting pomodoro session');
    expect(result.points_earned).toEqual(0);
    expect(result.id).toBeDefined();
    expect(result.started_at).toBeInstanceOf(Date);
    expect(result.completed_at).toBeNull();
  });

  it('should save study session to database', async () => {
    const input = { ...testInput, user_id: testUserId, subject_id: testSubjectId };
    const result = await startStudySession(input);

    const sessions = await db.select()
      .from(studySessionsTable)
      .where(eq(studySessionsTable.id, result.id))
      .execute();

    expect(sessions).toHaveLength(1);
    expect(sessions[0].user_id).toEqual(testUserId);
    expect(sessions[0].subject_id).toEqual(testSubjectId);
    expect(sessions[0].duration_minutes).toEqual(25);
    expect(sessions[0].session_type).toEqual('focus');
    expect(sessions[0].notes).toEqual('Starting pomodoro session');
    expect(sessions[0].points_earned).toEqual(0);
    expect(sessions[0].started_at).toBeInstanceOf(Date);
    expect(sessions[0].completed_at).toBeNull();
  });

  it('should handle different session types', async () => {
    const shortBreakInput = { 
      ...testInput, 
      user_id: testUserId, 
      subject_id: testSubjectId,
      session_type: 'short_break' as const,
      duration_minutes: 5
    };

    const result = await startStudySession(shortBreakInput);

    expect(result.session_type).toEqual('short_break');
    expect(result.duration_minutes).toEqual(5);
  });

  it('should start session without notes', async () => {
    const inputWithoutNotes = { ...testInput, user_id: testUserId, subject_id: testSubjectId };
    delete (inputWithoutNotes as any).notes;

    const result = await startStudySession(inputWithoutNotes);

    expect(result.notes).toBeNull();
  });

  it('should throw error for non-existent user', async () => {
    const input = { ...testInput, user_id: 99999, subject_id: testSubjectId };

    await expect(startStudySession(input)).rejects.toThrow(/user not found/i);
  });

  it('should throw error for non-existent subject', async () => {
    const input = { ...testInput, user_id: testUserId, subject_id: 99999 };

    await expect(startStudySession(input)).rejects.toThrow(/subject not found/i);
  });
});
