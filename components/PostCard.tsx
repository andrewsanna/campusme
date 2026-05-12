import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Share } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { timeAgo, getInitials, getAvatarColor, formatEventDate, formatEventTime } from '@/lib/utils';
import { Colors } from '@/constants/colors';
import type { EnrichedPost } from '@/hooks/useFeed';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface PostCardProps {
  post: EnrichedPost;
  currentUserId: string;
  savedPosts: string[];
  onComment: () => void;
}

export default function PostCard({ post, currentUserId, savedPosts, onComment }: PostCardProps) {
  const isLiked = post.likes.includes(currentUserId);
  const isSaved = savedPosts.includes(post.id ?? '');
  const createdAt = post.createdAt?.toDate?.() ?? new Date();

  async function handleLike() {
    if (!post.id) return;
    await updateDoc(doc(db, 'posts', post.id), {
      likes: isLiked ? arrayRemove(currentUserId) : arrayUnion(currentUserId),
    }).catch(() => {});
  }

  async function handleSave() {
    await updateDoc(doc(db, 'users', currentUserId), {
      savedPosts: isSaved ? arrayRemove(post.id) : arrayUnion(post.id),
    }).catch(() => {});
  }

  async function handleShare() {
    try {
      await Share.share({
        message: post.content || post.eventTitle || 'Check out this post on CampusMe',
        title: `${post.authorName} on CampusMe`,
      });
    } catch {}
  }

  return (
    <View style={styles.card}>
      <Header post={post} createdAt={createdAt} />
      <Content post={post} currentUserId={currentUserId} />
      <ActionRow
        post={post}
        isLiked={isLiked}
        isSaved={isSaved}
        onLike={handleLike}
        onComment={onComment}
        onShare={handleShare}
        onSave={handleSave}
      />
    </View>
  );
}

function Header({ post, createdAt }: { post: EnrichedPost; createdAt: Date }) {
  const meta = [post.authorMajor, timeAgo(createdAt)].filter(Boolean).join(' · ');
  return (
    <View style={styles.header}>
      <Avatar name={post.authorName} photoURL={post.authorPhotoURL} size={40} />
      <View style={styles.authorInfo}>
        <Text style={styles.authorName}>{post.authorName}</Text>
        <Text style={styles.meta}>{meta || timeAgo(createdAt)}</Text>
      </View>
      <TouchableOpacity style={styles.moreBtn} hitSlop={8}>
        <Ionicons name="ellipsis-horizontal" size={20} color={Colors.grayMid} />
      </TouchableOpacity>
    </View>
  );
}

function Content({ post, currentUserId }: { post: EnrichedPost; currentUserId: string }) {
  if (post.type === 'text') {
    const large = post.content.length < 100;
    return (
      <Text style={[styles.textContent, large && styles.textContentLarge]}>
        {post.content}
      </Text>
    );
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
    return <EventContent post={post} currentUserId={currentUserId} />;
  }

  if (post.type === 'job') {
    return <JobContent post={post} />;
  }

  return null;
}

function EventContent({ post, currentUserId }: { post: EnrichedPost; currentUserId: string }) {
  const isRsvped = post.rsvps?.includes(currentUserId) ?? false;
  const startDate = post.eventStartTime?.toDate?.();

  async function handleRsvp() {
    if (!post.id) return;
    await updateDoc(doc(db, 'posts', post.id), {
      rsvps: isRsvped ? arrayRemove(currentUserId) : arrayUnion(currentUserId),
    }).catch(() => {});
  }

  return (
    <View>
      {post.content ? <Text style={styles.textContent}>{post.content}</Text> : null}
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
          onPress={handleRsvp}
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
    </View>
  );
}

function JobContent({ post }: { post: EnrichedPost }) {
  return (
    <View>
      {post.content ? <Text style={styles.textContent}>{post.content}</Text> : null}
      <View style={styles.jobCard}>
        <View style={styles.jobInfo}>
          <Text style={styles.jobRole}>{post.jobRole ?? 'Open Position'}</Text>
          {post.jobCompany ? <Text style={styles.jobCompany}>{post.jobCompany}</Text> : null}
        </View>
        <TouchableOpacity style={styles.viewBtn} activeOpacity={0.8}>
          <Text style={styles.viewBtnText}>View</Text>
          <Ionicons name="arrow-forward" size={13} color={Colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

interface ActionRowProps {
  post: EnrichedPost;
  isLiked: boolean;
  isSaved: boolean;
  onLike: () => void;
  onComment: () => void;
  onShare: () => void;
  onSave: () => void;
}

function ActionRow({ post, isLiked, isSaved, onLike, onComment, onShare, onSave }: ActionRowProps) {
  const commentCount = Array.isArray(post.comments) ? post.comments.length : 0;
  return (
    <View style={styles.actions}>
      <TouchableOpacity style={styles.actionBtn} onPress={onLike} hitSlop={6}>
        <Ionicons
          name={isLiked ? 'heart' : 'heart-outline'}
          size={22}
          color={isLiked ? Colors.primary : Colors.grayMid}
        />
        {post.likes.length > 0 && (
          <Text style={[styles.actionCount, isLiked && { color: Colors.primary }]}>
            {post.likes.length}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionBtn} onPress={onComment} hitSlop={6}>
        <Ionicons name="chatbubble-outline" size={21} color={Colors.grayMid} />
        {commentCount > 0 && <Text style={styles.actionCount}>{commentCount}</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={styles.actionBtn} onPress={onShare} hitSlop={6}>
        <Ionicons name="share-social-outline" size={22} color={Colors.grayMid} />
      </TouchableOpacity>

      <TouchableOpacity style={[styles.actionBtn, styles.saveBtn]} onPress={onSave} hitSlop={6}>
        <Ionicons
          name={isSaved ? 'bookmark' : 'bookmark-outline'}
          size={22}
          color={isSaved ? Colors.primary : Colors.grayMid}
        />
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
  textContentLarge: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '500',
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
  jobCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    backgroundColor: Colors.grayLight,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: Colors.black,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  jobInfo: {
    flex: 1,
    gap: 3,
  },
  jobRole: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.black,
  },
  jobCompany: {
    fontSize: 13,
    color: Colors.grayMid,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  viewBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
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
