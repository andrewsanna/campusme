import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { toggleGroupMembership } from '@/lib/firestore';
import { Colors } from '@/constants/colors';
import type { Group } from '@/types';

export const CATEGORY_COLORS: Record<string, string> = {
  Academic: '#3B82F6',
  Sports: '#10B981',
  Arts: '#8B5CF6',
  'Pre-Professional': '#F59E0B',
  Social: '#F97316',
};

interface GroupCardProps {
  group: Group;
  currentUserId: string;
  mode: 'discover' | 'my';
  onPress: () => void;
  onMembershipChanged?: () => void;
}

export default function GroupCard({
  group,
  currentUserId,
  mode,
  onPress,
  onMembershipChanged,
}: GroupCardProps) {
  const [isMember, setIsMember] = useState(group.members.includes(currentUserId));
  const [memberCount, setMemberCount] = useState(group.memberCount ?? group.members.length);

  useEffect(() => {
    setIsMember(group.members.includes(currentUserId));
    setMemberCount(group.memberCount ?? group.members.length);
  }, [group.members, group.memberCount, currentUserId]);

  async function handleToggle() {
    const wasJoined = isMember;
    setIsMember(!wasJoined);
    setMemberCount((c) => (wasJoined ? c - 1 : c + 1));
    try {
      await toggleGroupMembership(group.id!, currentUserId, wasJoined);
      onMembershipChanged?.();
    } catch {
      setIsMember(wasJoined);
      setMemberCount(group.memberCount ?? group.members.length);
    }
  }

  const categoryColor = CATEGORY_COLORS[group.category ?? ''] ?? Colors.primary;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.92}>
      <View style={[styles.stripe, { backgroundColor: categoryColor }]} />
      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={styles.name} numberOfLines={1}>{group.name}</Text>
          {group.category && (
            <View style={[styles.catBadge, { backgroundColor: categoryColor + '22' }]}>
              <Text style={[styles.catText, { color: categoryColor }]}>{group.category}</Text>
            </View>
          )}
        </View>

        <Text style={styles.description} numberOfLines={2}>{group.description}</Text>

        <View style={styles.footer}>
          <View style={styles.memberRow}>
            <Ionicons name="people-outline" size={13} color={Colors.grayMid} />
            <Text style={styles.memberCount}>{memberCount.toLocaleString()} members</Text>
          </View>

          {mode === 'my' ? (
            <TouchableOpacity style={styles.viewBtn} onPress={onPress} activeOpacity={0.8}>
              <Text style={styles.viewBtnText}>View</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.joinBtn, isMember && styles.joinBtnActive]}
              onPress={handleToggle}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isMember ? 'checkmark' : 'add'}
                size={14}
                color={isMember ? Colors.white : Colors.primary}
              />
              <Text style={[styles.joinText, isMember && styles.joinTextActive]}>
                {isMember ? 'Joined' : 'Join'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  stripe: {
    width: 5,
  },
  body: {
    flex: 1,
    padding: 14,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.black,
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  catText: {
    fontSize: 11,
    fontWeight: '600',
  },
  description: {
    fontSize: 13,
    color: Colors.grayMid,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  memberCount: {
    fontSize: 12,
    color: Colors.grayMid,
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  joinBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  joinText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  joinTextActive: {
    color: Colors.white,
  },
  viewBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: Colors.primary,
  },
  viewBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },
});
