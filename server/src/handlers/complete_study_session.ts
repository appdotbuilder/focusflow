
import { db } from '../db';
import { studySessionsTable, usersTable, subjectsTable } from '../db/schema';
import { type CompleteStudySessionInput, type StudySession } from '../schema';
import { eq, sql } from 'drizzle-orm';

export const completeStudySession = async (input: CompleteStudySessionInput): Promise<StudySession> => {
  try {
    // First, fetch the existing session to ensure it exists and get current data
    const existingSessions = await db.select()
      .from(studySessionsTable)
      .where(eq(studySessionsTable.id, input.session_id))
      .execute();

    if (existingSessions.length === 0) {
      throw new Error('Study session not found');
    }

    const existingSession = existingSessions[0];

    // Check if session is already completed
    if (existingSession.completed_at !== null) {
      throw new Error('Study session is already completed');
    }

    // Calculate points earned (2 points per minute)
    const pointsEarned = Math.floor(input.actual_duration_minutes * 2);

    // Update the study session with completion data
    const updatedSessions = await db.update(studySessionsTable)
      .set({
        duration_minutes: input.actual_duration_minutes,
        points_earned: pointsEarned,
        completed_at: new Date()
      })
      .where(eq(studySessionsTable.id, input.session_id))
      .returning()
      .execute();

    const completedSession = updatedSessions[0];

    // Update user stats - add points and study minutes using SQL increment
    await db.update(usersTable)
      .set({
        total_points: sql`${usersTable.total_points} + ${pointsEarned}`,
        total_study_minutes: sql`${usersTable.total_study_minutes} + ${input.actual_duration_minutes}`,
        updated_at: new Date()
      })
      .where(eq(usersTable.id, existingSession.user_id))
      .execute();

    // Update subject stats if session has a subject
    if (existingSession.subject_id !== null) {
      await db.update(subjectsTable)
        .set({
          total_minutes: sql`${subjectsTable.total_minutes} + ${input.actual_duration_minutes}`,
          session_count: sql`${subjectsTable.session_count} + 1`
        })
        .where(eq(subjectsTable.id, existingSession.subject_id))
        .execute();
    }

    return {
      ...completedSession,
      // No numeric conversions needed - all fields are integers
    };
  } catch (error) {
    console.error('Study session completion failed:', error);
    throw error;
  }
};
