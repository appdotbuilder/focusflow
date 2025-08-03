
import { db } from '../db';
import { usersTable, shopItemsTable, userInventoryTable } from '../db/schema';
import { type PurchaseItemInput, type UserInventory } from '../schema';
import { eq, and } from 'drizzle-orm';

export const purchaseShopItem = async (input: PurchaseItemInput): Promise<UserInventory> => {
  try {
    // Get user to check current points
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();
    
    if (users.length === 0) {
      throw new Error('User not found');
    }
    
    const user = users[0];
    
    // Get shop item to check price and availability
    const items = await db.select()
      .from(shopItemsTable)
      .where(eq(shopItemsTable.id, input.item_id))
      .execute();
    
    if (items.length === 0) {
      throw new Error('Item not found');
    }
    
    const item = items[0];
    
    if (!item.is_available) {
      throw new Error('Item is not available for purchase');
    }
    
    if (user.total_points < item.price) {
      throw new Error('Insufficient points');
    }
    
    // Check if user already owns this item
    const existingItems = await db.select()
      .from(userInventoryTable)
      .where(and(
        eq(userInventoryTable.user_id, input.user_id),
        eq(userInventoryTable.item_id, input.item_id)
      ))
      .execute();
    
    if (existingItems.length > 0) {
      throw new Error('Item already owned');
    }
    
    // Deduct points from user
    await db.update(usersTable)
      .set({
        total_points: user.total_points - item.price,
        updated_at: new Date()
      })
      .where(eq(usersTable.id, input.user_id))
      .execute();
    
    // Add item to user inventory
    const result = await db.insert(userInventoryTable)
      .values({
        user_id: input.user_id,
        item_id: input.item_id,
        is_equipped: false
      })
      .returning()
      .execute();
    
    return result[0];
  } catch (error) {
    console.error('Shop item purchase failed:', error);
    throw error;
  }
};
