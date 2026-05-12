import { getDocs, query, where } from 'firebase/firestore';
import { usersCol, groupsCol } from './firestore';
import type { UserProfile, Group } from '@/types';

export interface ScoredUser extends UserProfile {
  score: number;
  matchReasons: string[];
}

function getDormBuilding(dormFloor: string): string {
  return dormFloor.split('–')[0].trim();
}

export async function getRecommendedUsers(
  currentUser: UserProfile,
  followingUids: Set<string>,
): Promise<ScoredUser[]> {
  const [usersSnap, groupsSnap] = await Promise.all([
    getDocs(query(usersCol, where('university', '==', currentUser.university))),
    getDocs(query(groupsCol, where('universityId', '==', currentUser.university))),
  ]);

  const allUsers = usersSnap.docs.map((d) => d.data() as UserProfile);
  const allGroups = groupsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Group));

  const myGroupIds = new Set(
    allGroups.filter((g) => g.members.includes(currentUser.uid)).map((g) => g.id!),
  );
  const groupById = new Map(allGroups.map((g) => [g.id!, g]));
  const myDormBuilding = getDormBuilding(currentUser.dormFloor);
  const myInterests = new Set(currentUser.interests ?? []);

  const scored: ScoredUser[] = [];

  for (const user of allUsers) {
    if (user.uid === currentUser.uid) continue;
    if (followingUids.has(user.uid)) continue;

    let score = 0;
    const reasons: string[] = [];

    if (user.major === currentUser.major) {
      score += 40;
      reasons.push('Same major');
    }

    const theirBuilding = getDormBuilding(user.dormFloor);
    if (theirBuilding && myDormBuilding && theirBuilding === myDormBuilding) {
      score += 30;
      reasons.push('Same dorm');
    }

    if (user.graduationYear && user.graduationYear === currentUser.graduationYear) {
      score += 15;
      reasons.push(`Class of ${user.graduationYear}`);
    }

    let interestPts = 0;
    for (const interest of user.interests ?? []) {
      if (myInterests.has(interest) && interestPts < 30) {
        score += 10;
        interestPts += 10;
      }
    }

    let groupPts = 0;
    for (const g of allGroups) {
      if (g.members.includes(user.uid) && myGroupIds.has(g.id!) && groupPts < 40) {
        score += 20;
        groupPts += 20;
        reasons.push(`Both in ${g.name}`);
      }
    }

    scored.push({ ...user, score, matchReasons: reasons });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 20);
}
