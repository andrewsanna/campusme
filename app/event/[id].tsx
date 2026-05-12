import { useState, useEffect, useRef } from 'react';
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
  TextInput,
  KeyboardAvoidingView,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  doc,
  onSnapshot,
  collection,
  query,
  orderBy,
  addDoc,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toggleEventRsvp } from '@/lib/firestore';
import { addEventToCalendar } from '@/lib/calendar';
import { formatEventDate, formatEventTime, getAvatarColor, timeAgo } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar } from '@/components/PostCard';
import { Colors } from '@/constants/colors';
import type { Event } from '@/types';

interface ChatMessage {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoURL: string | null;
  text: string;
  createdAt: Timestamp;
}

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [rsvping, setRsvping] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sending, setSending] = useState(false);

  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!id) return;
    return onSnapshot(doc(db, 'events', id), (snap) => {
      if (snap.exists()) setEvent({ id: snap.id, ...snap.data() } as Event);
      setLoading(false);
    });
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const q = query(collection(db, 'events', id, 'chat'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ChatMessage)));
    });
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

  async function handleAddToCalendar() {
    if (!event) return;
    try {
      await addEventToCalendar(event);
    } catch {
      Alert.alert('Calendar error', 'Could not add event to calendar.');
    }
  }

  function openMaps() {
    if (!event) return;
    const q = encodeURIComponent(event.location);
    const url = Platform.OS === 'ios' ? `maps://maps.apple.com/?q=${q}` : `geo:0,0?q=${q}`;
    Linking.openURL(url).catch(() => Linking.openURL(`https://maps.google.com/?q=${q}`));
  }

  async function sendChatMessage() {
    if (!chatText.trim() || !user || !id || sending) return;
    const body = chatText.trim();
    setChatText('');
    setSending(true);
    try {
      await addDoc(collection(db, 'events', id, 'chat'), {
        authorId: user.uid,
        authorName: user.displayName ?? 'Anonymous',
        authorPhotoURL: user.photoURL ?? null,
        text: body,
        createdAt: serverTimestamp(),
      });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
    } catch {
      setChatText(body);
    } finally {
      setSending(false);
    }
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
  const longDesc = (event.description ?? '').length > 200;
  const coverBg = event.coverColor ?? Colors.primary;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} bounces>
        {/* Cover */}
        <View style={styles.coverContainer}>
          {event.coverImageURL ? (
            <Image source={{ uri: event.coverImageURL }} style={styles.cover} contentFit="cover" />
          ) : (
            <View style={[styles.cover, { backgroundColor: coverBg }]}>
              <Ionicons name="calendar" size={56} color="rgba(255,255,255,0.7)" />
            </View>
          )}
          <SafeAreaView edges={['top']} style={styles.coverOverlay}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={22} color={Colors.white} />
            </TouchableOpacity>
          </SafeAreaView>
        </View>

        <View style={styles.content}>
          {/* Title & host */}
          <Text style={styles.title}>{event.title}</Text>
          <TouchableOpacity activeOpacity={0.7}>
            <Text style={styles.author}>Hosted by {event.authorName}</Text>
          </TouchableOpacity>

          {/* Date / time / location */}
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

          {/* Action buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleAddToCalendar} activeOpacity={0.8}>
              <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
              <Text style={styles.actionBtnText}>Add to Calendar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={openMaps} activeOpacity={0.8}>
              <Ionicons name="navigate-outline" size={18} color={Colors.primary} />
              <Text style={styles.actionBtnText}>Get Directions</Text>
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
              <Text
                style={styles.description}
                numberOfLines={descExpanded || !longDesc ? undefined : 4}
              >
                {event.description}
              </Text>
              {longDesc && (
                <TouchableOpacity
                  style={styles.expandBtn}
                  onPress={() => setDescExpanded((v) => !v)}
                >
                  <Text style={styles.expandText}>{descExpanded ? 'Show less' : 'Show more'}</Text>
                  <Ionicons
                    name={descExpanded ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={Colors.primary}
                  />
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          {/* Chat */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Event Chat{messages.length > 0 ? ` · ${messages.length}` : ''}
            </Text>
            {messages.length === 0 ? (
              <View style={styles.chatEmpty}>
                <Ionicons name="chatbubbles-outline" size={32} color={Colors.grayLight} />
                <Text style={styles.chatEmptyText}>Be the first to say something!</Text>
              </View>
            ) : (
              <View style={styles.chatMessages}>
                {messages.map((m) => (
                  <ChatBubble key={m.id} message={m} currentUserId={user?.uid ?? ''} />
                ))}
              </View>
            )}
          </View>

          <View style={{ height: 16 }} />
        </View>
      </ScrollView>

      {/* Fixed bottom: chat input + RSVP */}
      <SafeAreaView edges={['bottom']} style={styles.bottomBar}>
        <View style={styles.chatInputRow}>
          <Avatar name={user?.displayName ?? 'Me'} photoURL={user?.photoURL ?? null} size={30} />
          <TextInput
            style={styles.chatInputField}
            placeholder="Say something..."
            placeholderTextColor={Colors.grayMid}
            value={chatText}
            onChangeText={setChatText}
            returnKeyType="send"
            onSubmitEditing={sendChatMessage}
            blurOnSubmit
            maxLength={500}
          />
          <TouchableOpacity
            style={[
              styles.chatSendBtn,
              (!chatText.trim() || sending) && styles.chatSendBtnDisabled,
            ]}
            onPress={sendChatMessage}
            disabled={!chatText.trim() || sending}
            hitSlop={8}
          >
            {sending ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <Ionicons name="send" size={15} color={Colors.white} />
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[
            styles.rsvpBtn,
            isRsvped && styles.rsvpBtnActive,
            isFull && !isRsvped && styles.rsvpBtnDisabled,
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
              <Text
                style={[
                  styles.rsvpText,
                  isRsvped && styles.rsvpTextActive,
                  isFull && !isRsvped && styles.rsvpTextDisabled,
                ]}
              >
                {isRsvped ? "You're going!" : isFull ? 'Event is full' : 'RSVP to this event'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ChatBubble({
  message,
  currentUserId,
}: {
  message: ChatMessage;
  currentUserId: string;
}) {
  const isOwn = message.authorId === currentUserId;
  const createdAt = message.createdAt?.toDate?.() ?? new Date();
  return (
    <View style={[styles.bubbleRow, isOwn && styles.bubbleRowOwn]}>
      {!isOwn && (
        <Avatar name={message.authorName} photoURL={message.authorPhotoURL} size={28} />
      )}
      <View style={[styles.bubble, isOwn && styles.bubbleOwn]}>
        {!isOwn && <Text style={styles.bubbleName}>{message.authorName}</Text>}
        <Text style={[styles.bubbleText, isOwn && styles.bubbleTextOwn]}>{message.text}</Text>
        <Text style={[styles.bubbleTime, isOwn && styles.bubbleTimeOwn]}>
          {timeAgo(createdAt)}
        </Text>
      </View>
    </View>
  );
}

function AttendeeAvatars({ rsvps }: { rsvps: string[] }) {
  const visible = rsvps.slice(0, 6);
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
        <View style={[styles.avatar, styles.avatarOverflow, { marginLeft: -10 }]}>
          <Text style={styles.overflowText}>+{overflow}</Text>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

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

  // Cover
  coverContainer: {
    position: 'relative',
  },
  cover: {
    width: '100%',
    height: 220,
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

  // Content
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
    color: Colors.primary,
    fontWeight: '500',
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

  // Action buttons
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },

  // Attendees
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
  avatarOverflow: {
    backgroundColor: Colors.grayMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overflowText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },

  // Description
  description: {
    fontSize: 15,
    color: Colors.grayDark,
    lineHeight: 24,
  },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  expandText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
  },

  // Chat messages
  chatEmpty: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
  },
  chatEmptyText: {
    fontSize: 14,
    color: Colors.grayMid,
  },
  chatMessages: {
    gap: 10,
  },
  bubbleRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-end',
  },
  bubbleRowOwn: {
    flexDirection: 'row-reverse',
  },
  bubble: {
    flexShrink: 1,
    maxWidth: '76%',
    backgroundColor: Colors.grayLight,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    padding: 10,
    gap: 2,
  },
  bubbleOwn: {
    backgroundColor: Colors.primary,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 4,
  },
  bubbleName: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 2,
  },
  bubbleText: {
    fontSize: 14,
    color: Colors.black,
    lineHeight: 20,
  },
  bubbleTextOwn: {
    color: Colors.white,
  },
  bubbleTime: {
    fontSize: 10,
    color: Colors.grayMid,
    alignSelf: 'flex-end',
    marginTop: 2,
  },
  bubbleTimeOwn: {
    color: 'rgba(255,255,255,0.65)',
  },

  // Bottom bar
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.grayLight,
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chatInputField: {
    flex: 1,
    fontSize: 14,
    color: Colors.black,
    paddingVertical: 4,
    maxHeight: 80,
  },
  chatSendBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatSendBtnDisabled: {
    backgroundColor: Colors.grayMid,
  },
  rsvpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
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
