import { useState, useEffect, useRef, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Post, UserProfile } from '@/types';

export interface EnrichedPost extends Post {
  authorMajor?: string;
}

const PAGE_SIZE = 10;

export function useFeed(universityId: string | null | undefined) {
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageLimit, setPageLimit] = useState(PAGE_SIZE);
  const [hasMore, setHasMore] = useState(true);
  const [epoch, setEpoch] = useState(0); // bump to force re-subscribe

  // Persist author profile cache across renders so we only fetch each profile once
  const authorCache = useRef(new Map<string, UserProfile>());
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    setLoading(true);

    const postsRef = collection(db, 'posts');
    const q = universityId
      ? query(postsRef, where('universityId', '==', universityId), orderBy('createdAt', 'desc'), limit(pageLimit))
      : query(postsRef, orderBy('createdAt', 'desc'), limit(pageLimit));

    const unsub = onSnapshot(q, async (snap) => {
      const rawPosts = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Post));

      // Collect authorIds not yet in cache
      const cached = authorCache.current;
      const newIds = [...new Set(rawPosts.map((p) => p.authorId))].filter((id) => !cached.has(id));

      // Batch-fetch in chunks of 30 (Firestore 'in' limit)
      for (let i = 0; i < newIds.length; i += 30) {
        const chunk = newIds.slice(i, i + 30);
        try {
          const usersSnap = await getDocs(
            query(collection(db, 'users'), where('uid', 'in', chunk)),
          );
          usersSnap.docs.forEach((d) => {
            const profile = d.data() as UserProfile;
            cached.set(profile.uid, profile);
          });
        } catch { /* profile join is best-effort */ }
      }

      if (!isMounted.current) return;

      const enriched: EnrichedPost[] = rawPosts.map((post) => {
        const profile = cached.get(post.authorId);
        return {
          ...post,
          authorMajor: profile?.major,
          authorPhotoURL: post.authorPhotoURL ?? profile?.photoURL ?? null,
        };
      });

      setPosts(enriched);
      setHasMore(snap.docs.length === pageLimit);
      setLoading(false);
      setRefreshing(false);
    }, () => {
      if (!isMounted.current) return;
      setLoading(false);
      setRefreshing(false);
    });

    return unsub;
  }, [universityId, pageLimit, epoch]);

  const loadMore = useCallback(() => {
    if (!hasMore) return;
    setPageLimit((p) => p + PAGE_SIZE);
  }, [hasMore]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setPageLimit(PAGE_SIZE);
    setEpoch((e) => e + 1);
  }, []);

  return { posts, loading, refreshing, loadMore, hasMore, refresh };
}
