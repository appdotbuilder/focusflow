
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, shopItemsTable, userInventoryTable } from '../db/schema';
import { getUserInventory } from '../handlers/get_user_inventory';

describe('getUserInventory', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array for user with no inventory', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;
    const inventory = await getUserInventory(userId);

    expect(inventory).toEqual([]);
  });

  it('should return user inventory items', async () => {
    // Create a user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword'
      })
      .returning()
      .execute();

    const userId = userResult[0].id;

    // Create shop items
    const itemResults = await db.insert(shopItemsTable)
      .values([
        {
          name: 'Cool Avatar',
          description: 'A cool avatar',
          price: 100,
          category: 'avatar',
          rarity: 'common'
        },
        {
          name: 'Dark Theme',
          description: 'A dark theme',
          price: 50,
          category: 'theme',
          rarity: 'rare'
        }
      ])
      .returning()
      .execute();

    // Create inventory items
    const inventoryResults = await db.insert(userInventoryTable)
      .values([
        {
          user_id: userId,
          item_id: itemResults[0].id,
          is_equipped: true
        },
        {
          user_id: userId,
          item_id: itemResults[1].id,
          is_equipped: false
        }
      ])
      .returning()
      .execute();

    const inventory = await getUserInventory(userId);

    expect(inventory).toHaveLength(2);
    
    // Check first item
    const equippedItem = inventory.find(item => item.is_equipped);
    expect(equippedItem).toBeDefined();
    expect(equippedItem!.user_id).toEqual(userId);
    expect(equippedItem!.item_id).toEqual(itemResults[0].id);
    expect(equippedItem!.is_equipped).toBe(true);
    expect(equippedItem!.purchased_at).toBeInstanceOf(Date);

    // Check second item
    const unequippedItem = inventory.find(item => !item.is_equipped);
    expect(unequippedItem).toBeDefined();
    expect(unequippedItem!.user_id).toEqual(userId);
    expect(unequippedItem!.item_id).toEqual(itemResults[1].id);
    expect(unequippedItem!.is_equipped).toBe(false);
    expect(unequippedItem!.purchased_at).toBeInstanceOf(Date);
  });

  it('should only return inventory for specified user', async () => {
    // Create two users
    const userResults = await db.insert(usersTable)
      .values([
        {
          email: 'user1@example.com',
          username: 'user1',
          password_hash: 'hash1'
        },
        {
          email: 'user2@example.com',
          username: 'user2',
          password_hash: 'hash2'
        }
      ])
      .returning()
      .execute();

    const user1Id = userResults[0].id;
    const user2Id = userResults[1].id;

    // Create a shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Test Item',
        description: 'A test item',
        price: 100,
        category: 'avatar',
        rarity: 'common'
      })
      .returning()
      .execute();

    // Add item to both users' inventory
    await db.insert(userInventoryTable)
      .values([
        {
          user_id: user1Id,
          item_id: itemResult[0].id,
          is_equipped: true
        },
        {
          user_id: user2Id,
          item_id: itemResult[0].id,
          is_equipped: false
        }
      ])
      .execute();

    // Get inventory for user1
    const user1Inventory = await getUserInventory(user1Id);
    expect(user1Inventory).toHaveLength(1);
    expect(user1Inventory[0].user_id).toEqual(user1Id);
    expect(user1Inventory[0].is_equipped).toBe(true);

    // Get inventory for user2
    const user2Inventory = await getUserInventory(user2Id);
    expect(user2Inventory).toHaveLength(1);
    expect(user2Inventory[0].user_id).toEqual(user2Id);
    expect(user2Inventory[0].is_equipped).toBe(false);
  });
});
