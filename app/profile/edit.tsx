import { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { updateUserProfile } from '@/lib/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { Colors } from '@/constants/colors';

export default function EditProfileScreen() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const router = useRouter();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [major, setMajor] = useState(profile?.major ?? '');
  const [dormFloor, setDormFloor] = useState(profile?.dormFloor ?? '');
  const [interests, setInterests] = useState((profile?.interests ?? []).join(', '));
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!user) return;
    if (!displayName.trim()) {
      Alert.alert('Required', 'Display name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      const parsedInterests = interests
        .split(',')
        .map((i) => i.trim())
        .filter(Boolean);
      await updateUserProfile(user.uid, {
        displayName: displayName.trim(),
        bio: bio.trim(),
        major: major.trim(),
        dormFloor: dormFloor.trim(),
        interests: parsedInterests,
      });
      router.back();
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="close" size={24} color={Colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving} hitSlop={8}>
          {saving ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Text style={styles.saveBtn}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Field label="Display Name *" value={displayName} onChange={setDisplayName} placeholder="Your full name" />
          <Field label="Major" value={major} onChange={setMajor} placeholder="e.g. Computer Science" />
          <Field label="Dorm / Floor" value={dormFloor} onChange={setDormFloor} placeholder="e.g. North Hall – Floor 2" />
          <Field
            label="Bio"
            value={bio}
            onChange={setBio}
            placeholder="Tell people about yourself…"
            multiline
          />
          <Field
            label="Interests (comma-separated)"
            value={interests}
            onChange={setInterests}
            placeholder="e.g. AI, hiking, photography"
          />
          {profile?.role === 'professor' && (
            <>
              <View style={styles.divider} />
              <Text style={styles.sectionLabel}>Professor Info (read-only)</Text>
              <View style={styles.readOnlyField}>
                <Text style={styles.readOnlyLabel}>Office Hours</Text>
                <Text style={styles.readOnlyValue}>{profile.officeHours ?? '—'}</Text>
              </View>
              <View style={styles.readOnlyField}>
                <Text style={styles.readOnlyLabel}>Office Number</Text>
                <Text style={styles.readOnlyValue}>{profile.officeNumber ?? '—'}</Text>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label, value, onChange, placeholder, multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.fieldInput, multiline && styles.fieldInputMulti]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={Colors.grayMid}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.white },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: Colors.grayLight,
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: Colors.black },
  saveBtn: { fontSize: 16, fontWeight: '600', color: Colors.primary },
  form: { padding: 16, gap: 16, paddingBottom: 60 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Colors.grayDark },
  fieldInput: {
    height: 48, borderWidth: 1.5, borderColor: Colors.grayLight,
    borderRadius: 10, paddingHorizontal: 14,
    fontSize: 15, color: Colors.black, backgroundColor: '#FAFAFA',
  },
  fieldInputMulti: { height: 100, paddingTop: 12 },
  divider: { height: 1, backgroundColor: Colors.grayLight, marginVertical: 4 },
  sectionLabel: { fontSize: 12, fontWeight: '600', color: Colors.grayMid, textTransform: 'uppercase', letterSpacing: 0.5 },
  readOnlyField: { gap: 2 },
  readOnlyLabel: { fontSize: 12, color: Colors.grayMid },
  readOnlyValue: { fontSize: 15, color: Colors.grayDark },
});
