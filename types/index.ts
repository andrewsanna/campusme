import { Timestamp } from 'firebase/firestore';

export type TabName = 'feed' | 'map' | 'events' | 'groups' | 'profile' | 'people' | 'messages';

export type UserRole = 'student' | 'professor' | 'admin';

export type PostType = 'photo' | 'video' | 'text' | 'event' | 'job';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  role: UserRole;
  major: string;
  graduationYear: number | null;
  dormFloor: string;
  bio: string;
  university: string;
  createdAt: Timestamp;
  // Optional enrichment fields
  savedPosts?: string[];
  interests?: string[];
  officeHours?: string;
  officeNumber?: string;
  currentClasses?: string[];
}

export interface University {
  id?: string;
  name: string;
  domain: string;
  colors: { primary: string; secondary: string };
  logoURL: string | null;
  createdAt: Timestamp;
}

export interface Post {
  id?: string;
  authorId: string;
  authorName: string;
  authorPhotoURL: string | null;
  universityId: string;
  universityName?: string;
  type: PostType;
  content: string;
  mediaURL: string | null;
  likes: string[];
  comments: string[];
  // Event-specific fields (populated when type === 'event')
  eventTitle?: string;
  eventLocation?: string;
  eventStartTime?: Timestamp;
  eventEndTime?: Timestamp;
  rsvps?: string[];
  // Job-specific fields (populated when type === 'job')
  jobRole?: string;
  jobCompany?: string;
  // Group feed field
  groupId?: string;
  createdAt: Timestamp;
}

export interface Event {
  id?: string;
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  universityId: string;
  location: string;
  startTime: Timestamp;
  endTime: Timestamp;
  rsvps: string[];
  maxAttendees?: number;
  coverImageURL?: string | null;
  coverColor?: string;
  createdAt: Timestamp;
}

export interface Group {
  id?: string;
  name: string;
  description: string;
  universityId: string;
  members: string[];
  isPrivate: boolean;
  createdAt: Timestamp;
  category?: string;
  memberCount?: number;
  creatorId?: string;
}

export interface Notification {
  id?: string;
  type: 'group_post';
  groupId: string;
  groupName: string;
  authorName: string;
  postId?: string;
  createdAt: Timestamp;
  read: boolean;
}

export interface Message {
  id?: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: Timestamp;
}

export interface Conversation {
  id?: string;
  participants: string[];
  participantDetails: Record<string, { displayName: string; photoURL: string | null }>;
  lastMessage: string;
  lastMessageAt: Timestamp;
  lastSenderId: string;
  unreadCounts: Record<string, number>;
}

export interface ConversationMessage {
  id?: string;
  senderId: string;
  text: string;
  createdAt: Timestamp;
}
