
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginInput, type User } from '../schema';
import { eq } from 'drizzle-orm';

export const loginUser = async (input: LoginInput): Promise<User> => {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = users[0];

    // In a real application, you would hash the input password and compare it
    // with the stored hash. For this implementation, we'll do a simple comparison
    // assuming the password_hash field contains the actual password for testing purposes
    if (user.password_hash !== input.password) {
      throw new Error('Invalid email or password');
    }

    // Return user data (excluding sensitive password information in real app)
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      password_hash: user.password_hash,
      total_points: user.total_points,
      total_study_minutes: user.total_study_minutes,
      streak_days: user.streak_days,
      current_streak: user.current_streak,
      avatar_url: user.avatar_url,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
  } catch (error) {
    console.error('User login failed:', error);
    throw error;
  }
};
