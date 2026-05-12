import { useState, useCallback } from 'react';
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
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { useEvents } from '@/hooks/useEvents';
import EventCard from '@/components/EventCard';
import CreateEventSheet from '@/components/CreateEventSheet';
import { Colors } from '@/constants/colors';
import type { Event } from '@/types';

type Tab = 'upcoming' | 'going';

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function EventsScreen() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const router = useRouter();

  const { upcomingEvents, myEvents, loading, refresh } = useEvents(
    profile?.university ?? null,
    user?.uid ?? null,
  );

  const [activeTab, setActiveTab] = useState<Tab>('upcoming');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const canCreateEvent = profile?.role === 'admin' || profile?.role === 'professor';

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    refresh();
    setTimeout(() => setRefreshing(false), 800);
  }, [refresh]);

  const baseEvents = activeTab === 'upcoming' ? upcomingEvents : myEvents;
  const displayEvents = selectedDate
    ? baseEvents.filter((e) => isSameDay(e.startTime.toDate(), selectedDate))
    : baseEvents;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function renderItem({ item }: { item: Event }) {
    return (
      <EventCard
        event={item}
        currentUserId={user!.uid}
        onPress={() => router.push(`/event/${item.id}`)}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Events</Text>
        <Text style={styles.headerMonth}>
          {today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>
      </View>

      {/* Week strip */}
      <WeekStrip
        events={upcomingEvents}
        selectedDate={selectedDate}
        onSelectDate={(d) =>
          setSelectedDate((prev) => (prev && isSameDay(prev, d) ? null : d))
        }
        today={today}
      />

      {/* Tabs */}
      <View style={styles.tabs}>
        <TabPill
          label="Upcoming"
          active={activeTab === 'upcoming'}
          onPress={() => setActiveTab('upcoming')}
        />
        <TabPill
          label="Going"
          active={activeTab === 'going'}
          onPress={() => setActiveTab('going')}
          badge={myEvents.length}
        />
      </View>

      {/* List */}
      {loading || profileLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={displayEvents}
          keyExtractor={(item) => item.id!}
          renderItem={renderItem}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={52} color={Colors.grayLight} />
              <Text style={styles.emptyTitle}>
                {selectedDate
                  ? 'No events on this day'
                  : activeTab === 'going'
                  ? 'No RSVPs yet'
                  : 'No upcoming events'}
              </Text>
              <Text style={styles.emptySub}>
                {selectedDate
                  ? 'Try a different day or tap again to clear the filter.'
                  : activeTab === 'going'
                  ? "RSVP to events and they'll show up here."
                  : 'Check back soon for campus events.'}
              </Text>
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
          onEventCreated={refresh}
        />
      )}
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Week strip
// ---------------------------------------------------------------------------

function WeekStrip({
  events,
  selectedDate,
  onSelectDate,
  today,
}: {
  events: Event[];
  selectedDate: Date | null;
  onSelectDate: (d: Date) => void;
  today: Date;
}) {
  const dow = today.getDay(); // 0 = Sunday
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((dow + 6) % 7));

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { date: d, letter: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i] };
  });

  return (
    <View style={styles.weekStrip}>
      {days.map(({ date, letter }, i) => {
        const isToday = isSameDay(date, today);
        const isSelected = selectedDate ? isSameDay(date, selectedDate) : false;
        const hasEvents = events.some((e) => isSameDay(e.startTime.toDate(), date));

        return (
          <TouchableOpacity
            key={i}
            style={styles.dayBtn}
            onPress={() => onSelectDate(date)}
            activeOpacity={0.7}
          >
            <Text style={[styles.dayLetter, (isToday || isSelected) && styles.dayLetterActive]}>
              {letter}
            </Text>
            <View
              style={[
                styles.dayCircle,
                isToday && !isSelected && styles.dayCircleToday,
                isSelected && styles.dayCircleSelected,
              ]}
            >
              <Text
                style={[
                  styles.dayNum,
                  isToday && !isSelected && styles.dayNumToday,
                  isSelected && styles.dayNumSelected,
                ]}
              >
                {date.getDate()}
              </Text>
            </View>
            <View
              style={[styles.dayDot, hasEvents ? styles.dayDotVisible : styles.dayDotHidden]}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Tab pill
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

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
  headerMonth: {
    fontSize: 13,
    color: Colors.grayMid,
    fontWeight: '500',
    marginTop: 1,
  },

  // Week strip
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  dayBtn: {
    alignItems: 'center',
    gap: 4,
    minWidth: 40,
  },
  dayLetter: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.grayMid,
    textTransform: 'uppercase',
  },
  dayLetterActive: {
    color: Colors.primary,
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleToday: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  dayCircleSelected: {
    backgroundColor: Colors.primary,
  },
  dayNum: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.black,
  },
  dayNumToday: {
    color: Colors.primary,
  },
  dayNumSelected: {
    color: Colors.white,
    fontWeight: '700',
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  dayDotVisible: {
    backgroundColor: Colors.primary,
  },
  dayDotHidden: {
    backgroundColor: 'transparent',
  },

  // Tabs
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

  // List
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

  // FAB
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
