
import { db } from '../db';
import { userInventoryTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type UserInventory } from '../schema';

export const getUserInventory = async (userId: number): Promise<UserInventory[]> => {
  try {
    const results = await db.select()
      .from(userInventoryTable)
      .where(eq(userInventoryTable.user_id, userId))
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to get user inventory:', error);
    throw error;
  }
};
