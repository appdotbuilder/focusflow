
import { z } from 'zod';

// User schema
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  username: z.string(),
  password_hash: z.string(),
  total_points: z.number().int(),
  total_study_minutes: z.number().int(),
  streak_days: z.number().int(),
  current_streak: z.number().int(),
  avatar_url: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Authentication schemas
export const registerInputSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3).max(50),
  password: z.string().min(6)
});

export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

export type LoginInput = z.infer<typeof loginInputSchema>;

// Subject schema
export const subjectSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  color: z.string(),
  total_minutes: z.number().int(),
  session_count: z.number().int(),
  created_at: z.coerce.date()
});

export type Subject = z.infer<typeof subjectSchema>;

export const createSubjectInputSchema = z.object({
  user_id: z.number(),
  name: z.string().min(1).max(100),
  color: z.string().regex(/^#[0-9A-F]{6}$/i)
});

export type CreateSubjectInput = z.infer<typeof createSubjectInputSchema>;

// Study session schema
export const studySessionSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  subject_id: z.number().nullable(),
  duration_minutes: z.number().int(),
  points_earned: z.number().int(),
  session_type: z.enum(['focus', 'short_break', 'long_break']),
  started_at: z.coerce.date(),
  completed_at: z.coerce.date().nullable(),
  notes: z.string().nullable()
});

export type StudySession = z.infer<typeof studySessionSchema>;

export const createStudySessionInputSchema = z.object({
  user_id: z.number(),
  subject_id: z.number().optional(),
  duration_minutes: z.number().int().positive(),
  session_type: z.enum(['focus', 'short_break', 'long_break']),
  notes: z.string().optional()
});

export type CreateStudySessionInput = z.infer<typeof createStudySessionInputSchema>;

export const completeStudySessionInputSchema = z.object({
  session_id: z.number(),
  actual_duration_minutes: z.number().int().positive()
});

export type CompleteStudySessionInput = z.infer<typeof completeStudySessionInputSchema>;

// Study group schema
export const studyGroupSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  owner_id: z.number(),
  max_members: z.number().int(),
  is_public: z.boolean(),
  invite_code: z.string(),
  created_at: z.coerce.date()
});

export type StudyGroup = z.infer<typeof studyGroupSchema>;

export const createStudyGroupInputSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
  owner_id: z.number(),
  max_members: z.number().int().min(2).max(50),
  is_public: z.boolean()
});

export type CreateStudyGroupInput = z.infer<typeof createStudyGroupInputSchema>;

// Group membership schema
export const groupMembershipSchema = z.object({
  id: z.number(),
  group_id: z.number(),
  user_id: z.number(),
  role: z.enum(['owner', 'admin', 'member']),
  joined_at: z.coerce.date(),
  is_active: z.boolean()
});

export type GroupMembership = z.infer<typeof groupMembershipSchema>;

export const joinGroupInputSchema = z.object({
  user_id: z.number(),
  group_id: z.number().optional(),
  invite_code: z.string().optional()
});

export type JoinGroupInput = z.infer<typeof joinGroupInputSchema>;

// Group activity schema
export const groupActivitySchema = z.object({
  id: z.number(),
  group_id: z.number(),
  user_id: z.number(),
  activity_type: z.enum(['started_session', 'completed_session', 'joined_group', 'earned_achievement']),
  data: z.string().nullable(),
  created_at: z.coerce.date()
});

export type GroupActivity = z.infer<typeof groupActivitySchema>;

// Achievement schema
export const achievementSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  icon: z.string(),
  category: z.enum(['time', 'streak', 'sessions', 'subjects', 'social']),
  requirement_value: z.number().int(),
  points_reward: z.number().int(),
  rarity: z.enum(['common', 'rare', 'epic', 'legendary'])
});

export type Achievement = z.infer<typeof achievementSchema>;

// User achievement schema
export const userAchievementSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  achievement_id: z.number(),
  earned_at: z.coerce.date(),
  progress: z.number().int()
});

export type UserAchievement = z.infer<typeof userAchievementSchema>;

// Shop item schema
export const shopItemSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  price: z.number().int(),
  category: z.enum(['avatar', 'theme', 'boost', 'decoration']),
  rarity: z.enum(['common', 'rare', 'epic', 'legendary']),
  is_available: z.boolean(),
  image_url: z.string().nullable()
});

export type ShopItem = z.infer<typeof shopItemSchema>;

// User inventory schema
export const userInventorySchema = z.object({
  id: z.number(),
  user_id: z.number(),
  item_id: z.number(),
  purchased_at: z.coerce.date(),
  is_equipped: z.boolean()
});

export type UserInventory = z.infer<typeof userInventorySchema>;

export const purchaseItemInputSchema = z.object({
  user_id: z.number(),
  item_id: z.number()
});

export type PurchaseItemInput = z.infer<typeof purchaseItemInputSchema>;

// Analytics schemas
export const getAnalyticsInputSchema = z.object({
  user_id: z.number(),
  start_date: z.coerce.date(),
  end_date: z.coerce.date()
});

export type GetAnalyticsInput = z.infer<typeof getAnalyticsInputSchema>;

export const analyticsDataSchema = z.object({
  total_study_time: z.number().int(),
  session_count: z.number().int(),
  average_session_length: z.number(),
  subjects_studied: z.number().int(),
  points_earned: z.number().int(),
  streak_maintained: z.boolean(),
  daily_breakdown: z.array(z.object({
    date: z.string(),
    minutes: z.number().int(),
    sessions: z.number().int()
  })),
  subject_breakdown: z.array(z.object({
    subject_name: z.string(),
    minutes: z.number().int(),
    percentage: z.number()
  }))
});

export type AnalyticsData = z.infer<typeof analyticsDataSchema>;
