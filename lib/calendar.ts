import { Platform, Alert } from 'react-native';
import * as Calendar from 'expo-calendar';
import type { Event } from '@/types';

export async function addEventToCalendar(event: Event): Promise<void> {
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== 'granted') return;

  let calendarId: string | undefined;

  try {
    if (Platform.OS === 'ios') {
      const defaultCal = await Calendar.getDefaultCalendarAsync();
      calendarId = defaultCal?.id;
    } else {
      const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      const writable = calendars.find((c) => c.allowsModifications);
      calendarId = writable?.id;
    }

    if (!calendarId) return;

    await Calendar.createEventAsync(calendarId, {
      title: event.title,
      startDate: event.startTime.toDate(),
      endDate: event.endTime.toDate(),
      location: event.location,
      notes: event.description,
    });
  } catch {
    // Calendar addition is best-effort; silently fail
  }
}
