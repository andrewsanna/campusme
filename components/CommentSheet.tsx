import { forwardRef, useState, useEffect, useCallback, useRef } from 'react';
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
  doc,
  updateDoc,
  arrayUnion,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { timeAgo, getInitials, getAvatarColor } from '@/lib/utils';
import { Avatar } from '@/components/PostCard';
import { Colors } from '@/constants/colors';

interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoURL: string | null;
  text: string;
  createdAt: Timestamp;
}

interface CommentSheetProps {
  postId: string | null;
}

const SNAP_POINTS = ['60%', '92%'];

const CommentSheet = forwardRef<BottomSheetModal, CommentSheetProps>(({ postId }, ref) => {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.4} />
    ),
    [],
  );

  useEffect(() => {
    if (!postId) { setComments([]); return; }
    setCommentsLoading(true);
    const q = query(
      collection(db, 'posts', postId, 'comments'),
      orderBy('createdAt', 'asc'),
    );
    const unsub = onSnapshot(q, (snap) => {
      setComments(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Comment)));
      setCommentsLoading(false);
    }, () => setCommentsLoading(false));
    return unsub;
  }, [postId]);

  async function handleSend() {
    if (!text.trim() || !postId || !user || sending) return;
    const body = text.trim();
    setText('');
    setSending(true);
    try {
      const commentRef = await addDoc(collection(db, 'posts', postId, 'comments'), {
        authorId: user.uid,
        authorName: user.displayName ?? profile?.displayName ?? 'Anonymous',
        authorPhotoURL: user.photoURL ?? null,
        text: body,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'posts', postId), {
        comments: arrayUnion(commentRef.id),
      }).catch(() => {});
    } catch { /* silently fail */ } finally {
      setSending(false);
    }
  }

  function renderComment({ item }: { item: Comment }) {
    const createdAt = item.createdAt?.toDate?.() ?? new Date();
    return (
      <View style={styles.commentRow}>
        <Avatar name={item.authorName} photoURL={item.authorPhotoURL} size={34} />
        <View style={styles.commentBubble}>
          <View style={styles.commentHeader}>
            <Text style={styles.commentName}>{item.authorName}</Text>
            <Text style={styles.commentTime}>{timeAgo(createdAt)}</Text>
          </View>
          <Text style={styles.commentText}>{item.text}</Text>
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
        {/* Handle label */}
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Comments</Text>
          {comments.length > 0 && (
            <Text style={styles.sheetCount}>{comments.length}</Text>
          )}
        </View>

        {/* Comments list */}
        {commentsLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={Colors.primary} />
          </View>
        ) : (
          <BottomSheetFlatList
            data={comments}
            keyExtractor={(c) => c.id}
            renderItem={renderComment}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="chatbubble-outline" size={36} color={Colors.grayLight} />
                <Text style={styles.emptyText}>No comments yet — be the first!</Text>
              </View>
            }
          />
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <Avatar
            name={user?.displayName ?? 'Me'}
            photoURL={user?.photoURL ?? null}
            size={32}
          />
          <BottomSheetTextInput
            style={styles.input}
            placeholder="Add a comment…"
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

CommentSheet.displayName = 'CommentSheet';
export default CommentSheet;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  sheetCount: {
    fontSize: 13,
    color: Colors.grayMid,
    fontWeight: '500',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 16,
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
  commentRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  commentBubble: {
    flex: 1,
    backgroundColor: Colors.grayLight,
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  commentName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.black,
  },
  commentTime: {
    fontSize: 11,
    color: Colors.grayMid,
  },
  commentText: {
    fontSize: 14,
    color: Colors.grayDark,
    lineHeight: 20,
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
