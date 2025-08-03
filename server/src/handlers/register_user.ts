
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterInput, type User } from '../schema';
import { eq } from 'drizzle-orm';

export async function registerUser(input: RegisterInput): Promise<User> {
  try {
    // Check if user already exists with this email
    const existingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (existingUser.length > 0) {
      throw new Error('User with this email already exists');
    }

    // Check if username is already taken
    const existingUsername = await db.select()
      .from(usersTable)
      .where(eq(usersTable.username, input.username))
      .execute();

    if (existingUsername.length > 0) {
      throw new Error('Username is already taken');
    }

    // Hash the password (using a simple hash for now - in production use bcrypt)
    const password_hash = await Bun.password.hash(input.password);

    // Insert new user
    const result = await db.insert(usersTable)
      .values({
        email: input.email,
        username: input.username,
        password_hash: password_hash,
        total_points: 0,
        total_study_minutes: 0,
        streak_days: 0,
        current_streak: 0,
        avatar_url: null
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('User registration failed:', error);
    throw error;
  }
}
