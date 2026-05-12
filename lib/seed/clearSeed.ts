import { doc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { SEED_USERS, SEED_POSTS, SEED_EVENTS, SEED_GROUPS, SEED_GROUP_POSTS, SEED_CONV_DOCS, SEED_CONVERSATIONS } from './seedData';

export async function clearSeedData(): Promise<void> {
  const batch = writeBatch(db);

  for (const user of SEED_USERS) {
    batch.delete(doc(db, 'users', user.uid));
  }

  for (const post of SEED_POSTS) {
    batch.delete(doc(db, 'posts', post.id!));
  }

  for (const event of SEED_EVENTS) {
    batch.delete(doc(db, 'events', event.id!));
  }

  for (const group of SEED_GROUPS) {
    batch.delete(doc(db, 'groups', group.id!));
  }

  for (const post of SEED_GROUP_POSTS) {
    batch.delete(doc(db, 'posts', post.id!));
  }

  for (const conv of SEED_CONVERSATIONS) {
    for (const msg of conv.messages) {
      batch.delete(doc(db, 'messages', msg.id));
    }
  }

  for (const conv of SEED_CONV_DOCS) {
    for (const msg of conv.msgs) {
      batch.delete(doc(db, 'conversations', conv.id, 'messages', msg.id));
    }
    batch.delete(doc(db, 'conversations', conv.id));
  }

  batch.delete(doc(db, 'seeds', 'status'));

  await batch.commit();
  console.log('[Seed] Seed data cleared — app ready for launch 🚀');
}
