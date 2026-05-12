import { useState, useEffect, useCallback } from 'react';
import { query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { eventsCol, Timestamp } from '@/lib/firestore';
import type { Event } from '@/types';

export function useEvents(
  universityId: string | null | undefined,
  currentUserId: string | null | undefined,
) {
  const [upcomingEvents, setUpcomingEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    if (!universityId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(
      eventsCol,
      where('universityId', '==', universityId),
      where('startTime', '>=', Timestamp.now()),
      orderBy('startTime', 'asc'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setUpcomingEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Event)));
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [universityId, epoch]);

  const myEvents = currentUserId
    ? upcomingEvents.filter((e) => e.rsvps.includes(currentUserId))
    : [];

  const refresh = useCallback(() => setEpoch((e) => e + 1), []);

  return { upcomingEvents, myEvents, loading, refresh };
}
