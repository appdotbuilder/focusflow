
import { db } from '../db';
import { studySessionsTable, usersTable, subjectsTable } from '../db/schema';
import { type CreateStudySessionInput, type StudySession } from '../schema';
import { eq } from 'drizzle-orm';

export const startStudySession = async (input: CreateStudySessionInput): Promise<StudySession> => {
  try {
    // Verify user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error('User not found');
    }

    // Verify subject exists if provided
    if (input.subject_id) {
      const subjectExists = await db.select({ id: subjectsTable.id })
        .from(subjectsTable)
        .where(eq(subjectsTable.id, input.subject_id))
        .execute();

      if (subjectExists.length === 0) {
        throw new Error('Subject not found');
      }
    }

    // Create the study session
    const result = await db.insert(studySessionsTable)
      .values({
        user_id: input.user_id,
        subject_id: input.subject_id || null,
        duration_minutes: input.duration_minutes,
        points_earned: 0, // Will be calculated on completion
        session_type: input.session_type,
        notes: input.notes || null
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Study session creation failed:', error);
    throw error;
  }
};
