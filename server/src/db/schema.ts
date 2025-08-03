
import { serial, text, pgTable, timestamp, integer, boolean, pgEnum, varchar } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const sessionTypeEnum = pgEnum('session_type', ['focus', 'short_break', 'long_break']);
export const roleEnum = pgEnum('role', ['owner', 'admin', 'member']);
export const activityTypeEnum = pgEnum('activity_type', ['started_session', 'completed_session', 'joined_group', 'earned_achievement']);
export const categoryEnum = pgEnum('category', ['time', 'streak', 'sessions', 'subjects', 'social']);
export const rarityEnum = pgEnum('rarity', ['common', 'rare', 'epic', 'legendary']);
export const itemCategoryEnum = pgEnum('item_category', ['avatar', 'theme', 'boost', 'decoration']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  username: varchar('username', { length: 50 }).notNull().unique(),
  password_hash: text('password_hash').notNull(),
  total_points: integer('total_points').notNull().default(0),
  total_study_minutes: integer('total_study_minutes').notNull().default(0),
  streak_days: integer('streak_days').notNull().default(0),
  current_streak: integer('current_streak').notNull().default(0),
  avatar_url: text('avatar_url'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull()
});

// Subjects table
export const subjectsTable = pgTable('subjects', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  color: varchar('color', { length: 7 }).notNull(),
  total_minutes: integer('total_minutes').notNull().default(0),
  session_count: integer('session_count').notNull().default(0),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Study sessions table
export const studySessionsTable = pgTable('study_sessions', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  subject_id: integer('subject_id').references(() => subjectsTable.id, { onDelete: 'set null' }),
  duration_minutes: integer('duration_minutes').notNull(),
  points_earned: integer('points_earned').notNull().default(0),
  session_type: sessionTypeEnum('session_type').notNull(),
  started_at: timestamp('started_at').defaultNow().notNull(),
  completed_at: timestamp('completed_at'),
  notes: text('notes')
});

// Study groups table
export const studyGroupsTable = pgTable('study_groups', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  owner_id: integer('owner_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  max_members: integer('max_members').notNull().default(10),
  is_public: boolean('is_public').notNull().default(true),
  invite_code: varchar('invite_code', { length: 10 }).notNull().unique(),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Group memberships table
export const groupMembershipsTable = pgTable('group_memberships', {
  id: serial('id').primaryKey(),
  group_id: integer('group_id').notNull().references(() => studyGroupsTable.id, { onDelete: 'cascade' }),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  role: roleEnum('role').notNull().default('member'),
  joined_at: timestamp('joined_at').defaultNow().notNull(),
  is_active: boolean('is_active').notNull().default(true)
});

// Group activities table
export const groupActivitiesTable = pgTable('group_activities', {
  id: serial('id').primaryKey(),
  group_id: integer('group_id').notNull().references(() => studyGroupsTable.id, { onDelete: 'cascade' }),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  activity_type: activityTypeEnum('activity_type').notNull(),
  data: text('data'),
  created_at: timestamp('created_at').defaultNow().notNull()
});

// Achievements table
export const achievementsTable = pgTable('achievements', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description').notNull(),
  icon: varchar('icon', { length: 50 }).notNull(),
  category: categoryEnum('category').notNull(),
  requirement_value: integer('requirement_value').notNull(),
  points_reward: integer('points_reward').notNull(),
  rarity: rarityEnum('rarity').notNull().default('common')
});

// User achievements table
export const userAchievementsTable = pgTable('user_achievements', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  achievement_id: integer('achievement_id').notNull().references(() => achievementsTable.id, { onDelete: 'cascade' }),
  earned_at: timestamp('earned_at').defaultNow().notNull(),
  progress: integer('progress').notNull().default(0)
});

// Shop items table
export const shopItemsTable = pgTable('shop_items', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  category: itemCategoryEnum('category').notNull(),
  rarity: rarityEnum('rarity').notNull().default('common'),
  is_available: boolean('is_available').notNull().default(true),
  image_url: text('image_url')
});

// User inventory table
export const userInventoryTable = pgTable('user_inventory', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id, { onDelete: 'cascade' }),
  item_id: integer('item_id').notNull().references(() => shopItemsTable.id, { onDelete: 'cascade' }),
  purchased_at: timestamp('purchased_at').defaultNow().notNull(),
  is_equipped: boolean('is_equipped').notNull().default(false)
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  subjects: many(subjectsTable),
  studySessions: many(studySessionsTable),
  ownedGroups: many(studyGroupsTable),
  groupMemberships: many(groupMembershipsTable),
  achievements: many(userAchievementsTable),
  inventory: many(userInventoryTable)
}));

export const subjectsRelations = relations(subjectsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [subjectsTable.user_id],
    references: [usersTable.id]
  }),
  studySessions: many(studySessionsTable)
}));

export const studySessionsRelations = relations(studySessionsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [studySessionsTable.user_id],
    references: [usersTable.id]
  }),
  subject: one(subjectsTable, {
    fields: [studySessionsTable.subject_id],
    references: [subjectsTable.id]
  })
}));

export const studyGroupsRelations = relations(studyGroupsTable, ({ one, many }) => ({
  owner: one(usersTable, {
    fields: [studyGroupsTable.owner_id],
    references: [usersTable.id]
  }),
  memberships: many(groupMembershipsTable),
  activities: many(groupActivitiesTable)
}));

export const groupMembershipsRelations = relations(groupMembershipsTable, ({ one }) => ({
  group: one(studyGroupsTable, {
    fields: [groupMembershipsTable.group_id],
    references: [studyGroupsTable.id]
  }),
  user: one(usersTable, {
    fields: [groupMembershipsTable.user_id],
    references: [usersTable.id]
  })
}));

export const groupActivitiesRelations = relations(groupActivitiesTable, ({ one }) => ({
  group: one(studyGroupsTable, {
    fields: [groupActivitiesTable.group_id],
    references: [studyGroupsTable.id]
  }),
  user: one(usersTable, {
    fields: [groupActivitiesTable.user_id],
    references: [usersTable.id]
  })
}));

export const userAchievementsRelations = relations(userAchievementsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [userAchievementsTable.user_id],
    references: [usersTable.id]
  }),
  achievement: one(achievementsTable, {
    fields: [userAchievementsTable.achievement_id],
    references: [achievementsTable.id]
  })
}));

export const userInventoryRelations = relations(userInventoryTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [userInventoryTable.user_id],
    references: [usersTable.id]
  }),
  item: one(shopItemsTable, {
    fields: [userInventoryTable.item_id],
    references: [shopItemsTable.id]
  })
}));

// Export all tables for relation queries
export const tables = {
  users: usersTable,
  subjects: subjectsTable,
  studySessions: studySessionsTable,
  studyGroups: studyGroupsTable,
  groupMemberships: groupMembershipsTable,
  groupActivities: groupActivitiesTable,
  achievements: achievementsTable,
  userAchievements: userAchievementsTable,
  shopItems: shopItemsTable,
  userInventory: userInventoryTable
};
