import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Linking,
  Platform,
  ActivityIndicator,
} from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetView,
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { Ionicons } from '@expo/vector-icons';
import { collection, getDocs, addDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Colors } from '@/constants/colors';

type LocationCategory = 'building' | 'dining' | 'parking' | 'club';

interface CampusLocation {
  id?: string;
  name: string;
  category: LocationCategory;
  coordinates: { lat: number; lng: number };
  description: string;
  hours: string;
}

const CATEGORY_COLORS: Record<LocationCategory, string> = {
  building: Colors.primary,   // teal
  dining: Colors.black,       // black
  parking: Colors.grayMid,    // gray
  club: '#8B5CF6',            // purple
};

const CATEGORY_LABELS: Record<LocationCategory, string> = {
  building: 'Building',
  dining: 'Dining',
  parking: 'Parking',
  club: 'Club',
};

const FILTER_OPTIONS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'building', label: 'Buildings' },
  { key: 'dining', label: 'Dining' },
  { key: 'parking', label: 'Parking' },
  { key: 'club', label: 'Clubs' },
];

// Default region centered on a generic campus (UCLA)
const DEFAULT_REGION: Region = {
  latitude: 34.0700,
  longitude: -118.4437,
  latitudeDelta: 0.014,
  longitudeDelta: 0.014,
};

const SEED_DATA: Omit<CampusLocation, 'id'>[] = [
  {
    name: 'Powell Library',
    category: 'building',
    coordinates: { lat: 34.0718, lng: -118.4429 },
    description: 'Historic undergraduate library with reading rooms, research support, and study spaces.',
    hours: 'Mon–Thu 8am–11pm · Fri 8am–5pm · Sat–Sun 10am–5pm',
  },
  {
    name: 'Royce Hall',
    category: 'building',
    coordinates: { lat: 34.0727, lng: -118.4406 },
    description: 'Iconic Romanesque-inspired auditorium and one of the original four campus buildings. Home to major lectures and performances.',
    hours: 'Mon–Fri 9am–6pm (event hours vary)',
  },
  {
    name: 'Engineering IV',
    category: 'building',
    coordinates: { lat: 34.0688, lng: -118.4421 },
    description: 'Home to School of Engineering faculty offices, research labs, and student project spaces.',
    hours: 'Mon–Fri 7am–10pm · Sat 9am–5pm',
  },
  {
    name: 'Ackerman Dining',
    category: 'dining',
    coordinates: { lat: 34.0706, lng: -118.4422 },
    description: 'All-you-care-to-eat residential dining with rotating international stations and a salad bar.',
    hours: 'Mon–Fri 7am–10pm · Sat–Sun 9am–10pm',
  },
  {
    name: 'De Neve Dining',
    category: 'dining',
    coordinates: { lat: 34.0726, lng: -118.4462 },
    description: 'Popular campus dining hall serving breakfast, lunch, and dinner with vegetarian and vegan options.',
    hours: 'Daily 7am–10pm',
  },
  {
    name: 'Bruin Café',
    category: 'dining',
    coordinates: { lat: 34.0701, lng: -118.4438 },
    description: 'Coffee shop and grab-and-go café with sandwiches, pastries, smoothies, and espresso drinks.',
    hours: 'Mon–Fri 7am–8pm · Sat 8am–4pm',
  },
  {
    name: 'Parking Structure 2',
    category: 'parking',
    coordinates: { lat: 34.0680, lng: -118.4472 },
    description: 'Multi-level campus parking structure accessible with a valid permit or daily pay at the kiosks.',
    hours: 'Open 24/7 · Permit required 7am–9pm weekdays',
  },
  {
    name: 'Parking Lot 8',
    category: 'parking',
    coordinates: { lat: 34.0697, lng: -118.4449 },
    description: 'Surface lot near central campus. Visitor pay stations available at the main entrance.',
    hours: 'Daily 6am–12am',
  },
  {
    name: 'Student Activities Center',
    category: 'club',
    coordinates: { lat: 34.0710, lng: -118.4431 },
    description: 'Hub for 1,000+ registered student organizations. Stop by to find your community and upcoming events.',
    hours: 'Mon–Fri 9am–6pm',
  },
  {
    name: 'Recreation Center',
    category: 'club',
    coordinates: { lat: 34.0715, lng: -118.4452 },
    description: 'Full gym, basketball courts, pool, rock-climbing wall, and spaces for club sports practice.',
    hours: 'Mon–Fri 6am–11pm · Sat–Sun 8am–10pm',
  },
];

async function seedAndFetchLocations(): Promise<CampusLocation[]> {
  const col = collection(db, 'locations');
  const snap = await getDocs(col);
  if (!snap.empty) {
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CampusLocation));
  }
  await Promise.all(SEED_DATA.map((loc) => addDoc(col, loc)));
  const seeded = await getDocs(col);
  return seeded.docs.map((d) => ({ id: d.id, ...d.data() } as CampusLocation));
}

function CustomPin({ color }: { color: string }) {
  return (
    <View style={pinStyles.wrapper}>
      <View style={[pinStyles.circle, { backgroundColor: color }]}>
        <View style={pinStyles.dot} />
      </View>
      <View style={[pinStyles.tail, { borderTopColor: color }]} />
    </View>
  );
}

