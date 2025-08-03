
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, studyGroupsTable, groupActivitiesTable } from '../db/schema';
import { getGroupActivities } from '../handlers/get_group_activities';

describe('getGroupActivities', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return activities for a specific group', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashed_password'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test group
    const groupResult = await db.insert(studyGroupsTable)
      .values({
        name: 'Test Group',
        owner_id: userId,
        invite_code: 'TESTCODE1'
      })
      .returning()
      .execute();
    const groupId = groupResult[0].id;

    // Create test activities
    await db.insert(groupActivitiesTable)
      .values([
        {
          group_id: groupId,
          user_id: userId,
          activity_type: 'completed_session',
          data: JSON.stringify({ duration: 25, subject: 'Math' })
        },
        {
          group_id: groupId,
          user_id: userId,
          activity_type: 'started_session',
          data: JSON.stringify({ subject: 'Science' })
        }
      ])
      .execute();

    const activities = await getGroupActivities(groupId);

    expect(activities).toHaveLength(2);
    expect(activities[0].group_id).toEqual(groupId);
    expect(activities[0].user_id).toEqual(userId);
    expect(activities[0].activity_type).toEqual('completed_session');
    expect(activities[0].data).toEqual(JSON.stringify({ duration: 25, subject: 'Math' }));
    expect(activities[0].created_at).toBeInstanceOf(Date);
  });

  it('should return activities in descending order by created_at', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashed_password'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test group
    const groupResult = await db.insert(studyGroupsTable)
      .values({
        name: 'Test Group',
        owner_id: userId,
        invite_code: 'TESTCODE2'
      })
      .returning()
      .execute();
    const groupId = groupResult[0].id;

    // Create activities with specific timestamps
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    await db.insert(groupActivitiesTable)
      .values([
        {
          group_id: groupId,
          user_id: userId,
          activity_type: 'started_session',
          data: 'oldest',
          created_at: twoHoursAgo
        },
        {
          group_id: groupId,
          user_id: userId,
          activity_type: 'completed_session',
          data: 'newest',
          created_at: now
        },
        {
          group_id: groupId,
          user_id: userId,
          activity_type: 'joined_group',
          data: 'middle',
          created_at: oneHourAgo
        }
      ])
      .execute();

    const activities = await getGroupActivities(groupId);

    expect(activities).toHaveLength(3);
    expect(activities[0].data).toEqual('newest');
    expect(activities[1].data).toEqual('middle');
    expect(activities[2].data).toEqual('oldest');
  });

  it('should respect the limit parameter', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashed_password'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test group
    const groupResult = await db.insert(studyGroupsTable)
      .values({
        name: 'Test Group',
        owner_id: userId,
        invite_code: 'TESTCODE3'
      })
      .returning()
      .execute();
    const groupId = groupResult[0].id;

    // Create 5 test activities
    const activities = Array.from({ length: 5 }, (_, i) => ({
      group_id: groupId,
      user_id: userId,
      activity_type: 'started_session' as const,
      data: `activity_${i}`
    }));

    await db.insert(groupActivitiesTable)
      .values(activities)
      .execute();

    const result = await getGroupActivities(groupId, 3);

    expect(result).toHaveLength(3);
  });

  it('should return empty array for non-existent group', async () => {
    const activities = await getGroupActivities(999);

    expect(activities).toHaveLength(0);
  });

  it('should only return activities for the specified group', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        username: 'testuser',
        password_hash: 'hashed_password'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create two test groups
    const group1Result = await db.insert(studyGroupsTable)
      .values({
        name: 'Group 1',
        owner_id: userId,
        invite_code: 'TESTCODE4'
      })
      .returning()
      .execute();
    const group1Id = group1Result[0].id;

    const group2Result = await db.insert(studyGroupsTable)
      .values({
        name: 'Group 2',
        owner_id: userId,
        invite_code: 'TESTCODE5'
      })
      .returning()
      .execute();
    const group2Id = group2Result[0].id;

    // Create activities for both groups
    await db.insert(groupActivitiesTable)
      .values([
        {
          group_id: group1Id,
          user_id: userId,
          activity_type: 'started_session',
          data: 'group1_activity'
        },
        {
          group_id: group2Id,
          user_id: userId,
          activity_type: 'completed_session',
          data: 'group2_activity'
        }
      ])
      .execute();

    const group1Activities = await getGroupActivities(group1Id);
    const group2Activities = await getGroupActivities(group2Id);

    expect(group1Activities).toHaveLength(1);
    expect(group1Activities[0].data).toEqual('group1_activity');
    expect(group1Activities[0].group_id).toEqual(group1Id);

    expect(group2Activities).toHaveLength(1);
    expect(group2Activities[0].data).toEqual('group2_activity');
    expect(group2Activities[0].group_id).toEqual(group2Id);
  });
});
