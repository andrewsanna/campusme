import { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { addDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { storage } from '@/lib/firebase';
import { eventsCol } from '@/lib/firestore';
import { Colors } from '@/constants/colors';

interface CreateEventSheetProps {
  visible: boolean;
  onClose: () => void;
  authorId: string;
  authorName: string;
  universityId: string;
  onEventCreated?: () => void;
}

export default function CreateEventSheet({
  visible,
  onClose,
  authorId,
  authorName,
  universityId,
  onEventCreated,
}: CreateEventSheetProps) {
  const defaultStart = new Date(Date.now() + 3_600_000);
  const defaultEnd = new Date(Date.now() + 7_200_000);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Android-only picker state
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [startMode, setStartMode] = useState<'date' | 'time'>('date');
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [endMode, setEndMode] = useState<'date' | 'time'>('date');

  function reset() {
    setTitle('');
    setDescription('');
    setLocation('');
    setStartDate(new Date(Date.now() + 3_600_000));
    setEndDate(new Date(Date.now() + 7_200_000));
    setCoverUri(null);
    setShowStartPicker(false);
    setShowEndPicker(false);
  }

  async function pickCover() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Allow photo library access to add a cover image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) setCoverUri(result.assets[0].uri);
  }

  async function uploadCover(uri: string): Promise<string> {
    const path = `events/${authorId}/${Date.now()}.jpg`;
    const fileRef = storageRef(storage, path);
    const response = await fetch(uri);
    const blob = await response.blob();
    await uploadBytes(fileRef, blob);
    return getDownloadURL(fileRef);
  }

  async function handleSubmit() {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please add an event title.');
      return;
    }
    if (!location.trim()) {
      Alert.alert('Missing location', 'Please add a location.');
      return;
    }
    if (endDate <= startDate) {
      Alert.alert('Invalid time', 'End time must be after start time.');
      return;
    }

    setLoading(true);
    try {
      let coverImageURL: string | null = null;
      if (coverUri) coverImageURL = await uploadCover(coverUri);

      await addDoc(eventsCol, {
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        authorId,
        authorName,
        universityId,
        startTime: Timestamp.fromDate(startDate),
        endTime: Timestamp.fromDate(endDate),
        rsvps: [],
        coverImageURL,
        createdAt: serverTimestamp(),
      } as any);

      reset();
      onEventCreated?.();
      onClose();
    } catch (e: any) {
      Alert.alert('Failed to create event', e.message ?? 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function fmt(date: Date) {
    return (
      date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
      ' · ' +
      date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    );
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: Colors.white }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={8}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Create Event</Text>
          <TouchableOpacity
            style={[styles.createBtn, loading && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <Text style={styles.createBtnText}>Create</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Cover image */}
          <TouchableOpacity style={styles.coverPicker} onPress={pickCover} activeOpacity={0.85}>
            {coverUri ? (
              <>
                <Image
                  source={{ uri: coverUri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
                <View style={styles.coverOverlay}>
                  <Ionicons name="camera" size={22} color={Colors.white} />
                  <Text style={styles.coverOverlayText}>Change photo</Text>
                </View>
              </>
            ) : (
              <View style={styles.coverEmpty}>
                <Ionicons name="image-outline" size={34} color={Colors.grayMid} />
                <Text style={styles.coverEmptyText}>Add cover photo</Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.fields}>
            <Field label="Event title *">
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. End of Year Mixer"
                placeholderTextColor={Colors.grayMid}
                maxLength={100}
              />
            </Field>

            <Field label="Description">
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Tell people what to expect..."
                placeholderTextColor={Colors.grayMid}
                multiline
                textAlignVertical="top"
                maxLength={2000}
              />
            </Field>

            <Field label="Location *">
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={setLocation}
                placeholder="e.g. Student Union, Room 102"
                placeholderTextColor={Colors.grayMid}
              />
            </Field>

            <Field label="Start time *">
              {Platform.OS === 'ios' ? (
                <DateTimePicker
                  value={startDate}
                  mode="datetime"
                  display="spinner"
                  minimumDate={new Date()}
                  onChange={(_, d) => { if (d) setStartDate(d); }}
                  style={styles.iosPicker}
                />
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.input}
                    onPress={() => { setStartMode('date'); setShowStartPicker(true); }}
                  >
                    <Text style={styles.pickerText}>{fmt(startDate)}</Text>
                  </TouchableOpacity>
                  {showStartPicker && (
                    <DateTimePicker
                      value={startDate}
                      mode={startMode}
                      display="default"
                      onChange={(evt, d) => {
                        if (evt.type === 'set' && d) {
                          setStartDate(d);
                          if (startMode === 'date') {
                            setStartMode('time');
                          } else {
                            setShowStartPicker(false);
                            setStartMode('date');
                          }
                        } else {
                          setShowStartPicker(false);
                          setStartMode('date');
                        }
                      }}
                    />
                  )}
                </>
              )}
            </Field>

            <Field label="End time *">
              {Platform.OS === 'ios' ? (
                <DateTimePicker
                  value={endDate}
                  mode="datetime"
                  display="spinner"
                  minimumDate={startDate}
                  onChange={(_, d) => { if (d) setEndDate(d); }}
                  style={styles.iosPicker}
                />
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.input}
                    onPress={() => { setEndMode('date'); setShowEndPicker(true); }}
                  >
                    <Text style={styles.pickerText}>{fmt(endDate)}</Text>
                  </TouchableOpacity>
                  {showEndPicker && (
                    <DateTimePicker
                      value={endDate}
                      mode={endMode}
                      display="default"
                      onChange={(evt, d) => {
                        if (evt.type === 'set' && d) {
                          setEndDate(d);
                          if (endMode === 'date') {
                            setEndMode('time');
                          } else {
                            setShowEndPicker(false);
                            setEndMode('date');
                          }
                        } else {
                          setShowEndPicker(false);
                          setEndMode('date');
                        }
                      }}
                    />
                  )}
                </>
              )}
            </Field>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.fieldWrapper}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
    backgroundColor: Colors.white,
  },
  cancelText: {
    fontSize: 16,
    color: Colors.grayMid,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.black,
  },
  createBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 72,
    alignItems: 'center',
  },
  createBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 48,
  },
  coverPicker: {
    width: '100%',
    height: 180,
    backgroundColor: Colors.grayLight,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverEmpty: {
    alignItems: 'center',
    gap: 8,
  },
  coverEmptyText: {
    fontSize: 14,
    color: Colors.grayMid,
  },
  coverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  coverOverlayText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  fields: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 18,
  },
  fieldWrapper: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.grayDark,
  },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: Colors.grayLight,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.black,
    backgroundColor: Colors.grayLight,
    justifyContent: 'center',
  },
  textArea: {
    minHeight: 100,
  },
  pickerText: {
    fontSize: 15,
    color: Colors.black,
  },
  iosPicker: {
    marginHorizontal: -4,
  },
});
