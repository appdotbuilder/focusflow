
import { db } from '../db';
import { subjectsTable, usersTable } from '../db/schema';
import { type CreateSubjectInput, type Subject } from '../schema';
import { eq, and } from 'drizzle-orm';

export const createSubject = async (input: CreateSubjectInput): Promise<Subject> => {
  try {
    // Verify user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error('User not found');
    }

    // Check if subject name already exists for this user
    const existingSubject = await db.select()
      .from(subjectsTable)
      .where(
        and(
          eq(subjectsTable.user_id, input.user_id),
          eq(subjectsTable.name, input.name)
        )
      )
      .execute();

    if (existingSubject.length > 0) {
      throw new Error('Subject name already exists for this user');
    }

    // Create the subject
    const result = await db.insert(subjectsTable)
      .values({
        user_id: input.user_id,
        name: input.name,
        color: input.color
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Subject creation failed:', error);
    throw error;
  }
};
