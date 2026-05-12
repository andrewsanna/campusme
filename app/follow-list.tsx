import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Avatar } from '@/components/PostCard';
import { Colors } from '@/constants/colors';

interface FollowEntry {
  uid: string;
  displayName: string;
  photoURL: string | null;
}

export default function FollowListScreen() {
  const { uid, type } = useLocalSearchParams<{ uid: string; type: 'following' | 'followers' }>();
  const router = useRouter();
  const [entries, setEntries] = useState<FollowEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const title = type === 'following' ? 'Following' : 'Followers';

  useEffect(() => {
    if (!uid || !type) return;
    const unsub = onSnapshot(
      collection(db, 'users', uid, type),
      (snap) => {
        setEntries(snap.docs.map((d) => d.data() as FollowEntry));
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [uid, type]);

  function renderEntry({ item }: { item: FollowEntry }) {
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => router.push(`/profile/${item.uid}`)}
        activeOpacity={0.85}
      >
        <Avatar name={item.displayName} photoURL={item.photoURL} size={44} />
        <Text style={styles.name}>{item.displayName}</Text>
        <Ionicons name="chevron-forward" size={18} color={Colors.grayMid} />
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={Colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.centered}><ActivityIndicator color={Colors.primary} /></View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.uid}
          renderItem={renderEntry}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No {title.toLowerCase()} yet.</Text>
            </View>
          }
          contentContainerStyle={[styles.list, entries.length === 0 && { flex: 1 }]}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: Colors.black },
  list: { paddingBottom: 40 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  name: { flex: 1, fontSize: 15, fontWeight: '600', color: Colors.black },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 15, color: Colors.grayMid },
});
