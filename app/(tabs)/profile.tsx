import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  ActivityIndicator, Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { query, where, onSnapshot, collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { postsCol } from '@/lib/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { Avatar } from '@/components/PostCard';
import { getAvatarColor, getInitials } from '@/lib/utils';
import { Colors } from '@/constants/colors';
import type { EnrichedPost } from '@/hooks/useFeed';

const SCREEN_W = Dimensions.get('window').width;
const PHOTO_SIZE = (SCREEN_W - 2) / 3;

export default function ProfileTab() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const router = useRouter();

  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [followingCount, setFollowingCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const q = query(postsCol, where('authorId', '==', user.uid));
    const unsub = onSnapshot(q, (snap) => {
      const p = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as EnrichedPost))
        .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
      setPosts(p);
      setPostsLoading(false);
    }, () => setPostsLoading(false));
    return unsub;
  }, [user?.uid]);

  useEffect(() => {
    if (!user) return;
    getDocs(collection(db, 'users', user.uid, 'following')).then((s) => setFollowingCount(s.size));
    getDocs(collection(db, 'users', user.uid, 'followers')).then((s) => setFollowersCount(s.size));
  }, [user?.uid]);

  if (profileLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  if (!profile) return null;

  const photoPosts = posts.filter((p) => p.type === 'photo' && p.mediaURL);
  const otherPosts = posts.filter((p) => !(p.type === 'photo' && p.mediaURL));
  const avatarBg = getAvatarColor(profile.displayName);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{profile.displayName}</Text>
        <TouchableOpacity onPress={() => router.push('/profile/edit')} hitSlop={8}>
          <Ionicons name="create-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Avatar + info */}
        <View style={styles.profileHeader}>
          {profile.photoURL ? (
            <Image source={{ uri: profile.photoURL }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, { backgroundColor: avatarBg, alignItems: 'center', justifyContent: 'center' }]}>
              <Text style={styles.avatarInitials}>{getInitials(profile.displayName)}</Text>
            </View>
          )}
          <Text style={styles.displayName}>{profile.displayName}</Text>
          <Text style={styles.major}>{profile.major}{profile.graduationYear ? ` · ${profile.graduationYear}` : ''}</Text>
          {profile.dormFloor ? <Text style={styles.dorm}>{profile.dormFloor}</Text> : null}
          {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          {profile.interests && profile.interests.length > 0 && (
            <View style={styles.interestRow}>
              {profile.interests.slice(0, 4).map((i) => (
                <View key={i} style={styles.interestPill}>
                  <Text style={styles.interestText}>{i}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{posts.length}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </View>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.stat}
            onPress={() => router.push({ pathname: '/follow-list', params: { uid: user!.uid, type: 'following' } })}
          >
            <Text style={styles.statNum}>{followingCount}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.stat}
            onPress={() => router.push({ pathname: '/follow-list', params: { uid: user!.uid, type: 'followers' } })}
          >
            <Text style={styles.statNum}>{followersCount}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </TouchableOpacity>
        </View>

        {/* Edit button */}
        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => router.push('/profile/edit')}
          activeOpacity={0.85}
        >
          <Text style={styles.editBtnText}>Edit Profile</Text>
        </TouchableOpacity>

        {/* Posts */}
        {postsLoading ? (
          <View style={styles.postsLoading}><ActivityIndicator color={Colors.primary} /></View>
        ) : (
          <>
            {photoPosts.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Photos</Text>
                <View style={styles.photoGrid}>
                  {photoPosts.map((post) => (
                    <TouchableOpacity key={post.id} style={styles.photoCell} activeOpacity={0.9}>
                      <Image source={{ uri: post.mediaURL! }} style={styles.photo} contentFit="cover" />
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            {otherPosts.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Posts</Text>
                {otherPosts.map((post) => (
                  <View key={post.id} style={styles.textPostCard}>
                    <Text style={styles.textPostType}>{post.type.toUpperCase()}</Text>
                    <Text style={styles.textPostContent} numberOfLines={3}>{post.content}</Text>
                  </View>
                ))}
              </>
            )}
            {posts.length === 0 && (
              <View style={styles.noPosts}>
                <Ionicons name="camera-outline" size={40} color={Colors.grayLight} />
                <Text style={styles.noPostsText}>No posts yet</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8FA' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10,
    backgroundColor: Colors.white,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.black, letterSpacing: -0.5 },
  scrollContent: { paddingBottom: 80 },
  profileHeader: {
    backgroundColor: Colors.white, alignItems: 'center',
    paddingTop: 24, paddingBottom: 20, paddingHorizontal: 24, gap: 5,
  },
  avatar: { width: 120, height: 120, borderRadius: 60, marginBottom: 8 },
  avatarInitials: { fontSize: 42, fontWeight: '700', color: Colors.white },
  displayName: { fontSize: 22, fontWeight: '800', color: Colors.black },
  major: { fontSize: 14, color: Colors.grayMid, fontWeight: '500' },
  dorm: { fontSize: 13, color: Colors.grayMid },
  bio: { fontSize: 14, color: Colors.grayDark, textAlign: 'center', lineHeight: 20, marginTop: 6, maxWidth: 280 },
  interestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 8 },
  interestPill: { backgroundColor: Colors.primary + '18', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  interestText: { fontSize: 12, fontWeight: '500', color: Colors.primary },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderTopWidth: 1, borderTopColor: Colors.grayLight,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  statNum: { fontSize: 20, fontWeight: '700', color: Colors.black },
  statLabel: { fontSize: 12, color: Colors.grayMid, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: Colors.grayLight, marginVertical: 12 },
  editBtn: {
    marginHorizontal: 16, marginTop: 14, paddingVertical: 11, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.grayLight, backgroundColor: Colors.white,
    alignItems: 'center',
  },
  editBtnText: { fontSize: 14, fontWeight: '600', color: Colors.black },
  postsLoading: { paddingVertical: 40, alignItems: 'center' },
  sectionTitle: {
    fontSize: 15, fontWeight: '700', color: Colors.black,
    paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8,
  },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  photoCell: { width: PHOTO_SIZE, height: PHOTO_SIZE, borderWidth: 0.5, borderColor: Colors.white },
  photo: { width: '100%', height: '100%' },
  textPostCard: {
    marginHorizontal: 16, marginBottom: 10, padding: 14,
    backgroundColor: Colors.white, borderRadius: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
  },
  textPostType: { fontSize: 10, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  textPostContent: { fontSize: 14, color: Colors.grayDark, lineHeight: 20 },
  noPosts: { alignItems: 'center', paddingTop: 48, gap: 8 },
  noPostsText: { fontSize: 15, color: Colors.grayMid },
});
