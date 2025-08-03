
import { db } from '../db';
import { studyGroupsTable, groupMembershipsTable } from '../db/schema';
import { type CreateStudyGroupInput, type StudyGroup } from '../schema';

export const createStudyGroup = async (input: CreateStudyGroupInput): Promise<StudyGroup> => {
  try {
    // Generate unique 6-character invite code
    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    // Create the study group
    const groupResult = await db.insert(studyGroupsTable)
      .values({
        name: input.name,
        description: input.description || null,
        owner_id: input.owner_id,
        max_members: input.max_members,
        is_public: input.is_public,
        invite_code: inviteCode
      })
      .returning()
      .execute();

    const studyGroup = groupResult[0];

    // Add the creator as owner member
    await db.insert(groupMembershipsTable)
      .values({
        group_id: studyGroup.id,
        user_id: input.owner_id,
        role: 'owner',
        is_active: true
      })
      .execute();

    return studyGroup;
  } catch (error) {
    console.error('Study group creation failed:', error);
    throw error;
  }
};
