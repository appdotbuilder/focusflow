
import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import { 
  registerInputSchema, 
  loginInputSchema,
  createSubjectInputSchema,
  createStudySessionInputSchema,
  completeStudySessionInputSchema,
  createStudyGroupInputSchema,
  joinGroupInputSchema,
  purchaseItemInputSchema,
  getAnalyticsInputSchema
} from './schema';

// Import handlers
import { registerUser } from './handlers/register_user';
import { loginUser } from './handlers/login_user';
import { getUserProfile } from './handlers/get_user_profile';
import { createSubject } from './handlers/create_subject';
import { getUserSubjects } from './handlers/get_user_subjects';
import { startStudySession } from './handlers/start_study_session';
import { completeStudySession } from './handlers/complete_study_session';
import { getUserSessions } from './handlers/get_user_sessions';
import { createStudyGroup } from './handlers/create_study_group';
import { joinStudyGroup } from './handlers/join_study_group';
import { getGroupActivities } from './handlers/get_group_activities';
import { getUserGroups } from './handlers/get_user_groups';
import { getAchievements } from './handlers/get_achievements';
import { getUserAchievements } from './handlers/get_user_achievements';
import { getShopItems } from './handlers/get_shop_items';
import { purchaseShopItem } from './handlers/purchase_shop_item';
import { getUserInventory } from './handlers/get_user_inventory';
import { getAnalytics } from './handlers/get_analytics';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  register: publicProcedure
    .input(registerInputSchema)
    .mutation(({ input }) => registerUser(input)),
  
  login: publicProcedure
    .input(loginInputSchema)
    .mutation(({ input }) => loginUser(input)),

  getUserProfile: publicProcedure
    .input(z.number())
    .query(({ input }) => getUserProfile(input)),

  // Subject management routes
  createSubject: publicProcedure
    .input(createSubjectInputSchema)
    .mutation(({ input }) => createSubject(input)),

  getUserSubjects: publicProcedure
    .input(z.number())
    .query(({ input }) => getUserSubjects(input)),

  // Study session routes
  startStudySession: publicProcedure
    .input(createStudySessionInputSchema)
    .mutation(({ input }) => startStudySession(input)),

  completeStudySession: publicProcedure
    .input(completeStudySessionInputSchema)
    .mutation(({ input }) => completeStudySession(input)),

  getUserSessions: publicProcedure
    .input(z.object({ userId: z.number(), limit: z.number().optional() }))
    .query(({ input }) => getUserSessions(input.userId, input.limit)),

  // Study group routes
  createStudyGroup: publicProcedure
    .input(createStudyGroupInputSchema)
    .mutation(({ input }) => createStudyGroup(input)),

  joinStudyGroup: publicProcedure
    .input(joinGroupInputSchema)
    .mutation(({ input }) => joinStudyGroup(input)),

  getGroupActivities: publicProcedure
    .input(z.object({ groupId: z.number(), limit: z.number().optional() }))
    .query(({ input }) => getGroupActivities(input.groupId, input.limit)),

  getUserGroups: publicProcedure
    .input(z.number())
    .query(({ input }) => getUserGroups(input)),

  // Achievement routes
  getAchievements: publicProcedure
    .query(() => getAchievements()),

  getUserAchievements: publicProcedure
    .input(z.number())
    .query(({ input }) => getUserAchievements(input)),

  // Shop routes
  getShopItems: publicProcedure
    .query(() => getShopItems()),

  purchaseShopItem: publicProcedure
    .input(purchaseItemInputSchema)
    .mutation(({ input }) => purchaseShopItem(input)),

  getUserInventory: publicProcedure
    .input(z.number())
    .query(({ input }) => getUserInventory(input)),

  // Analytics routes
  getAnalytics: publicProcedure
    .input(getAnalyticsInputSchema)
    .query(({ input }) => getAnalytics(input))
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`Study Timer TRPC server listening at port: ${port}`);
}

start();
