import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { timeAgo, getInitials, getAvatarColor, formatEventDate, formatEventTime } from '@/lib/utils';
import { Colors } from '@/constants/colors';
import type { Post } from '@/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface PostCardProps {
  post: Post;
  currentUserId: string;
}

export default function PostCard({ post, currentUserId }: PostCardProps) {
  const isLiked = post.likes.includes(currentUserId);
  const createdAt = post.createdAt?.toDate?.() ?? new Date();

  async function handleLike() {
    if (!post.id) return;
    await updateDoc(doc(db, 'posts', post.id), {
      likes: isLiked ? arrayRemove(currentUserId) : arrayUnion(currentUserId),
    }).catch(() => {});
  }

  async function handleRsvp() {
    if (!post.id) return;
    const isRsvped = post.rsvps?.includes(currentUserId) ?? false;
    await updateDoc(doc(db, 'posts', post.id), {
      rsvps: isRsvped ? arrayRemove(currentUserId) : arrayUnion(currentUserId),
    }).catch(() => {});
  }

  return (
    <View style={styles.card}>
      <Header post={post} createdAt={createdAt} />
      <Content post={post} />
      {post.type === 'event' && (
        <EventCard post={post} onRsvp={handleRsvp} currentUserId={currentUserId} />
      )}
      <ActionRow
        post={post}
        isLiked={isLiked}
        onLike={handleLike}
      />
    </View>
  );
}

function Header({ post, createdAt }: { post: Post; createdAt: Date }) {
  return (
    <View style={styles.header}>
      <Avatar name={post.authorName} photoURL={post.authorPhotoURL} size={40} />
      <View style={styles.authorInfo}>
        <Text style={styles.authorName}>{post.authorName}</Text>
        <Text style={styles.meta}>
          {post.universityName ?? post.universityId ?? 'Campus'} · {timeAgo(createdAt)}
        </Text>
      </View>
      <TouchableOpacity style={styles.moreBtn} hitSlop={8}>
        <Ionicons name="ellipsis-horizontal" size={20} color={Colors.grayMid} />
      </TouchableOpacity>
    </View>
  );
}

function Content({ post }: { post: Post }) {
  if (post.type === 'text') {
    return <Text style={styles.textContent}>{post.content}</Text>;
  }

  if (post.type === 'photo') {
    return (
      <View>
        {post.mediaURL ? (
          <Image
            source={{ uri: post.mediaURL }}
            style={styles.postImage}
            contentFit="cover"
            transition={150}
          />
        ) : null}
        {post.content ? <Text style={styles.caption}>{post.content}</Text> : null}
      </View>
    );
  }

  if (post.type === 'event') {
    return post.content ? <Text style={styles.textContent}>{post.content}</Text> : null;
  }

  return null;
}

function EventCard({
  post,
  onRsvp,
  currentUserId,
}: {
  post: Post;
  onRsvp: () => void;
  currentUserId: string;
}) {
  const isRsvped = post.rsvps?.includes(currentUserId) ?? false;
  const startDate = post.eventStartTime?.toDate?.();

  return (
    <View style={styles.eventCard}>
      <View style={styles.eventTitleRow}>
        <Ionicons name="calendar" size={17} color={Colors.primary} />
        <Text style={styles.eventTitle} numberOfLines={2}>
          {post.eventTitle ?? 'Campus Event'}
        </Text>
      </View>

      {startDate ? (
        <View style={styles.eventDetailRow}>
          <Ionicons name="time-outline" size={13} color={Colors.grayMid} />
          <Text style={styles.eventDetailText}>
            {formatEventDate(startDate)} · {formatEventTime(startDate)}
          </Text>
        </View>
      ) : null}

      {post.eventLocation ? (
        <View style={styles.eventDetailRow}>
          <Ionicons name="location-outline" size={13} color={Colors.grayMid} />
          <Text style={styles.eventDetailText}>{post.eventLocation}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.rsvpBtn, isRsvped && styles.rsvpBtnActive]}
        onPress={onRsvp}
        activeOpacity={0.8}
      >
        <Ionicons
          name={isRsvped ? 'checkmark-circle' : 'add-circle-outline'}
          size={15}
          color={isRsvped ? Colors.white : Colors.primary}
        />
        <Text style={[styles.rsvpText, isRsvped && styles.rsvpTextActive]}>
          {isRsvped ? "RSVP'd" : 'RSVP'}
        </Text>
        {(post.rsvps?.length ?? 0) > 0 && (
          <Text style={[styles.rsvpCount, isRsvped && { color: Colors.white }]}>
            · {post.rsvps!.length} going
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

function ActionRow({
  post,
  isLiked,
  onLike,
}: {
  post: Post;
  isLiked: boolean;
  onLike: () => void;
}) {
  return (
    <View style={styles.actions}>
      <TouchableOpacity style={styles.actionBtn} onPress={onLike} hitSlop={6}>
        <Ionicons
          name={isLiked ? 'heart' : 'heart-outline'}
          size={22}
          color={isLiked ? '#FF3B30' : Colors.grayMid}
        />
        {post.likes.length > 0 && (
          <Text style={[styles.actionCount, isLiked && { color: '#FF3B30' }]}>
            {post.likes.length}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionBtn} hitSlop={6}>
        <Ionicons name="chatbubble-outline" size={21} color={Colors.grayMid} />
        {post.comments.length > 0 && (
          <Text style={styles.actionCount}>{post.comments.length}</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionBtn} hitSlop={6}>
        <Ionicons name="share-social-outline" size={22} color={Colors.grayMid} />
      </TouchableOpacity>

      <TouchableOpacity style={[styles.actionBtn, styles.saveBtn]} hitSlop={6}>
        <Ionicons name="bookmark-outline" size={22} color={Colors.grayMid} />
      </TouchableOpacity>
    </View>
  );
}

export function Avatar({
  name,
  photoURL,
  size,
}: {
  name: string;
  photoURL: string | null;
  size: number;
}) {
  if (photoURL) {
    return (
      <Image
        source={{ uri: photoURL }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: getAvatarColor(name),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: Colors.white, fontSize: size * 0.36, fontWeight: '700' }}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  authorInfo: {
    flex: 1,
    marginLeft: 10,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.black,
  },
  meta: {
    fontSize: 12,
    color: Colors.grayMid,
    marginTop: 1,
  },
  moreBtn: {
    padding: 4,
  },
  textContent: {
    fontSize: 15,
    color: Colors.black,
    lineHeight: 22,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  postImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH,
  },
  caption: {
    fontSize: 14,
    color: Colors.black,
    lineHeight: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
  },
  eventCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    backgroundColor: Colors.grayLight,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
    gap: 6,
  },
  eventTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 2,
  },
  eventTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.black,
  },
  eventDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  eventDetailText: {
    fontSize: 13,
    color: Colors.grayMid,
  },
  rsvpBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  rsvpBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  rsvpText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  rsvpTextActive: {
    color: Colors.white,
  },
  rsvpCount: {
    fontSize: 12,
    color: Colors.grayMid,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
    gap: 5,
  },
  saveBtn: {
    marginRight: 0,
    marginLeft: 'auto',
  },
  actionCount: {
    fontSize: 13,
    color: Colors.grayMid,
    fontWeight: '500',
  },
});
