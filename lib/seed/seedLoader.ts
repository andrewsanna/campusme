import { doc, getDoc, writeBatch, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { SEED_MODE } from './seedConfig';
import { SEED_USERS, SEED_POSTS, SEED_EVENTS, SEED_GROUPS, SEED_CONVERSATIONS } from './seedData';

const STATUS_REF = () => doc(db, 'seeds', 'status');

export async function writeSeedData(): Promise<void> {
  if (!SEED_MODE) return;

  // Skip if already seeded
  const statusSnap = await getDoc(STATUS_REF());
  if (statusSnap.exists() && statusSnap.data()?.loaded === true) {
    console.log('[Seed] Already loaded — skipping');
    return;
  }

  const batch = writeBatch(db);

  for (const user of SEED_USERS) {
    batch.set(doc(db, 'users', user.uid), user);
  }

  for (const post of SEED_POSTS) {
    batch.set(doc(db, 'posts', post.id!), post);
  }

  for (const event of SEED_EVENTS) {
    batch.set(doc(db, 'events', event.id!), event);
  }

  for (const group of SEED_GROUPS) {
    batch.set(doc(db, 'groups', group.id!), group);
  }

  for (const conv of SEED_CONVERSATIONS) {
    for (const msg of conv.messages) {
      batch.set(doc(db, 'messages', msg.id), msg);
    }
  }

  batch.set(STATUS_REF(), {
    loaded: true,
    loadedAt: Timestamp.now(),
    environment: 'development',
  });

  await batch.commit();
  console.log('[Seed] ✓ Seed data loaded successfully');
}
