
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, subjectsTable, studySessionsTable } from '../db/schema';
import { type GetAnalyticsInput } from '../schema';
import { getAnalytics } from '../handlers/get_analytics';

describe('getAnalytics', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testSubjectId1: number;
  let testSubjectId2: number;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test subjects
    const subjectResults = await db.insert(subjectsTable)
      .values([
        {
          user_id: testUserId,
          name: 'Mathematics',
          color: '#FF0000'
        },
        {
          user_id: testUserId,
          name: 'Computer Science',
          color: '#00FF00'
        }
      ])
      .returning()
      .execute();
    testSubjectId1 = subjectResults[0].id;
    testSubjectId2 = subjectResults[1].id;
  });

  it('should return analytics for user with completed sessions', async () => {
    const startDate = new Date('2024-01-01T00:00:00Z');
    const endDate = new Date('2024-01-03T23:59:59Z');

    // Create completed study sessions
    await db.insert(studySessionsTable)
      .values([
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 60,
          points_earned: 120,
          session_type: 'focus',
          started_at: new Date('2024-01-01T10:00:00Z'),
          completed_at: new Date('2024-01-01T11:00:00Z')
        },
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 45,
          points_earned: 90,
          session_type: 'focus',
          started_at: new Date('2024-01-02T14:00:00Z'),
          completed_at: new Date('2024-01-02T14:45:00Z')
        },
        {
          user_id: testUserId,
          subject_id: testSubjectId2,
          duration_minutes: 30,
          points_earned: 60,
          session_type: 'focus',
          started_at: new Date('2024-01-02T16:00:00Z'),
          completed_at: new Date('2024-01-02T16:30:00Z')
        },
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 90,
          points_earned: 180,
          session_type: 'focus',
          started_at: new Date('2024-01-03T09:00:00Z'),
          completed_at: new Date('2024-01-03T10:30:00Z')
        }
      ])
      .execute();

    const input: GetAnalyticsInput = {
      user_id: testUserId,
      start_date: startDate,
      end_date: endDate
    };

    const result = await getAnalytics(input);

    // Verify overall statistics
    expect(result.total_study_time).toEqual(225); // 60 + 45 + 30 + 90
    expect(result.session_count).toEqual(4);
    expect(result.average_session_length).toEqual(56.25); // 225 / 4
    expect(result.subjects_studied).toEqual(2);
    expect(result.points_earned).toEqual(450); // 120 + 90 + 60 + 180
    expect(result.streak_maintained).toEqual(true);

    // Verify daily breakdown
    expect(result.daily_breakdown).toHaveLength(3);
    expect(result.daily_breakdown[0]).toEqual({
      date: '2024-01-01',
      minutes: 60,
      sessions: 1
    });
    expect(result.daily_breakdown[1]).toEqual({
      date: '2024-01-02',
      minutes: 75,
      sessions: 2
    });
    expect(result.daily_breakdown[2]).toEqual({
      date: '2024-01-03',
      minutes: 90,
      sessions: 1
    });

    // Verify subject breakdown
    expect(result.subject_breakdown).toHaveLength(2);
    
    const mathSubject = result.subject_breakdown.find(s => s.subject_name === 'Mathematics');
    expect(mathSubject).toBeDefined();
    expect(mathSubject!.minutes).toEqual(195); // 60 + 45 + 90
    expect(mathSubject!.percentage).toBeCloseTo(86.67, 1); // 195/225 * 100

    const csSubject = result.subject_breakdown.find(s => s.subject_name === 'Computer Science');
    expect(csSubject).toBeDefined();
    expect(csSubject!.minutes).toEqual(30);
    expect(csSubject!.percentage).toBeCloseTo(13.33, 1); // 30/225 * 100
  });

  it('should return zero analytics for user with no completed sessions', async () => {
    const startDate = new Date('2024-01-01T00:00:00Z');
    const endDate = new Date('2024-01-03T23:59:59Z');

    // Create incomplete session (no completed_at)
    await db.insert(studySessionsTable)
      .values({
        user_id: testUserId,
        subject_id: testSubjectId1,
        duration_minutes: 60,
        points_earned: 0,
        session_type: 'focus',
        started_at: new Date('2024-01-01T10:00:00Z'),
        completed_at: null
      })
      .execute();

    const input: GetAnalyticsInput = {
      user_id: testUserId,
      start_date: startDate,
      end_date: endDate
    };

    const result = await getAnalytics(input);

    expect(result.total_study_time).toEqual(0);
    expect(result.session_count).toEqual(0);
    expect(result.average_session_length).toEqual(0);
    expect(result.subjects_studied).toEqual(0);
    expect(result.points_earned).toEqual(0);
    expect(result.streak_maintained).toEqual(false);
    expect(result.daily_breakdown).toHaveLength(0);
    expect(result.subject_breakdown).toHaveLength(0);
  });

  it('should only include focus sessions in analytics', async () => {
    const startDate = new Date('2024-01-01T00:00:00Z');
    const endDate = new Date('2024-01-01T23:59:59Z');

    // Create sessions of different types
    await db.insert(studySessionsTable)
      .values([
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 60,
          points_earned: 120,
          session_type: 'focus',
          started_at: new Date('2024-01-01T10:00:00Z'),
          completed_at: new Date('2024-01-01T11:00:00Z')
        },
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 15,
          points_earned: 0,
          session_type: 'short_break',
          started_at: new Date('2024-01-01T11:00:00Z'),
          completed_at: new Date('2024-01-01T11:15:00Z')
        },
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 30,
          points_earned: 0,
          session_type: 'long_break',
          started_at: new Date('2024-01-01T12:00:00Z'),
          completed_at: new Date('2024-01-01T12:30:00Z')
        }
      ])
      .execute();

    const input: GetAnalyticsInput = {
      user_id: testUserId,
      start_date: startDate,
      end_date: endDate
    };

    const result = await getAnalytics(input);

    // Should only count the focus session
    expect(result.total_study_time).toEqual(60);
    expect(result.session_count).toEqual(1);
    expect(result.points_earned).toEqual(120);
  });

  it('should calculate streak correctly for partial date ranges', async () => {
    const startDate = new Date('2024-01-01T00:00:00Z');
    const endDate = new Date('2024-01-05T23:59:59Z');

    // Create sessions for only some days (missing Jan 3rd and 5th)
    await db.insert(studySessionsTable)
      .values([
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 60,
          points_earned: 120,
          session_type: 'focus',
          started_at: new Date('2024-01-01T10:00:00Z'),
          completed_at: new Date('2024-01-01T11:00:00Z')
        },
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 45,
          points_earned: 90,
          session_type: 'focus',
          started_at: new Date('2024-01-02T14:00:00Z'),
          completed_at: new Date('2024-01-02T14:45:00Z')
        },
        {
          user_id: testUserId,
          subject_id: testSubjectId1,
          duration_minutes: 30,
          points_earned: 60,
          session_type: 'focus',
          started_at: new Date('2024-01-04T16:00:00Z'),
          completed_at: new Date('2024-01-04T16:30:00Z')
        }
      ])
      .execute();

    const input: GetAnalyticsInput = {
      user_id: testUserId,
      start_date: startDate,
      end_date: endDate
    };

    const result = await getAnalytics(input);

    // Streak should be false since not all days have sessions
    expect(result.streak_maintained).toEqual(false);
    expect(result.daily_breakdown).toHaveLength(3); // Only days with sessions
  });
});
