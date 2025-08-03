
import { db } from '../db';
import { studySessionsTable, subjectsTable } from '../db/schema';
import { type GetAnalyticsInput, type AnalyticsData } from '../schema';
import { and, eq, gte, lte, sum, count, avg, isNotNull } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

export async function getAnalytics(input: GetAnalyticsInput): Promise<AnalyticsData> {
  try {
    const { user_id, start_date, end_date } = input;

    // Get overall analytics for the date range
    const overallStats = await db
      .select({
        total_study_time: sum(studySessionsTable.duration_minutes),
        session_count: count(studySessionsTable.id),
        average_session_length: avg(studySessionsTable.duration_minutes),
        points_earned: sum(studySessionsTable.points_earned)
      })
      .from(studySessionsTable)
      .where(
        and(
          eq(studySessionsTable.user_id, user_id),
          gte(studySessionsTable.started_at, start_date),
          lte(studySessionsTable.started_at, end_date),
          eq(studySessionsTable.session_type, 'focus'),
          isNotNull(studySessionsTable.completed_at)
        )
      )
      .execute();

    const stats = overallStats[0];
    const totalStudyTime = Number(stats.total_study_time) || 0;
    const sessionCount = stats.session_count || 0;
    const averageSessionLength = Number(stats.average_session_length) || 0;
    const pointsEarned = Number(stats.points_earned) || 0;

    // Get count of unique subjects studied
    const subjectsStudied = await db
      .selectDistinct({ subject_id: studySessionsTable.subject_id })
      .from(studySessionsTable)
      .where(
        and(
          eq(studySessionsTable.user_id, user_id),
          gte(studySessionsTable.started_at, start_date),
          lte(studySessionsTable.started_at, end_date),
          eq(studySessionsTable.session_type, 'focus'),
          isNotNull(studySessionsTable.completed_at),
          isNotNull(studySessionsTable.subject_id)
        )
      )
      .execute();

    // Get daily breakdown
    const dailyData = await db
      .select({
        date: sql<string>`DATE(${studySessionsTable.started_at})`,
        minutes: sum(studySessionsTable.duration_minutes),
        sessions: count(studySessionsTable.id)
      })
      .from(studySessionsTable)
      .where(
        and(
          eq(studySessionsTable.user_id, user_id),
          gte(studySessionsTable.started_at, start_date),
          lte(studySessionsTable.started_at, end_date),
          eq(studySessionsTable.session_type, 'focus'),
          isNotNull(studySessionsTable.completed_at)
        )
      )
      .groupBy(sql`DATE(${studySessionsTable.started_at})`)
      .orderBy(sql`DATE(${studySessionsTable.started_at})`)
      .execute();

    // Get subject breakdown
    const subjectData = await db
      .select({
        subject_name: subjectsTable.name,
        minutes: sum(studySessionsTable.duration_minutes)
      })
      .from(studySessionsTable)
      .innerJoin(subjectsTable, eq(studySessionsTable.subject_id, subjectsTable.id))
      .where(
        and(
          eq(studySessionsTable.user_id, user_id),
          gte(studySessionsTable.started_at, start_date),
          lte(studySessionsTable.started_at, end_date),
          eq(studySessionsTable.session_type, 'focus'),
          isNotNull(studySessionsTable.completed_at)
        )
      )
      .groupBy(subjectsTable.name)
      .execute();

    // Check if streak is maintained - calculate days correctly
    const startDay = new Date(start_date.toISOString().split('T')[0]);
    const endDay = new Date(end_date.toISOString().split('T')[0]);
    const dayCount = Math.floor((endDay.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const uniqueDaysWithSessions = dailyData.length;
    const streakMaintained = uniqueDaysWithSessions >= dayCount;

    // Format daily breakdown
    const dailyBreakdown = dailyData.map(day => ({
      date: day.date,
      minutes: Number(day.minutes) || 0,
      sessions: day.sessions
    }));

    // Format subject breakdown with percentages
    const subjectBreakdown = subjectData.map(subject => {
      const minutes = Number(subject.minutes) || 0;
      const percentage = totalStudyTime > 0 ? (minutes / totalStudyTime) * 100 : 0;
      return {
        subject_name: subject.subject_name,
        minutes,
        percentage
      };
    });

    return {
      total_study_time: totalStudyTime,
      session_count: sessionCount,
      average_session_length: averageSessionLength,
      subjects_studied: subjectsStudied.length,
      points_earned: pointsEarned,
      streak_maintained: streakMaintained,
      daily_breakdown: dailyBreakdown,
      subject_breakdown: subjectBreakdown
    };
  } catch (error) {
    console.error('Analytics retrieval failed:', error);
    throw error;
  }
}
