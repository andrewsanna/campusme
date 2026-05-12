import { useState, useEffect, useCallback } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { followUser, unfollowUser } from '@/lib/social';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import type { UserProfile } from '@/types';

export function useFollow() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [followingUids, setFollowingUids] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const unsub = onSnapshot(
      collection(db, 'users', user.uid, 'following'),
      (snap) => {
        setFollowingUids(new Set(snap.docs.map((d) => d.id)));
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [user?.uid]);

  const follow = useCallback(async (target: UserProfile) => {
    if (!user || !profile) return;
    await followUser(
      { uid: user.uid, displayName: user.displayName ?? profile.displayName, photoURL: user.photoURL ?? null },
      { uid: target.uid, displayName: target.displayName, photoURL: target.photoURL },
    );
  }, [user, profile]);

  const unfollow = useCallback(async (targetUid: string) => {
    if (!user) return;
    await unfollowUser(user.uid, targetUid);
  }, [user]);

  return { followingUids, follow, unfollow, loading };
}
