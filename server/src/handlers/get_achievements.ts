
import { db } from '../db';
import { achievementsTable } from '../db/schema';
import { type Achievement } from '../schema';

export const getAchievements = async (): Promise<Achievement[]> => {
  try {
    const results = await db.select()
      .from(achievementsTable)
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to fetch achievements:', error);
    throw error;
  }
};
