import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  runTransaction,
  Timestamp,
  CollectionReference,
  DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import type { UserProfile, University, Post, Event, Group, Message } from '@/types';

// Typed collection references
export const usersCol = collection(db, 'users') as CollectionReference<UserProfile>;
export const universitiesCol = collection(db, 'universities') as CollectionReference<University>;
export const postsCol = collection(db, 'posts') as CollectionReference<Post>;
export const eventsCol = collection(db, 'events') as CollectionReference<Event>;
export const groupsCol = collection(db, 'groups') as CollectionReference<Group>;
export const messagesCol = collection(db, 'messages') as CollectionReference<Message>;

// Users
export async function createUserProfile(uid: string, data: Omit<UserProfile, 'uid' | 'createdAt'>) {
  await setDoc(doc(usersCol, uid), {
    ...data,
    uid,
    createdAt: serverTimestamp(),
  } as DocumentData);
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(usersCol, uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

export async function updateUserProfile(uid: string, data: Partial<UserProfile>) {
  await updateDoc(doc(usersCol, uid), data as DocumentData);
}

// Posts
export async function getPostsByUniversity(universityId: string): Promise<Post[]> {
  const q = query(postsCol, where('universityId', '==', universityId), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createPost(data: Omit<Post, 'id' | 'createdAt'>) {
  return addDoc(postsCol, { ...data, createdAt: serverTimestamp() } as DocumentData);
}

// Events
export async function getEventsByUniversity(universityId: string): Promise<Event[]> {
  const q = query(eventsCol, where('universityId', '==', universityId), orderBy('startTime', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createEvent(data: Omit<Event, 'id' | 'createdAt'>) {
  return addDoc(eventsCol, { ...data, createdAt: serverTimestamp() } as DocumentData);
}

// Requires composite index: universityId ASC + startTime ASC
export function buildUpcomingEventsQuery(universityId: string) {
  return query(
    eventsCol,
    where('universityId', '==', universityId),
    where('startTime', '>=', Timestamp.now()),
    orderBy('startTime', 'asc'),
  );
}

export async function toggleEventRsvp(eventId: string, userId: string, currentlyRsvped: boolean) {
  await updateDoc(doc(eventsCol, eventId), {
    rsvps: currentlyRsvped ? arrayRemove(userId) : arrayUnion(userId),
  });
}

// Groups
export async function getGroupsByUniversity(universityId: string): Promise<Group[]> {
  const q = query(groupsCol, where('universityId', '==', universityId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createGroup(data: Omit<Group, 'id' | 'createdAt'>) {
  return addDoc(groupsCol, { ...data, createdAt: serverTimestamp() } as DocumentData);
}

export async function toggleGroupMembership(
  groupId: string,
  userId: string,
  currentlyMember: boolean,
) {
  const groupRef = doc(groupsCol, groupId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(groupRef);
    if (!snap.exists()) throw new Error('Group not found');
    const current = snap.data() as Group;
    const count = current.memberCount ?? current.members.length;
    tx.update(groupRef, {
      members: currentlyMember ? arrayRemove(userId) : arrayUnion(userId),
      memberCount: currentlyMember ? Math.max(0, count - 1) : count + 1,
    } as DocumentData);
  });
}

// Messages
export async function getMessagesByConversation(conversationId: string): Promise<Message[]> {
  const q = query(messagesCol, where('conversationId', '==', conversationId), orderBy('createdAt', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function sendMessage(data: Omit<Message, 'id' | 'createdAt'>) {
  return addDoc(messagesCol, { ...data, createdAt: serverTimestamp() } as DocumentData);
}

// Re-export commonly used Firestore primitives so callers can import from one place
export { serverTimestamp, arrayUnion, arrayRemove, Timestamp, query, where, orderBy, doc, deleteDoc, updateDoc, getDoc, getDocs, collection };
export { onSnapshot } from 'firebase/firestore';
