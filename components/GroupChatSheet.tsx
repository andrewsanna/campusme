import { forwardRef, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import {
  BottomSheetModal,
  BottomSheetFlatList,
  BottomSheetTextInput,
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { timeAgo } from '@/lib/utils';
import { Avatar } from '@/components/PostCard';
import { Colors } from '@/constants/colors';

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderPhotoURL: string | null;
  text: string;
  createdAt: Timestamp;
}

interface GroupChatSheetProps {
  groupId: string | null | undefined;
}

const SNAP_POINTS = ['60%', '92%'];

const GroupChatSheet = forwardRef<BottomSheetModal, GroupChatSheetProps>(({ groupId }, ref) => {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.4} />
    ),
    [],
  );

  useEffect(() => {
    if (!groupId) { setMessages([]); return; }
    setLoading(true);
    const q = query(
      collection(db, 'groups', groupId, 'chat'),
      orderBy('createdAt', 'asc'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ChatMessage)));
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [groupId]);

  async function handleSend() {
    if (!text.trim() || !groupId || !user || sending) return;
    const body = text.trim();
    setText('');
    setSending(true);
    try {
      await addDoc(collection(db, 'groups', groupId, 'chat'), {
        senderId: user.uid,
        senderName: user.displayName ?? profile?.displayName ?? 'Anonymous',
        senderPhotoURL: user.photoURL ?? null,
        text: body,
        createdAt: serverTimestamp(),
      });
    } catch { /* silently fail */ } finally {
      setSending(false);
    }
  }

  function renderMessage({ item }: { item: ChatMessage }) {
    const isOwn = item.senderId === user?.uid;
    const createdAt = item.createdAt?.toDate?.() ?? new Date();
    return (
      <View style={[styles.messageRow, isOwn && styles.messageRowOwn]}>
        {!isOwn && (
          <Avatar name={item.senderName} photoURL={item.senderPhotoURL} size={32} />
        )}
        <View style={[styles.bubble, isOwn && styles.bubbleOwn]}>
          {!isOwn && (
            <Text style={styles.senderName}>{item.senderName}</Text>
          )}
          <Text style={[styles.messageText, isOwn && styles.messageTextOwn]}>{item.text}</Text>
          <Text style={[styles.messageTime, isOwn && styles.messageTimeOwn]}>
            {timeAgo(createdAt)}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={SNAP_POINTS}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      keyboardBehavior={Platform.OS === 'ios' ? 'interactive' : 'extend'}
      keyboardBlurBehavior="restore"
    >
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Group Chat</Text>
        </View>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={Colors.primary} />
          </View>
        ) : (
          <BottomSheetFlatList
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="chatbubbles-outline" size={36} color={Colors.grayLight} />
                <Text style={styles.emptyText}>No messages yet — say hello!</Text>
              </View>
            }
          />
        )}

        <View style={styles.inputBar}>
          <Avatar
            name={user?.displayName ?? 'Me'}
            photoURL={user?.photoURL ?? null}
            size={32}
          />
          <BottomSheetTextInput
            style={styles.input}
            placeholder="Message the group…"
            placeholderTextColor={Colors.grayMid}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            blurOnSubmit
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
    </BottomSheetModal>
  );
});

GroupChatSheet.displayName = 'GroupChatSheet';
export default GroupChatSheet;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.black,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    flexGrow: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 48,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.grayMid,
    textAlign: 'center',
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  messageRowOwn: {
    flexDirection: 'row-reverse',
  },
  bubble: {
    maxWidth: '75%',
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
  senderName: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.grayMid,
    marginBottom: 2,
  },
  messageText: {
    fontSize: 14,
    color: Colors.black,
    lineHeight: 20,
  },
  messageTextOwn: {
    color: Colors.white,
  },
  messageTime: {
    fontSize: 10,
    color: Colors.grayMid,
    marginTop: 2,
    alignSelf: 'flex-end',
  },
  messageTimeOwn: {
    color: 'rgba(255,255,255,0.65)',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  input: {
    flex: 1,
    maxHeight: 96,
    minHeight: 38,
    backgroundColor: Colors.grayLight,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 14,
    color: Colors.black,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: Colors.grayLight,
  },
});
