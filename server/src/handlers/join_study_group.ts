
import { db } from '../db';
import { studyGroupsTable, groupMembershipsTable } from '../db/schema';
import { type JoinGroupInput, type GroupMembership } from '../schema';
import { eq, and, count } from 'drizzle-orm';

export async function joinStudyGroup(input: JoinGroupInput): Promise<GroupMembership> {
  try {
    // Resolve group_id from invite_code if needed
    let groupId = input.group_id;
    
    if (!groupId && input.invite_code) {
      const groups = await db.select({ id: studyGroupsTable.id })
        .from(studyGroupsTable)
        .where(eq(studyGroupsTable.invite_code, input.invite_code))
        .execute();
      
      if (groups.length === 0) {
        throw new Error('Invalid invite code');
      }
      
      groupId = groups[0].id;
    }
    
    if (!groupId) {
      throw new Error('Either group_id or invite_code must be provided');
    }

    // Verify group exists
    const groups = await db.select()
      .from(studyGroupsTable)
      .where(eq(studyGroupsTable.id, groupId))
      .execute();

    if (groups.length === 0) {
      throw new Error('Study group not found');
    }

    const group = groups[0];

    // Check if user is already a member
    const existingMemberships = await db.select()
      .from(groupMembershipsTable)
      .where(
        and(
          eq(groupMembershipsTable.group_id, groupId),
          eq(groupMembershipsTable.user_id, input.user_id),
          eq(groupMembershipsTable.is_active, true)
        )
      )
      .execute();

    if (existingMemberships.length > 0) {
      throw new Error('User is already a member of this group');
    }

    // Check group capacity
    const memberCountResult = await db.select({ count: count() })
      .from(groupMembershipsTable)
      .where(
        and(
          eq(groupMembershipsTable.group_id, groupId),
          eq(groupMembershipsTable.is_active, true)
        )
      )
      .execute();

    const currentMemberCount = memberCountResult[0].count;
    
    if (currentMemberCount >= group.max_members) {
      throw new Error('Study group is at maximum capacity');
    }

    // Create membership record
    const result = await db.insert(groupMembershipsTable)
      .values({
        group_id: groupId,
        user_id: input.user_id,
        role: 'member',
        is_active: true
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Join study group failed:', error);
    throw error;
  }
}
