import { forwardRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { addDoc, serverTimestamp } from 'firebase/firestore';
import { storage } from '@/lib/firebase';
import { postsCol } from '@/lib/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { Colors } from '@/constants/colors';
import type { PostType } from '@/types';

interface CreatePostSheetProps {
  onPostCreated?: () => void;
  groupId?: string;
}

type TabDef = { type: PostType; label: string; icon: keyof typeof Ionicons.glyphMap };

const TABS: TabDef[] = [
  { type: 'text', label: 'Text', icon: 'text' },
  { type: 'photo', label: 'Photo', icon: 'image-outline' },
  { type: 'event', label: 'Event', icon: 'calendar-outline' },
];

const SNAP_POINTS = ['80%'];

const CreatePostSheet = forwardRef<BottomSheetModal, CreatePostSheetProps>(
  ({ onPostCreated, groupId }, ref) => {
    const { user } = useAuth();
    const { profile } = useProfile();

    const [postType, setPostType] = useState<PostType>('text');
    const [content, setContent] = useState('');
    const [imageUri, setImageUri] = useState<string | null>(null);
    const [eventTitle, setEventTitle] = useState('');
    const [eventLocation, setEventLocation] = useState('');
    const [eventDate, setEventDate] = useState('');
    const [loading, setLoading] = useState(false);

    const renderBackdrop = useCallback(
      (props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
      ),
      [],
    );

    function reset() {
      setPostType('text');
      setContent('');
      setImageUri(null);
      setEventTitle('');
      setEventLocation('');
      setEventDate('');
    }

    async function pickImage() {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Allow photo library access to attach images.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
      }
    }

    async function uploadImage(uri: string): Promise<string> {
      const path = `posts/${user!.uid}/${Date.now()}.jpg`;
      const fileRef = storageRef(storage, path);
      const response = await fetch(uri);
      const blob = await response.blob();
      await uploadBytes(fileRef, blob);
      return getDownloadURL(fileRef);
    }

    async function handleSubmit() {
      if (!user) return;
      if (postType !== 'event' && !content.trim() && !imageUri) {
        Alert.alert('Nothing to post', 'Add some text or a photo first.');
        return;
      }
      if (postType === 'event' && !eventTitle.trim()) {
        Alert.alert('Missing title', 'Please add an event title.');
        return;
      }

      Keyboard.dismiss();
      setLoading(true);
      try {
        let mediaURL: string | null = null;
        if (imageUri) mediaURL = await uploadImage(imageUri);

        const basePost = {
          authorId: user.uid,
          authorName: user.displayName ?? profile?.displayName ?? 'Anonymous',
          authorPhotoURL: user.photoURL ?? null,
          universityId: profile?.university ?? '',
          universityName: profile?.university ?? '',
          type: postType,
          content: content.trim(),
          mediaURL,
          likes: [] as string[],
          comments: [] as string[],
          ...(groupId ? { groupId } : {}),
          createdAt: serverTimestamp(),
        };

        const eventExtras =
          postType === 'event'
            ? {
                eventTitle: eventTitle.trim(),
                eventLocation: eventLocation.trim(),
                rsvps: [] as string[],
              }
            : {};

        await addDoc(postsCol, { ...basePost, ...eventExtras } as any);

        reset();
        onPostCreated?.();
        (ref as React.RefObject<BottomSheetModal>)?.current?.dismiss();
      } catch (e: any) {
        Alert.alert('Failed to post', e.message ?? 'Please try again.');
      } finally {
        setLoading(false);
      }
    }

    return (
      <BottomSheetModal
        ref={ref}
        enableDynamicSizing={false}
        snapPoints={SNAP_POINTS}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        keyboardBehavior={Platform.OS === 'ios' ? 'interactive' : 'extend'}
        keyboardBlurBehavior="restore"
      >
        <BottomSheetScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Create Post</Text>
            <TouchableOpacity
              style={[styles.postBtn, loading && { opacity: 0.6 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Text style={styles.postBtnText}>Post</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Type tabs */}
          <View style={styles.typeTabs}>
            {TABS.map(({ type, label, icon }) => (
              <TouchableOpacity
                key={type}
                style={[styles.typeTab, postType === type && styles.typeTabActive]}
                onPress={() => setPostType(type)}
              >
                <Ionicons
                  name={icon}
                  size={15}
                  color={postType === type ? Colors.white : Colors.grayMid}
                />
                <Text style={[styles.typeLabel, postType === type && styles.typeLabelActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Text area */}
          <TextInput
            style={styles.textArea}
            placeholder={
              postType === 'event'
                ? 'Describe your event...'
                : postType === 'photo'
                ? 'Write a caption...'
                : "What's on your mind?"
            }
            placeholderTextColor={Colors.grayMid}
            value={content}
            onChangeText={setContent}
            multiline
            maxLength={1000}
            textAlignVertical="top"
          />

          {/* Photo picker */}
          {postType === 'photo' && (
            <View style={styles.photoSection}>
              <TouchableOpacity style={styles.imagePicker} onPress={pickImage} activeOpacity={0.8}>
                {imageUri ? (
                  <Image
                    source={{ uri: imageUri }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                ) : (
                  <View style={styles.imagePickerEmpty}>
                    <Ionicons name="image-outline" size={36} color={Colors.grayMid} />
                    <Text style={styles.imagePickerHint}>Tap to add photo</Text>
                  </View>
                )}
              </TouchableOpacity>
              {imageUri && (
                <TouchableOpacity
                  style={styles.removeImageBtn}
                  onPress={() => setImageUri(null)}
                >
                  <Ionicons name="close-circle" size={20} color={Colors.grayMid} />
                  <Text style={styles.removeImageText}>Remove photo</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Event fields */}
          {postType === 'event' && (
            <View style={styles.eventFields}>
              <Field
                label="Event title *"
                value={eventTitle}
                onChange={setEventTitle}
                placeholder="e.g. Study group for Midterms"
              />
              <Field
                label="Location"
                value={eventLocation}
                onChange={setEventLocation}
                placeholder="e.g. Library Room 201"
              />
              <Field
                label="Date & time"
                value={eventDate}
                onChange={setEventDate}
                placeholder="e.g. Fri May 9, 3:00 PM"
              />
            </View>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);

CreatePostSheet.displayName = 'CreatePostSheet';
export default CreatePostSheet;

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.fieldInput}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={Colors.grayMid}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 48,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.grayLight,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.black,
  },
  postBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 72,
    alignItems: 'center',
  },
  postBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  typeTabs: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  typeTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.grayLight,
  },
  typeTabActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  typeLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.grayMid,
  },
  typeLabelActive: {
    color: Colors.white,
  },
  textArea: {
    marginHorizontal: 16,
    fontSize: 16,
    color: Colors.black,
    minHeight: 120,
    lineHeight: 24,
  },
  photoSection: {
    marginTop: 12,
    paddingHorizontal: 16,
  },
  imagePicker: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Colors.grayLight,
  },
  imagePickerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  imagePickerHint: {
    fontSize: 14,
    color: Colors.grayMid,
  },
  removeImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  removeImageText: {
    fontSize: 13,
    color: Colors.grayMid,
  },
  eventFields: {
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 14,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.grayDark,
  },
  fieldInput: {
    height: 48,
    borderWidth: 1.5,
    borderColor: Colors.grayLight,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    color: Colors.black,
    backgroundColor: Colors.grayLight,
  },
});
