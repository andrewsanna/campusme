import { useState, useRef, useCallback, useEffect } from 'react';
import {
  FlatList,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheetModal, BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { useFeed } from '@/hooks/useFeed';
import PostCard from '@/components/PostCard';
import CreatePostSheet from '@/components/CreatePostSheet';
import CommentSheet from '@/components/CommentSheet';
import { Colors } from '@/constants/colors';
import type { EnrichedPost } from '@/hooks/useFeed';

export default function FeedScreen() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const { posts, loading: feedLoading, refreshing, loadMore, hasMore, refresh } = useFeed(
    profile?.university ?? null,
  );

  const sheetRef = useRef<BottomSheetModal>(null);
  const commentSheetRef = useRef<BottomSheetModal>(null);
  const flatListRef = useRef<FlatList>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);

  const openCommentSheet = useCallback((postId: string) => {
    setCommentPostId(postId);
    commentSheetRef.current?.present();
  }, []);

  const handlePostCreated = useCallback(() => {
    refresh();
    setTimeout(() => {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }, 400);
  }, [refresh]);

  function renderItem({ item }: { item: EnrichedPost }) {
    return (
      <PostCard
        post={item}
        currentUserId={user!.uid}
        savedPosts={profile?.savedPosts ?? []}
        onComment={() => openCommentSheet(item.id!)}
      />
    );
  }

  const showSkeleton = profileLoading || feedLoading;

  return (
    <BottomSheetModalProvider>
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.logo}>CampusMe</Text>
          <TouchableOpacity hitSlop={8}>
            <Ionicons name="notifications-outline" size={24} color={Colors.black} />
          </TouchableOpacity>
        </View>

        {showSkeleton ? (
          <SkeletonFeed />
        ) : (
          <FlatList
            ref={flatListRef}
            data={posts}
            keyExtractor={(item) => item.id!}
            renderItem={renderItem}
            ListEmptyComponent={<EmptyFeed />}
            ListFooterComponent={
              hasMore ? (
                <View style={styles.listFooter}>
                  <ActivityIndicator color={Colors.primary} />
                </View>
              ) : null
            }
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={Colors.primary}
                colors={[Colors.primary]}
              />
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={posts.length === 0 ? styles.emptyContainer : undefined}
          />
        )}

        <TouchableOpacity
          style={styles.fab}
          onPress={() => sheetRef.current?.present()}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={28} color={Colors.white} />
        </TouchableOpacity>

        <CreatePostSheet ref={sheetRef} onPostCreated={handlePostCreated} />
        <CommentSheet ref={commentSheetRef} postId={commentPostId} />
      </SafeAreaView>
    </BottomSheetModalProvider>
  );
}

function SkeletonCard() {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    ).start();
  }, [opacity]);

  return (
    <Animated.View style={[styles.skeletonCard, { opacity }]}>
      <View style={styles.skeletonHeader}>
        <View style={styles.skeletonAvatar} />
        <View style={styles.skeletonMeta}>
          <View style={[styles.skeletonLine, { width: '48%' }]} />
          <View style={[styles.skeletonLine, { width: '28%', marginTop: 6 }]} />
        </View>
      </View>
      <View style={[styles.skeletonLine, { width: '88%', marginHorizontal: 16 }]} />
      <View style={[styles.skeletonLine, { width: '65%', marginHorizontal: 16, marginTop: 8, marginBottom: 16 }]} />
    </Animated.View>
  );
}

function SkeletonFeed() {
  return (
    <View>
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </View>
  );
}

function EmptyFeed() {
  return (
    <View style={styles.empty}>
      <Ionicons name="newspaper-outline" size={52} color={Colors.grayLight} />
      <Text style={styles.emptyTitle}>No posts yet</Text>
      <Text style={styles.emptySub}>Be the first to share something with your campus!</Text>
    </View>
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
  skeletonCard: {
    backgroundColor: Colors.white,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
    paddingTop: 14,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
    gap: 10,
  },
  skeletonAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.grayLight,
  },
  skeletonMeta: {
    flex: 1,
  },
  skeletonLine: {
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.grayLight,
  },
});
