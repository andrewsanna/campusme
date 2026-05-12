import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  ActivityIndicator, Dimensions, Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  collection, query, where, getDocs, onSnapshot, doc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { usersCol, postsCol, groupsCol } from '@/lib/firestore';
import { followUser, unfollowUser, isFollowing, getOrCreateConversation } from '@/lib/social';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { Avatar } from '@/components/PostCard';
import { getAvatarColor, getInitials } from '@/lib/utils';
import { Colors } from '@/constants/colors';
import type { UserProfile, Group } from '@/types';
import type { EnrichedPost } from '@/hooks/useFeed';

const SCREEN_W = Dimensions.get('window').width;
const PHOTO_SIZE = (SCREEN_W - 2) / 3;

export default function ProfileScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const { user } = useAuth();
  const { profile: myProfile } = useProfile();
  const router = useRouter();

  const isOwnProfile = uid === user?.uid;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [posts, setPosts] = useState<EnrichedPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [followingCount, setFollowingCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [following, setFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [mutualGroups, setMutualGroups] = useState<Group[]>([]);

  // Load profile
  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(doc(db, 'users', uid), (snap) => {
      setProfile(snap.exists() ? (snap.data() as UserProfile) : null);
      setProfileLoading(false);
    });
    return unsub;
  }, [uid]);

  // Load posts
  useEffect(() => {
    if (!uid) return;
    setPostsLoading(true);
    const q = query(postsCol, where('authorId', '==', uid));
    const unsub = onSnapshot(q, (snap) => {
      const p = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as EnrichedPost))
        .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
      setPosts(p);
      setPostsLoading(false);
    }, () => setPostsLoading(false));
    return unsub;
  }, [uid]);

  // Load follow counts + follow state
  useEffect(() => {
    if (!uid || !user) return;
    getDocs(collection(db, 'users', uid, 'following')).then((s) => setFollowingCount(s.size));
    getDocs(collection(db, 'users', uid, 'followers')).then((s) => setFollowersCount(s.size));
    if (!isOwnProfile) {
      isFollowing(user.uid, uid).then(setFollowing);
    }
  }, [uid, user?.uid, isOwnProfile]);

  // Mutual groups (only for others' profiles)
  useEffect(() => {
    if (isOwnProfile || !uid || !user) return;
    getDocs(query(groupsCol, where('members', 'array-contains', uid))).then((snap) => {
      const theirGroups = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Group));
      const mutual = theirGroups.filter((g) => g.members.includes(user.uid));
      setMutualGroups(mutual.slice(0, 5));
    });
  }, [uid, user?.uid, isOwnProfile]);

  async function handleFollowToggle() {
    if (!user || !profile || !myProfile || followLoading) return;
    setFollowLoading(true);
    const wasFollowing = following;
    setFollowing(!wasFollowing);
    setFollowersCount((c) => (wasFollowing ? c - 1 : c + 1));
    try {
      if (wasFollowing) {
        await unfollowUser(user.uid, uid);
      } else {
        await followUser(
          { uid: user.uid, displayName: user.displayName ?? myProfile.displayName, photoURL: user.photoURL ?? null },
          { uid: profile.uid, displayName: profile.displayName, photoURL: profile.photoURL },
        );
      }
    } catch {
      setFollowing(wasFollowing);
      setFollowersCount((c) => (wasFollowing ? c + 1 : c - 1));
    } finally {
      setFollowLoading(false);
    }
  }

  async function handleMessage() {
    if (!user || !profile || !myProfile) return;
    try {
      const convId = await getOrCreateConversation(
        { uid: user.uid, displayName: user.displayName ?? myProfile.displayName, photoURL: user.photoURL ?? null },
        { uid: profile.uid, displayName: profile.displayName, photoURL: profile.photoURL },
      );
      router.push(`/messages/${convId}`);
    } catch {
      Alert.alert('Error', 'Could not open conversation.');
    }
  }

  if (profileLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}><Text style={styles.grayText}>User not found.</Text></View>
      </SafeAreaView>
    );
  }

  const photoPosts = posts.filter((p) => p.type === 'photo' && p.mediaURL);
  const otherPosts = posts.filter((p) => !(p.type === 'photo' && p.mediaURL));
  const avatarBg = getAvatarColor(profile.displayName);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={Colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{profile.displayName}</Text>
        {isOwnProfile ? (
          <TouchableOpacity onPress={() => router.push('/profile/edit')} hitSlop={8}>
            <Ionicons name="create-outline" size={22} color={Colors.primary} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Profile header */}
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

          {/* Role-specific info */}
          {profile.role === 'professor' && profile.officeHours ? (
            <View style={styles.officeRow}>
              <Ionicons name="time-outline" size={13} color={Colors.grayMid} />
              <Text style={styles.officeText}>Office hours: {profile.officeHours}</Text>
            </View>
          ) : null}
          {profile.role === 'professor' && profile.officeNumber ? (
            <View style={styles.officeRow}>
              <Ionicons name="location-outline" size={13} color={Colors.grayMid} />
              <Text style={styles.officeText}>{profile.officeNumber}</Text>
            </View>
          ) : null}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <TouchableOpacity style={styles.stat} onPress={() => {}}>
            <Text style={styles.statNum}>{posts.length}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.stat}
            onPress={() => router.push({ pathname: '/follow-list', params: { uid, type: 'following' } })}
          >
            <Text style={styles.statNum}>{followingCount}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.stat}
            onPress={() => router.push({ pathname: '/follow-list', params: { uid, type: 'followers' } })}
          >
            <Text style={styles.statNum}>{followersCount}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </TouchableOpacity>
        </View>

        {/* Action buttons */}
        {!isOwnProfile && (
          <View style={styles.actionBtns}>
            <TouchableOpacity
              style={[styles.actionBtn, following && styles.actionBtnActive]}
              onPress={handleFollowToggle}
              disabled={followLoading}
              activeOpacity={0.85}
            >
              <Ionicons
                name={following ? 'checkmark' : 'person-add-outline'}
                size={16}
                color={following ? Colors.white : Colors.primary}
              />
              <Text style={[styles.actionBtnText, following && styles.actionBtnTextActive]}>
                {following ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.msgBtn} onPress={handleMessage} activeOpacity={0.85}>
              <Ionicons name="chatbubble-outline" size={16} color={Colors.primary} />
              <Text style={styles.msgBtnText}>Message</Text>
            </TouchableOpacity>
          </View>
        )}

        {isOwnProfile && (
          <TouchableOpacity
            style={styles.editProfileBtn}
            onPress={() => router.push('/profile/edit')}
            activeOpacity={0.85}
          >
            <Text style={styles.editProfileBtnText}>Edit Profile</Text>
          </TouchableOpacity>
        )}

        {/* Mutual groups */}
        {!isOwnProfile && mutualGroups.length > 0 && (
          <View style={styles.mutualSection}>
            <Text style={styles.mutualLabel}>
              You're both in{' '}
              <Text style={styles.mutualNames}>
                {mutualGroups.map((g) => g.name).join(', ')}
              </Text>
            </Text>
          </View>
        )}

        {/* Photo grid */}
        {postsLoading ? (
          <View style={styles.postsLoading}>
            <ActivityIndicator color={Colors.primary} />
          </View>
        ) : (
          <>
            {photoPosts.length > 0 && (
              <>
                <View style={styles.postsSectionHeader}>
                  <Text style={styles.postsSectionTitle}>Photos</Text>
                </View>
                <View style={styles.photoGrid}>
                  {photoPosts.map((post) => (
                    <TouchableOpacity key={post.id} style={styles.photoCell} activeOpacity={0.9}>
                      <Image
                        source={{ uri: post.mediaURL! }}
                        style={styles.photo}
                        contentFit="cover"
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {otherPosts.length > 0 && (
              <>
                <View style={styles.postsSectionHeader}>
                  <Text style={styles.postsSectionTitle}>Posts</Text>
                </View>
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
  grayText: { fontSize: 15, color: Colors.grayMid },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: Colors.black, textAlign: 'center', marginHorizontal: 8 },
  scrollContent: { paddingBottom: 60 },
  profileHeader: {
    backgroundColor: Colors.white, alignItems: 'center',
    paddingTop: 28, paddingBottom: 20, paddingHorizontal: 24, gap: 6,
  },
  avatar: { width: 120, height: 120, borderRadius: 60, marginBottom: 8 },
  avatarInitials: { fontSize: 42, fontWeight: '700', color: Colors.white },
  displayName: { fontSize: 22, fontWeight: '800', color: Colors.black },
  major: { fontSize: 15, color: Colors.grayMid, fontWeight: '500' },
  dorm: { fontSize: 13, color: Colors.grayMid },
  bio: { fontSize: 14, color: Colors.grayDark, textAlign: 'center', lineHeight: 20, marginTop: 6, maxWidth: 280 },
  officeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  officeText: { fontSize: 12, color: Colors.grayMid },
  statsRow: {
    flexDirection: 'row', backgroundColor: Colors.white,
    borderTopWidth: 1, borderTopColor: Colors.grayLight,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  statNum: { fontSize: 20, fontWeight: '700', color: Colors.black },
  statLabel: { fontSize: 12, color: Colors.grayMid, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: Colors.grayLight, marginVertical: 12 },
  actionBtns: {
    flexDirection: 'row', gap: 10,
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.primary,
  },
  actionBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  actionBtnText: { fontSize: 14, fontWeight: '600', color: Colors.primary },
  actionBtnTextActive: { color: Colors.white },
  msgBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.grayLight, backgroundColor: Colors.white,
  },
  msgBtnText: { fontSize: 14, fontWeight: '600', color: Colors.primary },
  editProfileBtn: {
    marginHorizontal: 16, marginTop: 14, paddingVertical: 11, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.grayLight, backgroundColor: Colors.white,
    alignItems: 'center',
  },
  editProfileBtnText: { fontSize: 14, fontWeight: '600', color: Colors.black },
  mutualSection: {
    marginHorizontal: 16, marginTop: 14, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: Colors.primary + '12', borderRadius: 10,
  },
  mutualLabel: { fontSize: 13, color: Colors.grayDark, lineHeight: 18 },
  mutualNames: { fontWeight: '600', color: Colors.primary },
  postsLoading: { paddingVertical: 40, alignItems: 'center' },
  postsSectionHeader: {
    paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8,
  },
  postsSectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.black },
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
