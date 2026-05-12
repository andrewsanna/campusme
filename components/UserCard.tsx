import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/PostCard';
import { Colors } from '@/constants/colors';
import type { ScoredUser } from '@/lib/discovery';

interface UserCardProps {
  user: ScoredUser;
  isFollowing: boolean;
  onPress: () => void;
  onFollow: () => Promise<void>;
  onUnfollow: () => Promise<void>;
}

export default function UserCard({ user, isFollowing, onPress, onFollow, onUnfollow }: UserCardProps) {
  const [following, setFollowing] = useState(isFollowing);
  const [loading, setLoading] = useState(false);

  async function handleToggle() {
    if (loading) return;
    setLoading(true);
    const wasFollowing = following;
    setFollowing(!wasFollowing);
    try {
      if (wasFollowing) await onUnfollow();
      else await onFollow();
    } catch {
      setFollowing(wasFollowing);
    } finally {
      setLoading(false);
    }
  }

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
      <Avatar name={user.displayName} photoURL={user.photoURL} size={60} />

      <Text style={styles.name} numberOfLines={1}>{user.displayName}</Text>
      <Text style={styles.major} numberOfLines={1}>{user.major}</Text>

      {user.matchReasons.length > 0 && (
        <View style={styles.reasons}>
          {user.matchReasons.slice(0, 2).map((r) => (
            <View key={r} style={styles.pill}>
              <Text style={styles.pillText} numberOfLines={1}>{r}</Text>
            </View>
          ))}
        </View>
      )}

      <TouchableOpacity
        style={[styles.followBtn, following && styles.followBtnActive]}
        onPress={handleToggle}
        activeOpacity={0.8}
        disabled={loading}
      >
        <Text style={[styles.followText, following && styles.followTextActive]}>
          {following ? 'Following' : 'Follow'}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 152,
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 6,
    marginLeft: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.black,
    textAlign: 'center',
  },
  major: {
    fontSize: 12,
    color: Colors.grayMid,
    textAlign: 'center',
  },
  reasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'center',
    marginTop: 2,
  },
  pill: {
    backgroundColor: Colors.primary + '18',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    maxWidth: 120,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.primary,
  },
  followBtn: {
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 22,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    width: '100%',
    alignItems: 'center',
  },
  followBtnActive: {
    backgroundColor: Colors.primary,
  },
  followText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  followTextActive: {
    color: Colors.white,
  },
});
