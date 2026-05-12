/**
 * DEV ONLY — Remove this entire app/dev/ directory before launch.
 * Navigate here with: router.push('/dev/seed-admin')
 */
import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { writeSeedData } from '@/lib/seed/seedLoader';
import { clearSeedData } from '@/lib/seed/clearSeed';
import { SEED_MODE } from '@/lib/seed/seedConfig';
import { SEED_USERS, SEED_POSTS, SEED_EVENTS, SEED_GROUPS, SEED_GROUP_POSTS, SEED_CONVERSATIONS } from '@/lib/seed/seedData';
import { Colors } from '@/constants/colors';

interface SeedStatus {
  loaded: boolean;
  loadedAt?: { seconds: number };
  environment?: string;
}

export default function SeedAdminScreen() {
  const router = useRouter();
  const [status, setStatus] = useState<SeedStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  if (!__DEV__) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>This screen is not available in production.</Text>
      </SafeAreaView>
    );
  }

  async function checkStatus() {
    setChecking(true);
    try {
      const snap = await getDoc(doc(db, 'seeds', 'status'));
      setStatus(snap.exists() ? (snap.data() as SeedStatus) : { loaded: false });
    } catch {
      setStatus({ loaded: false });
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => { checkStatus(); }, []);

  async function handleLoad() {
    setLoading(true);
    try {
      await writeSeedData();
      await checkStatus();
      Alert.alert('Done', 'Seed data loaded successfully.');
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Failed to load seed data.');
    } finally {
      setLoading(false);
    }
  }

  async function handleClear() {
    Alert.alert(
      'Clear all seed data?',
      'This deletes all placeholder users, posts, events, groups, and messages from Firestore.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await clearSeedData();
              await checkStatus();
              Alert.alert('Done', 'Seed data cleared. App is ready for launch.');
            } catch (e: any) {
              Alert.alert('Error', e.message ?? 'Failed to clear seed data.');
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  }

  const totalMessages = SEED_CONVERSATIONS.reduce((n, c) => n + c.messages.length, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={Colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Seed Admin</Text>
        <TouchableOpacity onPress={checkStatus} hitSlop={8}>
          <Ionicons name="refresh" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Warning banner */}
        <View style={styles.warningBanner}>
          <Ionicons name="warning" size={18} color="#B45309" />
          <Text style={styles.warningText}>
            DEV ONLY — Remove this screen before launch.{'\n'}
            Delete the <Text style={styles.mono}>app/dev/</Text> directory.
          </Text>
        </View>

        {/* Seed mode indicator */}
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>SEED_MODE</Text>
            <View style={[styles.badge, SEED_MODE ? styles.badgeGreen : styles.badgeRed]}>
              <Text style={styles.badgeText}>{SEED_MODE ? 'true' : 'false'}</Text>
            </View>
          </View>
          <View style={[styles.cardRow, { marginTop: 10 }]}>
            <Text style={styles.cardLabel}>Firestore status</Text>
            {checking ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <View style={[styles.badge, status?.loaded ? styles.badgeGreen : styles.badgeGray]}>
                <Text style={styles.badgeText}>{status?.loaded ? 'Loaded' : 'Not loaded'}</Text>
              </View>
            )}
          </View>
          {status?.loaded && status.loadedAt && (
            <Text style={styles.loadedAt}>
              Loaded {new Date(status.loadedAt.seconds * 1000).toLocaleString()}
            </Text>
          )}
        </View>

        {/* Inventory */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Seed inventory</Text>
          {[
            { label: 'Users', count: SEED_USERS.length, icon: 'people-outline' },
            { label: 'Posts', count: SEED_POSTS.length + SEED_GROUP_POSTS.length, icon: 'newspaper-outline' },
            { label: 'Events', count: SEED_EVENTS.length, icon: 'calendar-outline' },
            { label: 'Groups', count: SEED_GROUPS.length, icon: 'people-circle-outline' },
            { label: 'Messages', count: totalMessages, icon: 'chatbubble-outline' },
          ].map(({ label, count, icon }) => (
            <View key={label} style={styles.inventoryRow}>
              <Ionicons name={icon as any} size={16} color={Colors.grayMid} />
              <Text style={styles.inventoryLabel}>{label}</Text>
              <Text style={styles.inventoryCount}>{count}</Text>
            </View>
          ))}
        </View>

        {/* Actions */}
        <TouchableOpacity
          style={[styles.btn, styles.btnPrimary, (loading || checking) && styles.btnDisabled]}
          onPress={handleLoad}
          disabled={loading || checking}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={20} color={Colors.white} />
              <Text style={styles.btnTextPrimary}>Load Seed Data</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, styles.btnDestructive, (loading || checking) && styles.btnDisabled]}
          onPress={handleClear}
          disabled={loading || checking}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#DC2626" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={20} color="#DC2626" />
              <Text style={styles.btnTextDestructive}>Clear All Seed Data</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.hint}>
          "Clear" removes all seed documents from Firestore and resets the{' '}
          <Text style={styles.mono}>seeds/status</Text> flag so you can reload fresh data.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.black,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 48,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 10,
    padding: 14,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    color: '#92400E',
    lineHeight: 19,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLabel: {
    fontSize: 14,
    color: Colors.grayDark,
    fontWeight: '500',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.grayDark,
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  badgeGreen: { backgroundColor: '#D1FAE5' },
  badgeRed:   { backgroundColor: '#FEE2E2' },
  badgeGray:  { backgroundColor: Colors.grayLight },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.grayDark,
  },
  loadedAt: {
    marginTop: 8,
    fontSize: 12,
    color: Colors.grayMid,
  },
  inventoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  inventoryLabel: {
    flex: 1,
    fontSize: 14,
    color: Colors.grayDark,
  },
  inventoryCount: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.black,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 12,
  },
  btnPrimary: {
    backgroundColor: Colors.primary,
  },
  btnDestructive: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnTextPrimary: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
  },
  btnTextDestructive: {
    fontSize: 16,
    fontWeight: '600',
    color: '#DC2626',
  },
  hint: {
    fontSize: 12,
    color: Colors.grayMid,
    textAlign: 'center',
    lineHeight: 18,
  },
  mono: {
    fontFamily: 'monospace',
    fontSize: 12,
  },
  errorText: {
    textAlign: 'center',
    color: Colors.grayMid,
    marginTop: 80,
  },
});
