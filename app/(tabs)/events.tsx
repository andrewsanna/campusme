import { useState, useEffect, useCallback } from 'react';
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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { onSnapshot } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { buildUpcomingEventsQuery } from '@/lib/firestore';
import EventCard from '@/components/EventCard';
import CreateEventSheet from '@/components/CreateEventSheet';
import { Colors } from '@/constants/colors';
import type { Event } from '@/types';

type Tab = 'upcoming' | 'rsvped';

export default function EventsScreen() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const router = useRouter();

  const [events, setEvents] = useState<Event[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('upcoming');
  const [showCreate, setShowCreate] = useState(false);

  const canCreateEvent =
    profile?.role === 'admin' || profile?.role === 'professor';

  useEffect(() => {
    if (!user || profileLoading || !profile?.university) return;

    setEventsLoading(true);
    const q = buildUpcomingEventsQuery(profile.university);

    const unsub = onSnapshot(
      q,
      (snap) => {
        setEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Event)));
        setEventsLoading(false);
        setRefreshing(false);
      },
      () => {
        setEventsLoading(false);
        setRefreshing(false);
      },
    );

    return unsub;
  }, [user, profileLoading, profile?.university, refreshKey]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
  }, []);

  const displayEvents =
    activeTab === 'upcoming'
      ? events
      : events.filter((e) => user && e.rsvps.includes(user.uid));

  function renderItem({ item }: { item: Event }) {
    return (
      <EventCard
        event={item}
        currentUserId={user!.uid}
        onPress={() => router.push(`/event/${item.id}`)}
      />
    );
  }

  function ListEmpty() {
    if (eventsLoading || profileLoading) return null;
    return (
      <View style={styles.empty}>
        <Ionicons name="calendar-outline" size={52} color={Colors.grayLight} />
        <Text style={styles.emptyTitle}>
          {activeTab === 'rsvped' ? 'No RSVPs yet' : 'No upcoming events'}
        </Text>
        <Text style={styles.emptySub}>
          {activeTab === 'rsvped'
            ? "RSVP to events and they'll show up here."
            : 'Check back soon for campus events.'}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>Events</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TabPill
          label="Upcoming"
          active={activeTab === 'upcoming'}
          onPress={() => setActiveTab('upcoming')}
        />
        <TabPill
          label="My RSVPs"
          active={activeTab === 'rsvped'}
          onPress={() => setActiveTab('rsvped')}
          badge={
            user ? events.filter((e) => e.rsvps.includes(user.uid)).length : 0
          }
        />
      </View>

      {/* List */}
      {eventsLoading || profileLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={displayEvents}
          keyExtractor={(item) => item.id!}
          renderItem={renderItem}
          ListEmptyComponent={ListEmpty}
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
            displayEvents.length === 0 && styles.emptyContainer,
          ]}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB — admin/professor only */}
      {canCreateEvent && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() => setShowCreate(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={28} color={Colors.white} />
        </TouchableOpacity>
      )}

      {canCreateEvent && profile && (
        <CreateEventSheet
          visible={showCreate}
          onClose={() => setShowCreate(false)}
          authorId={user!.uid}
          authorName={profile.displayName}
          universityId={profile.university}
          onEventCreated={handleRefresh}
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
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  logo: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.black,
    letterSpacing: -0.5,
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
