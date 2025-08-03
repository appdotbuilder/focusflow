
import { db } from '../db';
import { shopItemsTable } from '../db/schema';
import { type ShopItem } from '../schema';
import { eq } from 'drizzle-orm';

export const getShopItems = async (): Promise<ShopItem[]> => {
  try {
    // Query for all available shop items
    const results = await db.select()
      .from(shopItemsTable)
      .where(eq(shopItemsTable.is_available, true))
      .execute();

    return results;
  } catch (error) {
    console.error('Failed to get shop items:', error);
    throw error;
  }
};
