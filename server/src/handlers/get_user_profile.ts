
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type User } from '../schema';
import { eq } from 'drizzle-orm';

export const getUserProfile = async (userId: number): Promise<User> => {
  try {
    const result = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (result.length === 0) {
      throw new Error(`User with id ${userId} not found`);
    }

    const user = result[0];
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      password_hash: user.password_hash,
      total_points: user.total_points,
      total_study_minutes: user.total_study_minutes,
      streak_days: user.streak_days,
      current_streak: user.current_streak,
      avatar_url: user.avatar_url,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  } catch (error) {
    console.error('Failed to get user profile:', error);
    throw error;
  }
};
