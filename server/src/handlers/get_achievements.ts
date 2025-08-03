
import { type Achievement } from '../schema';

export async function getAchievements(): Promise<Achievement[]> {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is to fetch all available achievements
    // that users can earn through various study activities.
    return Promise.resolve([
        {
            id: 1,
            name: 'First Steps',
            description: 'Complete your first study session',
            icon: 'trophy',
            category: 'sessions',
            requirement_value: 1,
            points_reward: 10,
            rarity: 'common'
        },
        {
            id: 2,
            name: 'Time Master',
            description: 'Study for 10 hours total',
            icon: 'clock',
            category: 'time',
            requirement_value: 600,
            points_reward: 100,
            rarity: 'rare'
        },
        {
            id: 3,
            name: 'Streak Legend',
            description: 'Maintain a 30-day study streak',
            icon: 'fire',
            category: 'streak',
            requirement_value:  30,
            points_reward: 500,
            rarity: 'legendary'
        }
    ] as Achievement[]);
}
