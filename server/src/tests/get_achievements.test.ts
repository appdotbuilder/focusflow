
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { achievementsTable } from '../db/schema';
import { getAchievements } from '../handlers/get_achievements';

describe('getAchievements', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no achievements exist', async () => {
    const result = await getAchievements();
    
    expect(result).toEqual([]);
  });

  it('should return all achievements', async () => {
    // Create test achievements
    await db.insert(achievementsTable).values([
      {
        name: 'First Steps',
        description: 'Complete your first study session',
        icon: 'trophy',
        category: 'sessions',
        requirement_value: 1,
        points_reward: 10,
        rarity: 'common'
      },
      {
        name: 'Time Master',
        description: 'Study for 10 hours total',
        icon: 'clock',
        category: 'time',
        requirement_value: 600,
        points_reward: 100,
        rarity: 'rare'
      },
      {
        name: 'Streak Legend',
        description: 'Maintain a 30-day study streak',
        icon: 'fire',
        category: 'streak',
        requirement_value: 30,
        points_reward: 500,
        rarity: 'legendary'
      }
    ]).execute();

    const result = await getAchievements();

    expect(result).toHaveLength(3);
    
    // Verify first achievement
    const firstSteps = result.find(a => a.name === 'First Steps');
    expect(firstSteps).toBeDefined();
    expect(firstSteps?.description).toEqual('Complete your first study session');
    expect(firstSteps?.icon).toEqual('trophy');
    expect(firstSteps?.category).toEqual('sessions');
    expect(firstSteps?.requirement_value).toEqual(1);
    expect(firstSteps?.points_reward).toEqual(10);
    expect(firstSteps?.rarity).toEqual('common');
    expect(firstSteps?.id).toBeDefined();

    // Verify time master achievement
    const timeMaster = result.find(a => a.name === 'Time Master');
    expect(timeMaster).toBeDefined();
    expect(timeMaster?.category).toEqual('time');
    expect(timeMaster?.requirement_value).toEqual(600);
    expect(timeMaster?.rarity).toEqual('rare');

    // Verify streak legend achievement
    const streakLegend = result.find(a => a.name === 'Streak Legend');
    expect(streakLegend).toBeDefined();
    expect(streakLegend?.category).toEqual('streak');
    expect(streakLegend?.rarity).toEqual('legendary');
  });

  it('should return achievements with correct data types', async () => {
    await db.insert(achievementsTable).values({
      name: 'Test Achievement',
      description: 'A test achievement',
      icon: 'star',
      category: 'sessions',
      requirement_value: 5,
      points_reward: 50,
      rarity: 'epic'
    }).execute();

    const result = await getAchievements();

    expect(result).toHaveLength(1);
    const achievement = result[0];
    
    expect(typeof achievement.id).toBe('number');
    expect(typeof achievement.name).toBe('string');
    expect(typeof achievement.description).toBe('string');
    expect(typeof achievement.icon).toBe('string');
    expect(typeof achievement.category).toBe('string');
    expect(typeof achievement.requirement_value).toBe('number');
    expect(typeof achievement.points_reward).toBe('number');
    expect(typeof achievement.rarity).toBe('string');
  });
});
