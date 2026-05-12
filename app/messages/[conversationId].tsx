import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  collection, query, orderBy, onSnapshot, addDoc, doc,
  updateDoc, serverTimestamp, getDoc, increment,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar } from '@/components/PostCard';
import { timeAgo } from '@/lib/utils';
import { Colors } from '@/constants/colors';
import type { Conversation, ConversationMessage } from '@/types';

export default function ConversationScreen() {
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  // Load conversation metadata
  useEffect(() => {
    if (!conversationId) return;
    const unsub = onSnapshot(doc(db, 'conversations', conversationId), (snap) => {
      if (snap.exists()) setConversation({ id: snap.id, ...snap.data() } as Conversation);
    });
    return unsub;
  }, [conversationId]);

  // Subscribe to messages
  useEffect(() => {
    if (!conversationId) return;
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'asc'),
    );
    const unsub = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ConversationMessage)));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [conversationId]);

  // Mark as read when screen opens
  useEffect(() => {
    if (!conversationId || !user) return;
    updateDoc(doc(db, 'conversations', conversationId), {
      [`unreadCounts.${user.uid}`]: 0,
    }).catch(() => {});
  }, [conversationId, user?.uid]);

  const handleSend = useCallback(async () => {
    if (!text.trim() || !conversationId || !user || sending) return;
    const body = text.trim();
    setText('');
    setSending(true);

    try {
      const otherId = conversation?.participants.find((p) => p !== user.uid) ?? '';
      await addDoc(collection(db, 'conversations', conversationId, 'messages'), {
        senderId: user.uid,
        text: body,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'conversations', conversationId), {
        lastMessage: body,
        lastMessageAt: serverTimestamp(),
        lastSenderId: user.uid,
        ...(otherId ? { [`unreadCounts.${otherId}`]: increment(1) } : {}),
        [`unreadCounts.${user.uid}`]: 0,
      });
    } catch { /* silently fail */ } finally {
      setSending(false);
    }
  }, [text, conversationId, user, sending, conversation]);

  useEffect(() => {
    if (messages.length > 0) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length]);

  const otherId = conversation?.participants.find((p) => p !== user?.uid) ?? '';
  const other = conversation?.participantDetails[otherId] ?? { displayName: 'Chat', photoURL: null };

  function renderMessage({ item }: { item: ConversationMessage }) {
    const isOwn = item.senderId === user?.uid;
    const createdAt = item.createdAt?.toDate?.() ?? new Date();
    return (
      <View style={[styles.msgRow, isOwn && styles.msgRowOwn]}>
        {!isOwn && (
          <Avatar name={other.displayName} photoURL={other.photoURL} size={30} />
        )}
        <View style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther]}>
          <Text style={[styles.bubbleText, isOwn && styles.bubbleTextOwn]}>{item.text}</Text>
          <Text style={[styles.bubbleTime, isOwn && styles.bubbleTimeOwn]}>
            {timeAgo(createdAt)}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={Colors.black} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerUser}
          onPress={() => otherId && router.push(`/profile/${otherId}`)}
        >
          <Avatar name={other.displayName} photoURL={other.photoURL} size={34} />
          <Text style={styles.headerName}>{other.displayName}</Text>
        </TouchableOpacity>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={Colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id!}
            renderItem={renderMessage}
            contentContainerStyle={styles.msgList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  Say hello to {other.displayName}!
                </Text>
              </View>
            }
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Message…"
            placeholderTextColor={Colors.grayMid}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            blurOnSubmit={false}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!text.trim() || sending}
            hitSlop={8}
          >
            {sending ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <Ionicons name="send" size={18} color={Colors.white} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8FA' },
  flex: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  headerUser: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerName: { fontSize: 16, fontWeight: '700', color: Colors.black },
  msgList: { paddingHorizontal: 14, paddingVertical: 14, gap: 10, flexGrow: 1 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  emptyText: { fontSize: 14, color: Colors.grayMid },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  msgRowOwn: { flexDirection: 'row-reverse' },
  bubble: {
    maxWidth: '72%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9,
    gap: 3,
  },
  bubbleOwn: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: Colors.white, borderBottomLeftRadius: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1,
  },
  bubbleText: { fontSize: 15, color: Colors.black, lineHeight: 21 },
  bubbleTextOwn: { color: Colors.white },
  bubbleTime: { fontSize: 10, color: Colors.grayMid, alignSelf: 'flex-end' },
  bubbleTimeOwn: { color: 'rgba(255,255,255,0.65)' },
  inputRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    paddingHorizontal: 14, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  input: {
    flex: 1, maxHeight: 100, minHeight: 40,
    backgroundColor: Colors.grayLight, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 15, color: Colors.black,
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: Colors.grayLight },
});
