
import { db } from '../db';
import { groupActivitiesTable } from '../db/schema';
import { type GroupActivity } from '../schema';
import { eq, desc } from 'drizzle-orm';

export const getGroupActivities = async (groupId: number, limit: number = 20): Promise<GroupActivity[]> => {
  try {
    const results = await db.select()
      .from(groupActivitiesTable)
      .where(eq(groupActivitiesTable.group_id, groupId))
      .orderBy(desc(groupActivitiesTable.created_at))
      .limit(limit)
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to fetch group activities:', error);
    throw error;
  }
};
