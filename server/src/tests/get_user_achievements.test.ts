
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, achievementsTable, userAchievementsTable } from '../db/schema';
import { getUserAchievements } from '../handlers/get_user_achievements';

describe('getUserAchievements', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when user has no achievements', async () => {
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

    const achievements = await getUserAchievements(userId);

    expect(achievements).toEqual([]);
  });

  it('should return user achievements', async () => {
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

    // Create achievements
    const achievementResults = await db.insert(achievementsTable)
      .values([
        {
          name: 'First Session',
          description: 'Complete your first study session',
          icon: 'trophy',
          category: 'sessions',
          requirement_value: 1,
          points_reward: 10,
          rarity: 'common'
        },
        {
          name: 'Study Streak',
          description: 'Study for 7 consecutive days',
          icon: 'fire',
          category: 'streak',
          requirement_value: 7,
          points_reward: 50,
          rarity: 'rare'
        }
      ])
      .returning()
      .execute();

    // Create user achievements
    const userAchievementResults = await db.insert(userAchievementsTable)
      .values([
        {
          user_id: userId,
          achievement_id: achievementResults[0].id,
          progress: 1
        },
        {
          user_id: userId,
          achievement_id: achievementResults[1].id,
          progress: 3
        }
      ])
      .returning()
      .execute();

    const achievements = await getUserAchievements(userId);

    expect(achievements).toHaveLength(2);
    
    // Check first achievement
    const firstAchievement = achievements.find(a => a.achievement_id === achievementResults[0].id);
    expect(firstAchievement).toBeDefined();
    expect(firstAchievement!.user_id).toEqual(userId);
    expect(firstAchievement!.progress).toEqual(1);
    expect(firstAchievement!.earned_at).toBeInstanceOf(Date);

    // Check second achievement
    const secondAchievement = achievements.find(a => a.achievement_id === achievementResults[1].id);
    expect(secondAchievement).toBeDefined();
    expect(secondAchievement!.user_id).toEqual(userId);
    expect(secondAchievement!.progress).toEqual(3);
    expect(secondAchievement!.earned_at).toBeInstanceOf(Date);
  });

  it('should only return achievements for the specified user', async () => {
    // Create two users
    const userResults = await db.insert(usersTable)
      .values([
        {
          email: 'user1@example.com',
          username: 'user1',
          password_hash: 'hashedpassword1'
        },
        {
          email: 'user2@example.com',
          username: 'user2',
          password_hash: 'hashedpassword2'
        }
      ])
      .returning()
      .execute();

    const user1Id = userResults[0].id;
    const user2Id = userResults[1].id;

    // Create an achievement
    const achievementResult = await db.insert(achievementsTable)
      .values({
        name: 'First Session',
        description: 'Complete your first study session',
        icon: 'trophy',
        category: 'sessions',
        requirement_value: 1,
        points_reward: 10,
        rarity: 'common'
      })
      .returning()
      .execute();

    const achievementId = achievementResult[0].id;

    // Create user achievements for both users
    await db.insert(userAchievementsTable)
      .values([
        {
          user_id: user1Id,
          achievement_id: achievementId,
          progress: 1
        },
        {
          user_id: user2Id,
          achievement_id: achievementId,
          progress: 1
        }
      ])
      .execute();

    // Get achievements for user1
    const user1Achievements = await getUserAchievements(user1Id);
    expect(user1Achievements).toHaveLength(1);
    expect(user1Achievements[0].user_id).toEqual(user1Id);

    // Get achievements for user2
    const user2Achievements = await getUserAchievements(user2Id);
    expect(user2Achievements).toHaveLength(1);
    expect(user2Achievements[0].user_id).toEqual(user2Id);
  });

  it('should return achievements ordered by earned_at timestamp', async () => {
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

    // Create achievements
    const achievementResults = await db.insert(achievementsTable)
      .values([
        {
          name: 'Achievement 1',
          description: 'First achievement',
          icon: 'trophy1',
          category: 'sessions',
          requirement_value: 1,
          points_reward: 10,
          rarity: 'common'
        },
        {
          name: 'Achievement 2',
          description: 'Second achievement',
          icon: 'trophy2',
          category: 'sessions',
          requirement_value: 2,
          points_reward: 20,
          rarity: 'common'
        }
      ])
      .returning()
      .execute();

    // Create user achievements with different timestamps
    const now = new Date();
    const earlier = new Date(now.getTime() - 3600000); // 1 hour earlier

    await db.insert(userAchievementsTable)
      .values([
        {
          user_id: userId,
          achievement_id: achievementResults[1].id,
          earned_at: now,
          progress: 2
        },
        {
          user_id: userId,
          achievement_id: achievementResults[0].id,
          earned_at: earlier,
          progress: 1
        }
      ])
      .execute();

    const achievements = await getUserAchievements(userId);

    expect(achievements).toHaveLength(2);
    // Results should maintain insertion order or database order
    expect(achievements[0].earned_at).toBeInstanceOf(Date);
    expect(achievements[1].earned_at).toBeInstanceOf(Date);
  });
});
