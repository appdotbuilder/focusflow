
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, shopItemsTable, userInventoryTable } from '../db/schema';
import { type PurchaseItemInput } from '../schema';
import { purchaseShopItem } from '../handlers/purchase_shop_item';
import { eq, and } from 'drizzle-orm';

describe('purchaseShopItem', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should purchase an item successfully', async () => {
    // Create test user with sufficient points
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        total_points: 1000
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create test shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Test Avatar',
        description: 'A test avatar item',
        price: 500,
        category: 'avatar',
        rarity: 'common',
        is_available: true
      })
      .returning()
      .execute();
    const item = itemResult[0];

    const input: PurchaseItemInput = {
      user_id: user.id,
      item_id: item.id
    };

    const result = await purchaseShopItem(input);

    // Verify inventory record
    expect(result.user_id).toEqual(user.id);
    expect(result.item_id).toEqual(item.id);
    expect(result.is_equipped).toEqual(false);
    expect(result.id).toBeDefined();
    expect(result.purchased_at).toBeInstanceOf(Date);
  });

  it('should deduct points from user', async () => {
    // Create test user with sufficient points
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        total_points: 1000
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create test shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Test Theme',
        description: 'A test theme item',
        price: 300,
        category: 'theme',
        rarity: 'rare',
        is_available: true
      })
      .returning()
      .execute();
    const item = itemResult[0];

    const input: PurchaseItemInput = {
      user_id: user.id,
      item_id: item.id
    };

    await purchaseShopItem(input);

    // Check user points were deducted
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(updatedUsers[0].total_points).toEqual(700); // 1000 - 300
    expect(updatedUsers[0].updated_at).toBeInstanceOf(Date);
  });

  it('should add item to user inventory', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        total_points: 1000
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create test shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Test Boost',
        description: 'A test boost item',
        price: 200,
        category: 'boost',
        rarity: 'epic',
        is_available: true
      })
      .returning()
      .execute();
    const item = itemResult[0];

    const input: PurchaseItemInput = {
      user_id: user.id,
      item_id: item.id
    };

    await purchaseShopItem(input);

    // Verify item was added to inventory
    const inventory = await db.select()
      .from(userInventoryTable)
      .where(and(
        eq(userInventoryTable.user_id, user.id),
        eq(userInventoryTable.item_id, item.id)
      ))
      .execute();

    expect(inventory).toHaveLength(1);
    expect(inventory[0].user_id).toEqual(user.id);
    expect(inventory[0].item_id).toEqual(item.id);
    expect(inventory[0].is_equipped).toEqual(false);
    expect(inventory[0].purchased_at).toBeInstanceOf(Date);
  });

  it('should throw error for insufficient points', async () => {
    // Create test user with insufficient points
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        total_points: 100
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create expensive shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Expensive Item',
        description: 'A very expensive item',
        price: 500,
        category: 'decoration',
        rarity: 'legendary',
        is_available: true
      })
      .returning()
      .execute();
    const item = itemResult[0];

    const input: PurchaseItemInput = {
      user_id: user.id,
      item_id: item.id
    };

    await expect(purchaseShopItem(input)).rejects.toThrow(/insufficient points/i);
  });

  it('should throw error for non-existent user', async () => {
    // Create test shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Test Item',
        description: 'A test item',
        price: 100,
        category: 'avatar',
        rarity: 'common',
        is_available: true
      })
      .returning()
      .execute();
    const item = itemResult[0];

    const input: PurchaseItemInput = {
      user_id: 99999, // Non-existent user
      item_id: item.id
    };

    await expect(purchaseShopItem(input)).rejects.toThrow(/user not found/i);
  });

  it('should throw error for non-existent item', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        total_points: 1000
      })
      .returning()
      .execute();
    const user = userResult[0];

    const input: PurchaseItemInput = {
      user_id: user.id,
      item_id: 99999 // Non-existent item
    };

    await expect(purchaseShopItem(input)).rejects.toThrow(/item not found/i);
  });

  it('should throw error for unavailable item', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        total_points: 1000
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create unavailable shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Unavailable Item',
        description: 'An unavailable item',
        price: 100,
        category: 'avatar',
        rarity: 'common',
        is_available: false
      })
      .returning()
      .execute();
    const item = itemResult[0];

    const input: PurchaseItemInput = {
      user_id: user.id,
      item_id: item.id
    };

    await expect(purchaseShopItem(input)).rejects.toThrow(/not available for purchase/i);
  });

  it('should throw error for already owned item', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashedpassword',
        total_points: 1000
      })
      .returning()
      .execute();
    const user = userResult[0];

    // Create test shop item
    const itemResult = await db.insert(shopItemsTable)
      .values({
        name: 'Test Item',
        description: 'A test item',
        price: 100,
        category: 'avatar',
        rarity: 'common',
        is_available: true
      })
      .returning()
      .execute();
    const item = itemResult[0];

    // Add item to user inventory first
    await db.insert(userInventoryTable)
      .values({
        user_id: user.id,
        item_id: item.id,
        is_equipped: false
      })
      .execute();

    const input: PurchaseItemInput = {
      user_id: user.id,
      item_id: item.id
    };

    await expect(purchaseShopItem(input)).rejects.toThrow(/already owned/i);
  });
});
