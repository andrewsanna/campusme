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

// Groups
export async function getGroupsByUniversity(universityId: string): Promise<Group[]> {
  const q = query(groupsCol, where('universityId', '==', universityId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createGroup(data: Omit<Group, 'id' | 'createdAt'>) {
  return addDoc(groupsCol, { ...data, createdAt: serverTimestamp() } as DocumentData);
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

export { serverTimestamp, query, where, orderBy, doc, deleteDoc, updateDoc, getDoc, getDocs };
