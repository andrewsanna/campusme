import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  FlatList, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { query, where, getDocs, onSnapshot, orderBy } from 'firebase/firestore';
import { usersCol } from '@/lib/firestore';
import { getRecommendedUsers, type ScoredUser } from '@/lib/discovery';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { useFollow } from '@/hooks/useFollow';
import UserCard from '@/components/UserCard';
import { Avatar } from '@/components/PostCard';
import { Colors } from '@/constants/colors';
import type { UserProfile } from '@/types';

type FilterMode = null | 'major' | 'dorm' | 'year';

export default function PeopleScreen() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const router = useRouter();
  const { followingUids, follow, unfollow } = useFollow();

  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [recommended, setRecommended] = useState<ScoredUser[]>([]);
  const [recsLoading, setRecsLoading] = useState(true);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [filterMode, setFilterMode] = useState<FilterMode>(null);

  // Load all university users once
  useEffect(() => {
    if (!profile) return;
    const q = query(usersCol, where('university', '==', profile.university));
    const unsub = onSnapshot(q, (snap) => {
      setAllUsers(snap.docs.map((d) => d.data() as UserProfile));
    });
    return unsub;
  }, [profile?.university]);

  // Load recommendations
  useEffect(() => {
    if (!profile || followingUids === undefined) return;
    setRecsLoading(true);
    getRecommendedUsers(profile, followingUids)
      .then(setRecommended)
      .catch(() => {})
      .finally(() => setRecsLoading(false));
  }, [profile?.uid, followingUids.size]);

  // Firestore prefix search on displayName
  useEffect(() => {
    if (!search.trim() || !profile) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const q = query(
      usersCol,
      where('university', '==', profile.university),
      where('displayName', '>=', search),
      where('displayName', '<=', search + ''),
    );
    getDocs(q).then((snap) => {
      const results = snap.docs
        .map((d) => d.data() as UserProfile)
        .filter((u) => u.uid !== user?.uid);
      // Also filter by major if the search could match a major
      const majorMatches = allUsers.filter(
        (u) => u.uid !== user?.uid && u.major.toLowerCase().includes(search.toLowerCase()),
      );
      const combined = [...results, ...majorMatches.filter(m => !results.find(r => r.uid === m.uid))];
      setSearchResults(combined);
      setSearching(false);
    }).catch(() => setSearching(false));
  }, [search, profile?.university]);

  const filteredUsers = allUsers.filter((u) => {
    if (u.uid === user?.uid) return false;
    if (!filterMode) return true;
    if (filterMode === 'major') return profile && u.major === profile.major;
    if (filterMode === 'dorm') {
      const myBuilding = profile?.dormFloor.split('–')[0].trim() ?? '';
      const theirBuilding = u.dormFloor.split('–')[0].trim();
      return myBuilding && theirBuilding === myBuilding;
    }
    if (filterMode === 'year') return profile && u.graduationYear === profile.graduationYear;
    return true;
  });

  function renderSearchResult({ item }: { item: UserProfile }) {
    return (
      <TouchableOpacity
        style={styles.resultRow}
        onPress={() => router.push(`/profile/${item.uid}`)}
        activeOpacity={0.8}
      >
        <Avatar name={item.displayName} photoURL={item.photoURL} size={44} />
        <View style={styles.resultInfo}>
          <Text style={styles.resultName}>{item.displayName}</Text>
          <Text style={styles.resultMeta}>{item.major}{item.graduationYear ? ` · ${item.graduationYear}` : ''}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.grayMid} />
      </TouchableOpacity>
    );
  }

  function renderFilteredUser({ item }: { item: UserProfile }) {
    return (
      <TouchableOpacity
        style={styles.resultRow}
        onPress={() => router.push(`/profile/${item.uid}`)}
        activeOpacity={0.8}
      >
        <Avatar name={item.displayName} photoURL={item.photoURL} size={44} />
        <View style={styles.resultInfo}>
          <Text style={styles.resultName}>{item.displayName}</Text>
          <Text style={styles.resultMeta}>{item.major}{item.graduationYear ? ` · ${item.graduationYear}` : ''}</Text>
          {item.dormFloor ? <Text style={styles.resultDorm}>{item.dormFloor}</Text> : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.grayMid} />
      </TouchableOpacity>
    );
  }

  const showSearch = search.trim().length > 0;
  const showFilter = !showSearch && filterMode !== null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>People</Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={16} color={Colors.grayMid} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or major…"
          placeholderTextColor={Colors.grayMid}
          value={search}
          onChangeText={setSearch}
          clearButtonMode="while-editing"
        />
        {searching && <ActivityIndicator size="small" color={Colors.primary} />}
      </View>

      {showSearch ? (
        /* Search results */
        <FlatList
          data={searchResults}
          keyExtractor={(item) => item.uid}
          renderItem={renderSearchResult}
          ListEmptyComponent={
            !searching ? (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>No users found for "{search}"</Text>
              </View>
            ) : null
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          {/* Suggested for you */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Suggested for you</Text>
            {recsLoading ? (
              <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
            ) : recommended.length === 0 ? (
              <Text style={styles.emptyText}>No suggestions yet. Join groups to find people!</Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalScroll}
              >
                {recommended.map((u) => (
                  <UserCard
                    key={u.uid}
                    user={u}
                    isFollowing={followingUids.has(u.uid)}
                    onPress={() => router.push(`/profile/${u.uid}`)}
                    onFollow={() => follow(u)}
                    onUnfollow={() => unfollow(u.uid)}
                  />
                ))}
                <View style={{ width: 12 }} />
              </ScrollView>
            )}
          </View>

          {/* Browse by */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Browse by</Text>
            <View style={styles.filterChips}>
              {([
                { mode: 'major' as FilterMode, label: 'Same Major', icon: 'school-outline' },
                { mode: 'dorm' as FilterMode, label: 'Same Dorm', icon: 'home-outline' },
                { mode: 'year' as FilterMode, label: 'Same Year', icon: 'calendar-outline' },
              ] as { mode: FilterMode; label: string; icon: string }[]).map(({ mode, label, icon }) => (
                <TouchableOpacity
                  key={mode as string}
                  style={[styles.chip, filterMode === mode && styles.chipActive]}
                  onPress={() => setFilterMode(filterMode === mode ? null : mode)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={icon as any}
                    size={14}
                    color={filterMode === mode ? Colors.white : Colors.grayMid}
                  />
                  <Text style={[styles.chipText, filterMode === mode && styles.chipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Filtered list */}
          {showFilter && (
            <View style={styles.section}>
              <Text style={styles.sectionSubtitle}>
                {filterMode === 'major' && `${profile?.major} students`}
                {filterMode === 'dorm' && `${profile?.dormFloor.split('–')[0].trim()} residents`}
                {filterMode === 'year' && `Class of ${profile?.graduationYear}`}
                {' '}({filteredUsers.length})
              </Text>
              {filteredUsers.map((item) => (
                <View key={item.uid}>{renderFilteredUser({ item })}</View>
              ))}
              {filteredUsers.length === 0 && (
                <Text style={styles.emptyText}>No matching students found.</Text>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8FA' },
  header: {
    paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10,
    backgroundColor: Colors.white,
  },
  headerTitle: {
    fontSize: 22, fontWeight: '800', color: Colors.black, letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginVertical: 10,
    backgroundColor: Colors.white, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 9,
    borderWidth: 1.5, borderColor: Colors.grayLight,
  },
  searchInput: { flex: 1, fontSize: 15, color: Colors.black },
  section: { paddingTop: 20 },
  sectionTitle: {
    fontSize: 16, fontWeight: '700', color: Colors.black,
    paddingHorizontal: 16, marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 13, fontWeight: '600', color: Colors.grayMid,
    paddingHorizontal: 16, marginBottom: 4,
  },
  horizontalScroll: { paddingLeft: 16, paddingBottom: 4, paddingTop: 2 },
  filterChips: {
    flexDirection: 'row', gap: 8, paddingHorizontal: 16,
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 7, paddingHorizontal: 14,
    borderRadius: 20, borderWidth: 1.5, borderColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontWeight: '500', color: Colors.grayMid },
  chipTextActive: { color: Colors.white, fontWeight: '600' },
  listContent: { paddingVertical: 8 },
  resultRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  resultInfo: { flex: 1 },
  resultName: { fontSize: 15, fontWeight: '600', color: Colors.black },
  resultMeta: { fontSize: 12, color: Colors.grayMid, marginTop: 1 },
  resultDorm: { fontSize: 11, color: Colors.grayMid, marginTop: 1 },
  empty: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 32 },
  emptyText: { fontSize: 14, color: Colors.grayMid, textAlign: 'center', paddingHorizontal: 16 },
});
