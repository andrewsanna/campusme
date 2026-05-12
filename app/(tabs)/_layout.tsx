import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_CONFIG: { name: string; title: string; icon: IoniconName; iconFocused: IoniconName }[] = [
  { name: 'feed',     title: 'Feed',     icon: 'newspaper-outline',      iconFocused: 'newspaper'         },
  { name: 'people',   title: 'People',   icon: 'person-add-outline',     iconFocused: 'person-add'        },
  { name: 'events',   title: 'Events',   icon: 'calendar-outline',       iconFocused: 'calendar'          },
  { name: 'groups',   title: 'Groups',   icon: 'people-circle-outline',  iconFocused: 'people-circle'     },
  { name: 'messages', title: 'Messages', icon: 'chatbubbles-outline',    iconFocused: 'chatbubbles'       },
  { name: 'profile',  title: 'Profile',  icon: 'person-circle-outline',  iconFocused: 'person-circle'     },
];

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.grayMid,
        tabBarStyle: {
          backgroundColor: Colors.white,
          borderTopColor: Colors.grayLight,
          borderTopWidth: 1,
          height: 58,
          paddingBottom: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '500',
        },
        headerShown: false,
      }}
    >
      {TAB_CONFIG.map(({ name, title, icon, iconFocused }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? iconFocused : icon} size={22} color={color} />
            ),
          }}
        />
      ))}
      {/* Hide map from tab bar but keep route accessible */}
      <Tabs.Screen name="map" options={{ href: null }} />
    </Tabs>
  );
}
