
import { db } from '../db';
import { subjectsTable } from '../db/schema';
import { type Subject } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getUserSubjects(userId: number): Promise<Subject[]> {
  try {
    const results = await db.select()
      .from(subjectsTable)
      .where(eq(subjectsTable.user_id, userId))
      .orderBy(desc(subjectsTable.created_at))
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to get user subjects:', error);
    throw error;
  }
}
