import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheetModal, BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
  doc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toggleGroupMembership, usersCol } from '@/lib/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { Avatar } from '@/components/PostCard';
import PostCard from '@/components/PostCard';
import CommentSheet from '@/components/CommentSheet';
import CreatePostSheet from '@/components/CreatePostSheet';
import GroupChatSheet from '@/components/GroupChatSheet';
import { CATEGORY_COLORS } from '@/components/GroupCard';
import { Colors } from '@/constants/colors';
import type { Group, UserProfile } from '@/types';
import type { EnrichedPost } from '@/hooks/useFeed';

type Tab = 'feed' | 'members';

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { profile } = useProfile();

  const [group, setGroup] = useState<Group | null>(null);
  const [groupLoading, setGroupLoading] = useState(true);
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('feed');
  const [isMember, setIsMember] = useState(false);
  const [memberCount, setMemberCount] = useState(0);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);

  const commentSheetRef = useRef<BottomSheetModal>(null);
  const createPostSheetRef = useRef<BottomSheetModal>(null);
  const chatSheetRef = useRef<BottomSheetModal>(null);

  useEffect(() => {
    if (!id) return;
    const unsub = onSnapshot(doc(db, 'groups', id), (snap) => {
      if (snap.exists()) {
        const g = { id: snap.id, ...snap.data() } as Group;
        setGroup(g);
        setMemberCount(g.memberCount ?? g.members.length);
        setIsMember(!!user && g.members.includes(user.uid));
      }
      setGroupLoading(false);
    });
    return unsub;
  }, [id, user?.uid]);

  useEffect(() => {
    if (!id) return;
    setPostsLoading(true);
    const q = query(collection(db, 'posts'), where('groupId', '==', id));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const p = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as EnrichedPost))
          .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
        setPosts(p);
        setPostsLoading(false);
      },
      () => setPostsLoading(false),
    );
    return unsub;
  }, [id]);

  const memberKey = group?.members.join(',') ?? '';
  useEffect(() => {
    if (activeTab !== 'members' || !group || group.members.length === 0) {
      setMembers([]);
      return;
    }
    setMembersLoading(true);
    const chunks: string[][] = [];
    for (let i = 0; i < group.members.length; i += 30) {
      chunks.push(group.members.slice(i, i + 30));
    }
    Promise.all(
      chunks.map((chunk) =>
        getDocs(query(usersCol, where('uid', 'in', chunk))).then((snap) =>
          snap.docs.map((d) => d.data() as UserProfile),
        ),
      ),
    )
      .then((results) => {
        setMembers(results.flat());
        setMembersLoading(false);
      })
      .catch(() => setMembersLoading(false));
  }, [activeTab, memberKey]);

  async function handleToggleMembership() {
    if (!user || !id) return;
    const wasJoined = isMember;
    setIsMember(!wasJoined);
    setMemberCount((c) => (wasJoined ? Math.max(0, c - 1) : c + 1));
    try {
      await toggleGroupMembership(id, user.uid, wasJoined);
    } catch {
      setIsMember(wasJoined);
      setMemberCount(group?.memberCount ?? 0);
    }
  }

  const handleGroupPostCreated = useCallback(async () => {
    if (!group || !user || !id) return;
    const otherMembers = group.members.filter((uid) => uid !== user.uid);
    await Promise.allSettled(
      otherMembers.map((uid) =>
        addDoc(collection(db, 'users', uid, 'notifications'), {
          type: 'group_post',
          groupId: id,
          groupName: group.name,
          authorName: user.displayName ?? profile?.displayName ?? 'Someone',
          createdAt: serverTimestamp(),
          read: false,
        }),
      ),
    );
  }, [group, user, id, profile]);

  const categoryColor = CATEGORY_COLORS[group?.category ?? ''] ?? Colors.primary;

  if (groupLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!group) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}>
          <Text style={styles.errorText}>Group not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  function renderPost({ item }: { item: EnrichedPost }) {
    return (
      <PostCard
        post={item}
        currentUserId={user!.uid}
        savedPosts={profile?.savedPosts ?? []}
        onComment={() => {
          setCommentPostId(item.id!);
          commentSheetRef.current?.present();
        }}
      />
    );
  }

  function renderMember({ item }: { item: UserProfile }) {
    const isCreator = group?.creatorId === item.uid;
    return (
      <View style={styles.memberRow}>
        <Avatar name={item.displayName} photoURL={item.photoURL} size={44} />
        <View style={styles.memberInfo}>
          <View style={styles.memberNameRow}>
            <Text style={styles.memberName}>{item.displayName}</Text>
            {isCreator && (
              <View style={styles.adminBadge}>
                <Text style={styles.adminBadgeText}>Admin</Text>
              </View>
            )}
          </View>
          <Text style={styles.memberMeta}>
            {item.major}
            {item.graduationYear ? ` · ${item.graduationYear}` : ''}
          </Text>
        </View>
      </View>
    );
  }

  const memberCountDisplay = group.members.length > 0 ? ` (${group.members.length})` : '';

  return (
    <BottomSheetModalProvider>
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
            <Ionicons name="chevron-back" size={24} color={Colors.black} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{group.name}</Text>
          <TouchableOpacity onPress={() => chatSheetRef.current?.present()} hitSlop={8}>
            <Ionicons name="chatbubble-outline" size={22} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Group info bar */}
        <View style={styles.groupInfo}>
          <View style={styles.groupInfoLeft}>
            {group.category && (
              <View style={[styles.catBadge, { backgroundColor: categoryColor + '22' }]}>
                <Text style={[styles.catText, { color: categoryColor }]}>{group.category}</Text>
              </View>
            )}
            <View style={styles.countRow}>
              <Ionicons name="people-outline" size={13} color={Colors.grayMid} />
              <Text style={styles.countText}>{memberCount.toLocaleString()} members</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.joinBtn, isMember && styles.joinBtnActive]}
            onPress={handleToggleMembership}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isMember ? 'checkmark' : 'add'}
              size={15}
              color={isMember ? Colors.white : Colors.primary}
            />
            <Text style={[styles.joinText, isMember && styles.joinTextActive]}>
              {isMember ? 'Joined' : 'Join Group'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'feed' && styles.tabActive]}
            onPress={() => setActiveTab('feed')}
          >
            <Text style={[styles.tabText, activeTab === 'feed' && styles.tabTextActive]}>
              Feed
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'members' && styles.tabActive]}
            onPress={() => setActiveTab('members')}
          >
            <Text style={[styles.tabText, activeTab === 'members' && styles.tabTextActive]}>
              Members{memberCountDisplay}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        {activeTab === 'feed' ? (
          postsLoading ? (
            <View style={styles.centered}>
              <ActivityIndicator color={Colors.primary} />
            </View>
          ) : (
            <FlatList
              data={posts}
              keyExtractor={(item) => item.id!}
              renderItem={renderPost}
              ListEmptyComponent={
                <View style={styles.empty}>
                  <Ionicons name="newspaper-outline" size={48} color={Colors.grayLight} />
                  <Text style={styles.emptyTitle}>No posts yet</Text>
                  <Text style={styles.emptySub}>
                    {isMember
                      ? 'Be the first to post in this group.'
                      : 'Join the group to see and create posts.'}
                  </Text>
                </View>
              }
              contentContainerStyle={[
                styles.listContent,
                posts.length === 0 && styles.emptyContainer,
              ]}
              showsVerticalScrollIndicator={false}
            />
          )
        ) : membersLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={Colors.primary} />
          </View>
        ) : (
          <FlatList
            data={members}
            keyExtractor={(item) => item.uid}
            renderItem={renderMember}
            contentContainerStyle={styles.membersContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="people-outline" size={48} color={Colors.grayLight} />
                <Text style={styles.emptyTitle}>No members yet</Text>
                <Text style={styles.emptySub}>Be the first to join this group.</Text>
              </View>
            }
          />
        )}

        {/* FAB — members only, feed tab only */}
        {isMember && activeTab === 'feed' && (
          <TouchableOpacity
            style={styles.fab}
            onPress={() => createPostSheetRef.current?.present()}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={28} color={Colors.white} />
          </TouchableOpacity>
        )}

        <CommentSheet ref={commentSheetRef} postId={commentPostId} />
        <CreatePostSheet
          ref={createPostSheetRef}
          groupId={id}
          onPostCreated={handleGroupPostCreated}
        />
        <GroupChatSheet ref={chatSheetRef} groupId={id} />
      </SafeAreaView>
    </BottomSheetModalProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 16,
    color: Colors.grayMid,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: Colors.black,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  groupInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
    gap: 12,
  },
  groupInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  catText: {
    fontSize: 11,
    fontWeight: '600',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  countText: {
    fontSize: 12,
    color: Colors.grayMid,
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  joinBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  joinText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  joinTextActive: {
    color: Colors.white,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  tab: {
    flex: 1,
    paddingVertical: 13,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: Colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.grayMid,
  },
  tabTextActive: {
    color: Colors.primary,
  },
  listContent: {
    paddingTop: 12,
    paddingBottom: 100,
  },
  emptyContainer: {
    flex: 1,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 40,
    gap: 8,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '600',
    color: Colors.grayDark,
  },
  emptySub: {
    fontSize: 14,
    color: Colors.grayMid,
    textAlign: 'center',
    lineHeight: 20,
  },
  membersContent: {
    paddingTop: 8,
    paddingBottom: 40,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  memberInfo: {
    flex: 1,
    gap: 2,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.black,
  },
  adminBadge: {
    backgroundColor: Colors.primary + '22',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  memberMeta: {
    fontSize: 13,
    color: Colors.grayMid,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
});
