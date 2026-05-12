import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar } from '@/components/PostCard';
import { timeAgo } from '@/lib/utils';
import { Colors } from '@/constants/colors';
import type { Conversation } from '@/types';

export default function MessagesScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', user.uid),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const convs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Conversation))
          .sort((a, b) => b.lastMessageAt.toMillis() - a.lastMessageAt.toMillis());
        setConversations(convs);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [user?.uid]);

  function renderConversation({ item }: { item: Conversation }) {
    const otherId = item.participants.find((p) => p !== user?.uid) ?? '';
    const other = item.participantDetails[otherId] ?? { displayName: 'Unknown', photoURL: null };
    const unread = (item.unreadCounts?.[user?.uid ?? ''] ?? 0) > 0;
    const lastTime = item.lastMessageAt?.toDate?.() ?? new Date();

    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => router.push(`/messages/${item.id}`)}
        activeOpacity={0.85}
      >
        <Avatar name={other.displayName} photoURL={other.photoURL} size={50} />
        <View style={styles.rowContent}>
          <View style={styles.rowTop}>
            <Text style={[styles.rowName, unread && styles.rowNameUnread]}>
              {other.displayName}
            </Text>
            <Text style={styles.rowTime}>{timeAgo(lastTime)}</Text>
          </View>
          <View style={styles.rowBottom}>
            <Text
              style={[styles.rowPreview, unread && styles.rowPreviewUnread]}
              numberOfLines={1}
            >
              {item.lastMessage || 'No messages yet'}
            </Text>
            {unread && <View style={styles.unreadDot} />}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id!}
          renderItem={renderConversation}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptySub}>
                Follow people and tap Message on their profile to start chatting.
              </Text>
            </View>
          }
          contentContainerStyle={[styles.listContent, conversations.length === 0 && { flex: 1 }]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  header: {
    paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.black, letterSpacing: -0.5 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingBottom: 40 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  rowContent: { flex: 1 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  rowName: { fontSize: 15, fontWeight: '600', color: Colors.black },
  rowNameUnread: { fontWeight: '700' },
  rowTime: { fontSize: 12, color: Colors.grayMid },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowPreview: { flex: 1, fontSize: 13, color: Colors.grayMid },
  rowPreviewUnread: { color: Colors.black, fontWeight: '500' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary, marginLeft: 8 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: Colors.grayDark, marginBottom: 8 },
  emptySub: { fontSize: 14, color: Colors.grayMid, textAlign: 'center', lineHeight: 20 },
});
