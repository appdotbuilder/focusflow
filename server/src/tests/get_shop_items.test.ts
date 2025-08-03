
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { shopItemsTable } from '../db/schema';
import { getShopItems } from '../handlers/get_shop_items';

describe('getShopItems', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return all available shop items', async () => {
    // Create test shop items
    await db.insert(shopItemsTable).values([
      {
        name: 'Forest Theme',
        description: 'A calming forest background',
        price: 100,
        category: 'theme',
        rarity: 'common',
        is_available: true,
        image_url: '/themes/forest.jpg'
      },
      {
        name: 'Study Owl Avatar',
        description: 'Wise owl avatar',
        price: 50,
        category: 'avatar',
        rarity: 'common',
        is_available: true,
        image_url: '/avatars/owl.png'
      }
    ]).execute();

    const result = await getShopItems();

    expect(result).toHaveLength(2);
    expect(result[0].name).toEqual('Forest Theme');
    expect(result[0].price).toEqual(100);
    expect(result[0].category).toEqual('theme');
    expect(result[0].is_available).toBe(true);
    expect(result[1].name).toEqual('Study Owl Avatar');
    expect(result[1].price).toEqual(50);
    expect(result[1].category).toEqual('avatar');
  });

  it('should only return available items', async () => {
    // Create both available and unavailable items
    await db.insert(shopItemsTable).values([
      {
        name: 'Available Item',
        description: 'This item is available',
        price: 100,
        category: 'theme',
        rarity: 'common',
        is_available: true,
        image_url: null
      },
      {
        name: 'Unavailable Item',
        description: 'This item is not available',
        price: 200,
        category: 'avatar',
        rarity: 'rare',
        is_available: false,
        image_url: null
      }
    ]).execute();

    const result = await getShopItems();

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Available Item');
    expect(result[0].is_available).toBe(true);
  });

  it('should return empty array when no available items exist', async () => {
    // Create only unavailable items
    await db.insert(shopItemsTable).values([
      {
        name: 'Unavailable Item',
        description: 'Not available',
        price: 100,
        category: 'boost',
        rarity: 'common',
        is_available: false,
        image_url: null
      }
    ]).execute();

    const result = await getShopItems();

    expect(result).toHaveLength(0);
  });

  it('should handle items with all rarity levels', async () => {
    // Create items with different rarities
    await db.insert(shopItemsTable).values([
      {
        name: 'Common Item',
        description: 'Common rarity',
        price: 50,
        category: 'decoration',
        rarity: 'common',
        is_available: true,
        image_url: null
      },
      {
        name: 'Legendary Item',
        description: 'Legendary rarity',
        price: 1000,
        category: 'boost',
        rarity: 'legendary',
        is_available: true,
        image_url: null
      }
    ]).execute();

    const result = await getShopItems();

    expect(result).toHaveLength(2);
    
    const commonItem = result.find(item => item.name === 'Common Item');
    const legendaryItem = result.find(item => item.name === 'Legendary Item');
    
    expect(commonItem?.rarity).toEqual('common');
    expect(legendaryItem?.rarity).toEqual('legendary');
    expect(legendaryItem?.price).toEqual(1000);
  });
});
