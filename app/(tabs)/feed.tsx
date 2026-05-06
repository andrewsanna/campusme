import { useState, useEffect, useRef, useCallback } from 'react';
import {
  FlatList,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheetModal, BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import PostCard from '@/components/PostCard';
import CreatePostSheet from '@/components/CreatePostSheet';
import { Colors } from '@/constants/colors';
import type { Post } from '@/types';

const PAGE_SIZE = 10;

export default function FeedScreen() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();

  const [posts, setPosts] = useState<Post[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pageLimit, setPageLimit] = useState(PAGE_SIZE);
  const [hasMore, setHasMore] = useState(true);

  const sheetRef = useRef<BottomSheetModal>(null);

  useEffect(() => {
    if (!user || profileLoading) return;

    const postsRef = collection(db, 'posts');
    const q =
      profile?.university
        ? query(
            postsRef,
            where('universityId', '==', profile.university),
            orderBy('createdAt', 'desc'),
            limit(pageLimit),
          )
        : query(postsRef, orderBy('createdAt', 'desc'), limit(pageLimit));

    const unsub = onSnapshot(
      q,
      (snap) => {
        setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Post)));
        setHasMore(snap.docs.length === pageLimit);
        setFeedLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      },
      () => {
        setFeedLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      },
    );

    return unsub;
  }, [user, profileLoading, profile?.university, pageLimit]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setPageLimit(PAGE_SIZE);
  }, []);

  const handleLoadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setPageLimit((prev) => prev + PAGE_SIZE);
  }, [loadingMore, hasMore]);

  const openSheet = useCallback(() => sheetRef.current?.present(), []);

  function renderItem({ item }: { item: Post }) {
    return <PostCard post={item} currentUserId={user!.uid} />;
  }

  function ListFooter() {
    if (!loadingMore) return null;
    return (
      <View style={styles.listFooter}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  function ListEmpty() {
    if (feedLoading || profileLoading) return null;
    return (
      <View style={styles.empty}>
        <Ionicons name="newspaper-outline" size={52} color={Colors.grayLight} />
        <Text style={styles.emptyTitle}>No posts yet</Text>
        <Text style={styles.emptySub}>
          Be the first to share something with your campus!
        </Text>
      </View>
    );
  }

  return (
    <BottomSheetModalProvider>
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.logo}>CampusMe</Text>
          <TouchableOpacity hitSlop={8}>
            <Ionicons name="notifications-outline" size={24} color={Colors.black} />
          </TouchableOpacity>
        </View>

        {/* Feed */}
        {feedLoading || profileLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : (
          <FlatList
            data={posts}
            keyExtractor={(item) => item.id!}
            renderItem={renderItem}
            ListEmptyComponent={ListEmpty}
            ListFooterComponent={ListFooter}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.4}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={Colors.primary}
                colors={[Colors.primary]}
              />
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={posts.length === 0 ? styles.emptyContainer : undefined}
          />
        )}

        {/* FAB */}
        <TouchableOpacity style={styles.fab} onPress={openSheet} activeOpacity={0.85}>
          <Ionicons name="add" size={28} color={Colors.white} />
        </TouchableOpacity>

        <CreatePostSheet ref={sheetRef} onPostCreated={handleRefresh} />
      </SafeAreaView>
    </BottomSheetModalProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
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
  logo: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: -0.5,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listFooter: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  empty: {
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 40,
    gap: 8,
  },
  emptyContainer: {
    flex: 1,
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
