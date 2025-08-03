
import { db } from '../db';
import { studyGroupsTable, groupMembershipsTable } from '../db/schema';
import { type StudyGroup } from '../schema';
import { eq, or } from 'drizzle-orm';

export async function getUserGroups(userId: number): Promise<StudyGroup[]> {
  try {
    // Get groups where user is owner OR a member
    const results = await db.select({
      id: studyGroupsTable.id,
      name: studyGroupsTable.name,
      description: studyGroupsTable.description,
      owner_id: studyGroupsTable.owner_id,
      max_members: studyGroupsTable.max_members,
      is_public: studyGroupsTable.is_public,
      invite_code: studyGroupsTable.invite_code,
      created_at: studyGroupsTable.created_at
    })
    .from(studyGroupsTable)
    .leftJoin(groupMembershipsTable, eq(studyGroupsTable.id, groupMembershipsTable.group_id))
    .where(
      or(
        eq(studyGroupsTable.owner_id, userId),
        eq(groupMembershipsTable.user_id, userId)
      )
    )
    .execute();

    // Remove duplicates and return as StudyGroup[]
    const uniqueGroups = new Map<number, StudyGroup>();
    
    results.forEach(result => {
      if (!uniqueGroups.has(result.id)) {
        uniqueGroups.set(result.id, {
          id: result.id,
          name: result.name,
          description: result.description,
          owner_id: result.owner_id,
          max_members: result.max_members,
          is_public: result.is_public,
          invite_code: result.invite_code,
          created_at: result.created_at
        });
      }
    });

    return Array.from(uniqueGroups.values());
  } catch (error) {
    console.error('Failed to get user groups:', error);
    throw error;
  }
}
