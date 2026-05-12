import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toggleEventRsvp } from '@/lib/firestore';
import { addEventToCalendar } from '@/lib/calendar';
import { formatEventDate, formatEventTime, getAvatarColor } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { Colors } from '@/constants/colors';
import type { Event } from '@/types';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [rsvping, setRsvping] = useState(false);

  useEffect(() => {
    if (!id) return;
    const unsub = onSnapshot(doc(db, 'events', id), (snap) => {
      if (snap.exists()) {
        setEvent({ id: snap.id, ...snap.data() } as Event);
      }
      setLoading(false);
    });
    return unsub;
  }, [id]);

  async function handleRsvp() {
    if (!user || !event?.id || rsvping) return;
    const isRsvped = event.rsvps.includes(user.uid);
    setRsvping(true);
    try {
      await toggleEventRsvp(event.id, user.uid, isRsvped);
      if (!isRsvped) addEventToCalendar(event);
    } catch {
      Alert.alert('Something went wrong', 'Please try again.');
    } finally {
      setRsvping(false);
    }
  }

  function openMaps() {
    if (!event) return;
    const query = encodeURIComponent(event.location);
    const url =
      Platform.OS === 'ios'
        ? `maps://maps.apple.com/?q=${query}`
        : `geo:0,0?q=${query}`;
    Linking.openURL(url).catch(() =>
      Linking.openURL(`https://maps.google.com/?q=${query}`),
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  if (!event) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.notFoundText}>Event not found.</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backLink}>Go back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isRsvped = user ? event.rsvps.includes(user.uid) : false;
  const startDate = event.startTime.toDate();
  const endDate = event.endTime.toDate();
  const isFull = event.maxAttendees != null && event.rsvps.length >= event.maxAttendees;

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} bounces>
        {/* Cover */}
        <View style={styles.coverContainer}>
          {event.coverImageURL ? (
            <Image
              source={{ uri: event.coverImageURL }}
              style={styles.cover}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.cover, styles.coverPlaceholder]}>
              <Ionicons name="calendar" size={56} color={Colors.white} style={{ opacity: 0.7 }} />
            </View>
          )}
          <SafeAreaView edges={['top']} style={styles.coverOverlay}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={22} color={Colors.white} />
            </TouchableOpacity>
          </SafeAreaView>
        </View>

        <View style={styles.content}>
          {/* Title */}
          <Text style={styles.title}>{event.title}</Text>
          <Text style={styles.author}>By {event.authorName}</Text>

          {/* Date & time */}
          <View style={styles.section}>
            <View style={styles.infoRow}>
              <View style={styles.iconWrap}>
                <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Date</Text>
                <Text style={styles.infoValue}>{formatEventDate(startDate)}</Text>
              </View>
            </View>
            <View style={styles.infoRow}>
              <View style={styles.iconWrap}>
                <Ionicons name="time-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Time</Text>
                <Text style={styles.infoValue}>
                  {formatEventTime(startDate)} – {formatEventTime(endDate)}
                </Text>
              </View>
            </View>

            {/* Location — tappable */}
            <TouchableOpacity style={styles.infoRow} onPress={openMaps} activeOpacity={0.7}>
              <View style={styles.iconWrap}>
                <Ionicons name="location-outline" size={20} color={Colors.primary} />
              </View>
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Location</Text>
                <Text style={[styles.infoValue, styles.locationLink]}>{event.location}</Text>
              </View>
              <Ionicons name="open-outline" size={16} color={Colors.grayMid} />
            </TouchableOpacity>
          </View>

          {/* Attendees */}
          {event.rsvps.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                {event.rsvps.length} {event.rsvps.length === 1 ? 'person' : 'people'} going
                {event.maxAttendees ? ` · ${event.maxAttendees} max` : ''}
              </Text>
              <AttendeeAvatars rsvps={event.rsvps} />
            </View>
          )}

          {/* Description */}
          {event.description ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About this event</Text>
              <Text style={styles.description}>{event.description}</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* RSVP button pinned to bottom */}
      <SafeAreaView edges={['bottom']} style={styles.bottomBar}>
        <TouchableOpacity
          style={[
            styles.rsvpBtn,
            isRsvped && styles.rsvpBtnActive,
            (isFull && !isRsvped) && styles.rsvpBtnDisabled,
          ]}
          onPress={handleRsvp}
          disabled={rsvping || (isFull && !isRsvped)}
          activeOpacity={0.85}
        >
          {rsvping ? (
            <ActivityIndicator size="small" color={isRsvped ? Colors.white : Colors.primary} />
          ) : (
            <>
              <Ionicons
                name={isRsvped ? 'checkmark-circle' : 'add-circle-outline'}
                size={20}
                color={isRsvped ? Colors.white : isFull ? Colors.grayMid : Colors.primary}
              />
              <Text style={[styles.rsvpText, isRsvped && styles.rsvpTextActive, (isFull && !isRsvped) && styles.rsvpTextDisabled]}>
                {isRsvped ? "You're going!" : isFull ? 'Event is full' : 'RSVP to this event'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

function AttendeeAvatars({ rsvps }: { rsvps: string[] }) {
  const visible = rsvps.slice(0, 5);
  const overflow = rsvps.length - visible.length;

  return (
    <View style={styles.avatarRow}>
      {visible.map((uid, i) => (
        <View
          key={uid}
          style={[
            styles.avatar,
            { backgroundColor: getAvatarColor(uid), marginLeft: i > 0 ? -10 : 0 },
          ]}
        />
      ))}
      {overflow > 0 && (
        <View style={[styles.avatar, { marginLeft: -10, backgroundColor: Colors.grayMid }]}>
          <Text style={styles.overflowText}>+{overflow}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    gap: 12,
  },
  notFoundText: {
    fontSize: 16,
    color: Colors.grayMid,
  },
  backLink: {
    fontSize: 15,
    color: Colors.primary,
    fontWeight: '600',
  },
  coverContainer: {
    position: 'relative',
  },
  cover: {
    width: '100%',
    height: 260,
  },
  coverPlaceholder: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  backBtn: {
    margin: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 20,
    gap: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.black,
    lineHeight: 30,
  },
  author: {
    fontSize: 14,
    color: Colors.grayMid,
    marginTop: 4,
    marginBottom: 8,
  },
  section: {
    marginTop: 20,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.grayDark,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: `${Colors.primary}18`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    flex: 1,
    gap: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: Colors.grayMid,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 15,
    color: Colors.black,
    fontWeight: '500',
  },
  locationLink: {
    color: Colors.primary,
    textDecorationLine: 'underline',
  },
  description: {
    fontSize: 15,
    color: Colors.grayDark,
    lineHeight: 24,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: Colors.white,
  },
  overflowText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  rsvpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.primary,
    marginBottom: 4,
  },
  rsvpBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  rsvpBtnDisabled: {
    borderColor: Colors.grayLight,
    backgroundColor: Colors.grayLight,
  },
  rsvpText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  rsvpTextActive: {
    color: Colors.white,
  },
  rsvpTextDisabled: {
    color: Colors.grayMid,
  },
});
