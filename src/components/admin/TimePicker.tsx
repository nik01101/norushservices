import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { db } from '@/firebaseConfig';
import { useDay, type TimeSlot } from '@/lib/admin-bookings';
import { dateIdOf, dayFromId, slotDate, slotKey } from '@/lib/booking-slots';
import { DayPickerCalendar } from './DayPickerCalendar';
import { Loading } from './parts';

interface TimePickerProps {
  todayId: string;
  blockedDays: string[];
  defaultSlots: TimeSlot[] | null;
  dateId: string;
  time: string | null;
  /** Picking another day clears the time. */
  onChange: (dateId: string, time: string | null) => void;
}

/** A day, and the hours still open on it. */
export function TimePicker({ todayId, blockedDays, defaultSlots, dateId, time, onChange }: TimePickerProps) {
  const [taken, setTaken] = useState<{ dateId: string; hours: Set<string> }>();
  const day = useDay(dateId);

  useEffect(() => {
    let ignore = false;
    getDocs(query(collection(db, 'booked_slots'), where('date', '==', dateId)))
      .then((snapshot) => {
        if (!ignore) setTaken({ dateId, hours: new Set(snapshot.docs.map((d) => d.id.split('_')[1])) });
      })
      .catch((error) => {
        // saving still refuses an hour that is taken
        console.error('Error loading booked hours:', error);
        if (!ignore) setTaken({ dateId, hours: new Set() });
      });
    return () => { ignore = true; };
  }, [dateId]);

  const slots = day?.slots ?? defaultSlots;
  const isReady = !!day && !!slots && taken?.dateId === dateId;
  const open = !isReady || day.isBlocked ? [] : slots.filter((slot) =>
    slot.available && !taken.hours.has(slotKey(slot.time)) && slotDate(dateId, slot.time) > new Date(),
  );

  return (
    <>
      <DayPickerCalendar
        todayId={todayId}
        blockedDays={blockedDays}
        selectedId={dateId}
        defaultMonth={dayFromId(dateId)}
        onSelect={(picked) => onChange(dateIdOf(picked), null)}
      />
      <h3 className="mb-2 mt-4 font-body text-sm font-bold">Open times on {format(dayFromId(dateId), 'EEE, MMM d')}</h3>
      {!isReady ? <Loading /> : !open.length ? (
        <div className="text-sm text-muted-foreground">No times are open on this day.</div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {open.map((slot) => (
            <Button
              key={slot.time}
              type="button"
              variant={time === slot.time ? 'default' : 'outline'}
              aria-pressed={time === slot.time}
              className="h-12"
              onClick={() => onChange(dateId, slot.time)}
            >
              {slot.time}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
