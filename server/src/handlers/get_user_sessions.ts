
import { db } from '../db';
import { studySessionsTable } from '../db/schema';
import { type StudySession } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getUserSessions(userId: number, limit?: number): Promise<StudySession[]> {
  try {
    // Build base query with where and orderBy
    let query = db.select()
      .from(studySessionsTable)
      .where(eq(studySessionsTable.user_id, userId))
      .orderBy(desc(studySessionsTable.started_at));

    // Apply limit if provided by executing the query with limit
    const results = limit !== undefined 
      ? await query.limit(limit).execute()
      : await query.execute();

    // Return the sessions (no numeric fields to convert in this table)
    return results;
  } catch (error) {
    console.error('Failed to fetch user sessions:', error);
    throw error;
  }
}
