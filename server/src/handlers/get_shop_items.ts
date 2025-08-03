
import { type ShopItem } from '../schema';

export async function getShopItems(): Promise<ShopItem[]> {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is to fetch all available shop items
    // that users can purchase with their earned points.
    return Promise.resolve([
        {
            id: 1,
            name: 'Forest Theme',
            description: 'A calming forest background for your timer',
            price: 100,
            category: 'theme',
            rarity: 'common',
            is_available: true,
            image_url: '/themes/forest.jpg'
        },
        {
            id: 2,
            name: 'Study Owl Avatar',
            description: 'Wise owl avatar for your profile',
            price: 50,
            category: 'avatar',
            rarity: 'common',
            is_available: true,
            image_url: '/avatars/owl.png'
        },
        {
            id: 3,
            name: 'Focus Boost',
            description: 'Double points for next 5 sessions',
            price: 200,
            category: 'boost',
            rarity: 'rare',
            is_available: true,
            image_url: null
        }
    ] as ShopItem[]);
}