export default function MapScreen() {
  const insets = useSafeAreaInsets();

  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [selected, setSelected] = useState<CampusLocation | null>(null);

  const mapRef = useRef<MapView>(null);
  const sheetRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ['50%'], []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setUserCoords({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      }
    })();

    seedAndFetchLocations()
      .then(setLocations)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!userCoords) return;
    mapRef.current?.animateToRegion(
      { ...userCoords, latitudeDelta: 0.012, longitudeDelta: 0.012 },
      800,
    );
  }, [userCoords]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return locations.filter((loc) => {
      const matchSearch = loc.name.toLowerCase().includes(q);
      const matchCat = activeFilter === 'all' || loc.category === activeFilter;
      return matchSearch && matchCat;
    });
  }, [locations, search, activeFilter]);

  const handleMarkerPress = useCallback((loc: CampusLocation) => {
    setSelected(loc);
    sheetRef.current?.present();
  }, []);

  const handleGetDirections = useCallback(() => {
    if (!selected) return;
    const { lat, lng } = selected.coordinates;
    const label = encodeURIComponent(selected.name);
    const url = Platform.select({
      ios: `maps://?ll=${lat},${lng}&q=${label}`,
      android: `geo:${lat},${lng}?q=${label}`,
      default: `https://maps.google.com/maps?q=${lat},${lng}`,
    })!;
    Linking.openURL(url);
  }, [selected]);

  const centerOnUser = useCallback(() => {
    if (!userCoords) return;
    mapRef.current?.animateToRegion(
      { ...userCoords, latitudeDelta: 0.012, longitudeDelta: 0.012 },
      600,
    );
  }, [userCoords]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.3} />
    ),
    [],
  );

  return (
    <BottomSheetModalProvider>
      <View style={styles.container}>
        {/* Full-screen map */}
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={DEFAULT_REGION}
          showsUserLocation={!!userCoords}
          showsMyLocationButton={false}
          showsCompass={false}
        >
          {filtered.map((loc) => (
            <Marker
              key={loc.id ?? loc.name}
              coordinate={{ latitude: loc.coordinates.lat, longitude: loc.coordinates.lng }}
              onPress={() => handleMarkerPress(loc)}
              tracksViewChanges={false}
            >
              <CustomPin color={CATEGORY_COLORS[loc.category]} />
            </Marker>
          ))}
        </MapView>

        {/* Search bar + category pills overlay */}
        <View style={[styles.overlay, { paddingTop: insets.top + 12 }]}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color={Colors.primary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search locations..."
              placeholderTextColor={Colors.grayMid}
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={Colors.grayMid} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = activeFilter === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => setActiveFilter(opt.key)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Loading overlay */}
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        )}

        {/* My Location FAB */}
        <TouchableOpacity
          style={[styles.fab, { bottom: insets.bottom + 88 }]}
          onPress={centerOnUser}
          activeOpacity={0.85}
        >
          <Ionicons name="locate" size={22} color={Colors.white} />
        </TouchableOpacity>

        {/* Location detail bottom sheet */}
        <BottomSheetModal
          ref={sheetRef}
          snapPoints={snapPoints}
          backdropComponent={renderBackdrop}
          handleIndicatorStyle={styles.dragHandle}
          backgroundStyle={styles.sheetBg}
        >
          <BottomSheetView style={styles.sheetContent}>
            {selected && (
              <>
                <View style={styles.sheetHeader}>
                  <Text style={styles.locationName} numberOfLines={2}>
                    {selected.name}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: CATEGORY_COLORS[selected.category] + '22' },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: CATEGORY_COLORS[selected.category] }]}>
                      {CATEGORY_LABELS[selected.category]}
                    </Text>
                  </View>
                </View>

                <Text style={styles.description}>{selected.description}</Text>

                <View style={styles.hoursRow}>
                  <Ionicons name="time-outline" size={15} color={Colors.grayMid} />
                  <Text style={styles.hoursText}>{selected.hours}</Text>
                </View>

                <TouchableOpacity
                  style={styles.directionsBtn}
                  onPress={handleGetDirections}
                  activeOpacity={0.85}
                >
                  <Ionicons name="navigate" size={18} color={Colors.white} />
                  <Text style={styles.directionsBtnText}>Get Directions</Text>
                </TouchableOpacity>
              </>
            )}
          </BottomSheetView>
        </BottomSheetModal>
      </View>
    </BottomSheetModalProvider>
  );
}

// ------- styles -------

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // Overlay container (search + pills)
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    gap: 8,
  },

  // Search bar
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.black,
    padding: 0,
  },

  // Filter pills
  pillsRow: {
    paddingVertical: 2,
    gap: 8,
    paddingRight: 4,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 3,
  },
  pillActive: {
    backgroundColor: Colors.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.grayDark,
  },
  pillTextActive: {
    color: Colors.white,
  },

  // Loading
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // FAB
  fab: {
    position: 'absolute',
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 8,
  },

  // Bottom sheet
  dragHandle: {
    backgroundColor: Colors.grayLight,
    width: 40,
    height: 4,
  },
  sheetBg: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  sheetContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 12,
  },
  locationName: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: Colors.black,
    lineHeight: 28,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 3,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  description: {
    fontSize: 14,
    color: Colors.grayMid,
    lineHeight: 21,
    marginBottom: 14,
  },
  hoursRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.grayLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
  },
  hoursText: {
    flex: 1,
    fontSize: 13,
    color: Colors.grayDark,
    lineHeight: 19,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 15,
    borderRadius: 14,
  },
  directionsBtnText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});

// ------- Custom pin marker -------

const pinStyles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.white,
  },
  tail: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
});
