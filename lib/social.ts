import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  writeBatch,
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { UserProfile } from '@/types';

export function getConversationId(uid1: string, uid2: string): string {
  return [uid1, uid2].sort().join('_');
}

type BasicUser = Pick<UserProfile, 'uid' | 'displayName' | 'photoURL'>;

export async function followUser(current: BasicUser, target: BasicUser): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(doc(db, 'users', current.uid, 'following', target.uid), {
    uid: target.uid,
    displayName: target.displayName,
    photoURL: target.photoURL,
    followedAt: now,
  });

  batch.set(doc(db, 'users', target.uid, 'followers', current.uid), {
    uid: current.uid,
    displayName: current.displayName,
    photoURL: current.photoURL,
    followedAt: now,
  });

  await batch.commit();

  // Notification is fire-and-forget
  addDoc(collection(db, 'users', target.uid, 'notifications'), {
    type: 'new_follower',
    fromUid: current.uid,
    fromName: current.displayName,
    fromPhoto: current.photoURL,
    createdAt: now,
    read: false,
  }).catch(() => {});
}

export async function unfollowUser(currentUid: string, targetUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', currentUid, 'following', targetUid));
  batch.delete(doc(db, 'users', targetUid, 'followers', currentUid));
  await batch.commit();
}

export async function isFollowing(currentUid: string, targetUid: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'users', currentUid, 'following', targetUid));
  return snap.exists();
}

export async function getOrCreateConversation(
  current: BasicUser,
  target: BasicUser,
): Promise<string> {
  const convId = getConversationId(current.uid, target.uid);
  const convRef = doc(db, 'conversations', convId);
  const snap = await getDoc(convRef);
  if (!snap.exists()) {
    await setDoc(convRef, {
      participants: [current.uid, target.uid],
      participantDetails: {
        [current.uid]: { displayName: current.displayName, photoURL: current.photoURL },
        [target.uid]: { displayName: target.displayName, photoURL: target.photoURL },
      },
      lastMessage: '',
      lastMessageAt: serverTimestamp(),
      lastSenderId: current.uid,
      unreadCounts: { [current.uid]: 0, [target.uid]: 0 },
    });
  }
  return convId;
}
