import { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { useGroups } from '@/hooks/useGroups';
import GroupCard from '@/components/GroupCard';
import { Colors } from '@/constants/colors';
import type { Group } from '@/types';

type Tab = 'discover' | 'my';

const CATEGORIES = ['All', 'Academic', 'Sports', 'Arts', 'Social', 'Pre-Professional'];

export default function GroupsScreen() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const router = useRouter();

  const { allGroups, myGroups, loading, refresh } = useGroups(
    profile?.university ?? null,
    user?.uid ?? null,
  );

  const [activeTab, setActiveTab] = useState<Tab>('discover');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    refresh();
    setTimeout(() => setRefreshing(false), 800);
  }, [refresh]);

  const baseList = activeTab === 'discover' ? allGroups : myGroups;

  const displayGroups = useMemo(() => {
    let filtered = baseList;
    if (selectedCategory !== 'All') {
      filtered = filtered.filter((g) => g.category === selectedCategory);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter((g) => g.name.toLowerCase().includes(q));
    }
    return filtered;
  }, [baseList, selectedCategory, search]);

  function renderGroup({ item }: { item: Group }) {
    return (
      <GroupCard
        group={item}
        currentUserId={user!.uid}
        mode={activeTab === 'my' ? 'my' : 'discover'}
        onPress={() => router.push(`/group/${item.id}`)}
        onMembershipChanged={refresh}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Groups</Text>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={16} color={Colors.grayMid} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search groups…"
          placeholderTextColor={Colors.grayMid}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>

      {/* Category pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pills}
        style={styles.pillsRow}
      >
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.pill, selectedCategory === cat && styles.pillActive]}
            onPress={() => setSelectedCategory(cat)}
            activeOpacity={0.75}
          >
            <Text style={[styles.pillText, selectedCategory === cat && styles.pillTextActive]}>
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TabPill
          label="Discover"
          active={activeTab === 'discover'}
          onPress={() => setActiveTab('discover')}
        />
        <TabPill
          label="My Groups"
          active={activeTab === 'my'}
          onPress={() => setActiveTab('my')}
          badge={myGroups.length}
        />
      </View>

      {/* List */}
      {loading || profileLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : activeTab === 'my' && myGroups.length === 0 ? (
        <View style={styles.emptyMy}>
          <Ionicons name="people-circle-outline" size={56} color={Colors.grayLight} />
          <Text style={styles.emptyTitle}>No groups yet</Text>
          <Text style={styles.emptySub}>Find groups to join in the Discover tab.</Text>
          <TouchableOpacity
            style={styles.discoverCta}
            onPress={() => {
              setActiveTab('discover');
              setSelectedCategory('All');
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.discoverCtaText}>Discover Groups</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={displayGroups}
          keyExtractor={(item) => item.id!}
          renderItem={renderGroup}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={48} color={Colors.grayLight} />
              <Text style={styles.emptyTitle}>No groups found</Text>
              <Text style={styles.emptySub}>Try a different search or category.</Text>
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          contentContainerStyle={[
            styles.listContent,
            displayGroups.length === 0 && styles.emptyContainer,
          ]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

function TabPill({
  label,
  active,
  onPress,
  badge,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  badge?: number;
}) {
  return (
    <TouchableOpacity
      style={[styles.tab, active && styles.tabActive]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
      {badge != null && badge > 0 && (
        <View style={[styles.badge, active && styles.badgeActive]}>
          <Text style={[styles.badgeText, active && styles.badgeTextActive]}>{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: Colors.white,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1.5,
    borderColor: Colors.grayLight,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.black,
  },
  pillsRow: {
    backgroundColor: Colors.white,
  },
  pills: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  pillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.grayMid,
  },
  pillTextActive: {
    color: Colors.white,
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  tabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.grayMid,
  },
  tabTextActive: {
    color: Colors.white,
  },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.grayLight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeActive: {
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.grayMid,
  },
  badgeTextActive: {
    color: Colors.white,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingTop: 14,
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
  emptyMy: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  discoverCta: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 24,
  },
  discoverCtaText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.white,
  },
});
