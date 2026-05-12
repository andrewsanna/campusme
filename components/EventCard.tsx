import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { toggleEventRsvp } from '@/lib/firestore';
import { addEventToCalendar } from '@/lib/calendar';
import { formatEventDate, formatEventTime, getAvatarColor } from '@/lib/utils';
import { Colors } from '@/constants/colors';
import type { Event } from '@/types';

interface EventCardProps {
  event: Event;
  currentUserId: string;
  onPress: () => void;
}

export default function EventCard({ event, currentUserId, onPress }: EventCardProps) {
  const [isRsvped, setIsRsvped] = useState(event.rsvps.includes(currentUserId));
  const [rsvpCount, setRsvpCount] = useState(event.rsvps.length);

  useEffect(() => {
    setIsRsvped(event.rsvps.includes(currentUserId));
    setRsvpCount(event.rsvps.length);
  }, [event.rsvps.length, currentUserId]);

  async function handleRsvp() {
    const next = !isRsvped;
    setIsRsvped(next);
    setRsvpCount((c) => (next ? c + 1 : c - 1));
    try {
      await toggleEventRsvp(event.id!, currentUserId, isRsvped);
      if (next) addEventToCalendar(event);
    } catch {
      setIsRsvped(isRsvped);
      setRsvpCount(event.rsvps.length);
    }
  }

  const startDate = event.startTime.toDate();
  const isFull = event.maxAttendees != null && rsvpCount >= event.maxAttendees;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.92}>
      {/* Cover image */}
      {event.coverImageURL ? (
        <Image source={{ uri: event.coverImageURL }} style={styles.cover} contentFit="cover" />
      ) : (
        <View style={[styles.cover, styles.coverPlaceholder]}>
          <Ionicons name="calendar" size={32} color={Colors.white} style={{ opacity: 0.8 }} />
        </View>
      )}

      <View style={styles.body}>
        {/* Date badge */}
        <View style={styles.dateBadge}>
          <Text style={styles.dateBadgeMonth}>
            {startDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
          </Text>
          <Text style={styles.dateBadgeDay}>{startDate.getDate()}</Text>
        </View>

        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>{event.title}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={13} color={Colors.grayMid} />
            <Text style={styles.metaText}>
              {formatEventDate(startDate)} · {formatEventTime(startDate)}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={13} color={Colors.grayMid} />
            <Text style={styles.metaText} numberOfLines={1}>{event.location}</Text>
          </View>

          <View style={styles.footer}>
            <View style={styles.attendeeRow}>
              {event.rsvps.slice(0, 3).map((uid, i) => (
                <View
                  key={uid}
                  style={[
                    styles.miniAvatar,
                    { backgroundColor: getAvatarColor(uid), marginLeft: i > 0 ? -6 : 0 },
                  ]}
                />
              ))}
              {rsvpCount > 0 && (
                <Text style={styles.rsvpCountText}>
                  {rsvpCount} {rsvpCount === 1 ? 'going' : 'going'}
                </Text>
              )}
              {isFull && <Text style={styles.fullTag}>Full</Text>}
            </View>

            <TouchableOpacity
              style={[styles.rsvpBtn, isRsvped && styles.rsvpBtnActive]}
              onPress={handleRsvp}
              activeOpacity={0.8}
              disabled={isFull && !isRsvped}
            >
              <Ionicons
                name={isRsvped ? 'checkmark-circle' : 'add-circle-outline'}
                size={14}
                color={isRsvped ? Colors.white : Colors.primary}
              />
              <Text style={[styles.rsvpText, isRsvped && styles.rsvpTextActive]}>
                {isRsvped ? "RSVP'd" : isFull ? 'Full' : 'RSVP'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  cover: {
    width: '100%',
    height: 140,
  },
  coverPlaceholder: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexDirection: 'row',
    padding: 14,
    gap: 12,
  },
  dateBadge: {
    width: 44,
    alignItems: 'center',
    paddingTop: 2,
  },
  dateBadgeMonth: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  dateBadgeDay: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.black,
    lineHeight: 28,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.black,
    lineHeight: 22,
    marginBottom: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: Colors.grayMid,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  attendeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  miniAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.white,
  },
  rsvpCountText: {
    fontSize: 12,
    color: Colors.grayMid,
  },
  fullTag: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FF6B6B',
    backgroundColor: '#FFF0F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rsvpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  rsvpBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  rsvpText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  rsvpTextActive: {
    color: Colors.white,
  },
});
