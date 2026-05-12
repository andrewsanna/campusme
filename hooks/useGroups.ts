import { useState, useEffect, useCallback } from 'react';
import { query, where, onSnapshot } from 'firebase/firestore';
import { groupsCol } from '@/lib/firestore';
import type { Group } from '@/types';

export function useGroups(
  universityId: string | null | undefined,
  currentUserId: string | null | undefined,
) {
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    if (!universityId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(groupsCol, where('universityId', '==', universityId));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const groups = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Group))
          .sort((a, b) => (b.memberCount ?? 0) - (a.memberCount ?? 0));
        setAllGroups(groups);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [universityId, epoch]);

  const myGroups = currentUserId
    ? allGroups.filter((g) => g.members.includes(currentUserId))
    : [];

  const refresh = useCallback(() => setEpoch((e) => e + 1), []);

  return { allGroups, myGroups, loading, refresh };
}
