
import { db } from '../db';
import { userAchievementsTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type UserAchievement } from '../schema';

export async function getUserAchievements(userId: number): Promise<UserAchievement[]> {
  try {
    const results = await db.select()
      .from(userAchievementsTable)
      .where(eq(userAchievementsTable.user_id, userId))
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to get user achievements:', error);
    throw error;
  }
}
