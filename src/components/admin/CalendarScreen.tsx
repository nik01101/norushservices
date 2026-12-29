import { useState } from 'react';
import { format } from 'date-fns';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { db } from '@/firebaseConfig';
import { useToast } from '@/hooks/use-toast';
import { useDay, type Booking, type TimeSlot } from '@/lib/admin-bookings';
import { dateIdOf, dayFromId, slotKey } from '@/lib/booking-slots';
import { DayPickerCalendar } from './DayPickerCalendar';
import { BookingRow, Empty, Loading, ScreenTitle, SectionTitle } from './parts';

interface CalendarScreenProps {
  todayId: string;
  bookings: Booking[] | null;
  blockedDays: string[];
  defaultSlots: TimeSlot[] | null;
  onOpen: (id: string) => void;
}

export function CalendarScreen({ todayId, bookings, blockedDays, defaultSlots, onOpen }: CalendarScreenProps) {
  const { toast } = useToast();
  const [dateId, setDateId] = useState(todayId);
  const day = useDay(dateId);

  const active = bookings?.filter((b) => b.status !== 'Cancelled') ?? [];
  const jobs = active.filter((b) => b.dateId === dateId);
  const booked = new Set(jobs.map((b) => format(b.shopDate, 'HHmm')));
  const slots = day?.slots ?? defaultSlots;

  const save = async (change: { isBlocked: boolean } | { timeSlots: TimeSlot[] }) => {
    try {
      await setDoc(doc(db, 'daily_availability', dateId), { ...change, date: Timestamp.fromDate(dayFromId(dateId)) }, { merge: true });
    } catch (error) {
      console.error('Error saving a day:', error);
      toast({ title: 'Not saved', description: 'Check your connection and try again.', variant: 'destructive' });
    }
  };

  return (
    <>
      <ScreenTitle title="Calendar">Pick a day to see its jobs or close hours. A dot marks days with jobs.</ScreenTitle>
      <div className="lg:grid lg:grid-cols-2 lg:gap-8">
        <div className="self-start rounded-xl border bg-background p-3">
          <DayPickerCalendar
            todayId={todayId}
            blockedDays={blockedDays}
            selectedId={dateId}
            onSelect={(picked) => setDateId(dateIdOf(picked))}
            modifiers={{ booked: active.map((b) => dayFromId(b.dateId)) }}
          />
        </div>

        <div>
          <h2 className="mb-3 mt-6 font-body text-lg font-bold lg:mt-0">{format(dayFromId(dateId), 'EEEE, MMMM d')}</h2>
          <div className="space-y-3">
            {jobs.length ? jobs.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} />) : bookings && <Empty>No jobs this day.</Empty>}
          </div>

          {!day || !slots ? <Loading /> : (
            <>
              <SectionTitle>Hours customers can book</SectionTitle>
              <div className="divide-y rounded-xl border bg-background px-4">
                <div className="flex min-h-14 items-center justify-between gap-4">
                  <Label htmlFor="block-day" className="flex-1 py-4 text-base font-semibold">Block the whole day</Label>
                  <Switch id="block-day" checked={day.isBlocked} onCheckedChange={(isBlocked) => save({ isBlocked })} />
                </div>
                {slots.map((slot) => (
                  <div key={slot.time} className="flex min-h-12 items-center justify-between gap-4">
                    <Label htmlFor={`slot-${slotKey(slot.time)}`} className="flex-1 py-3.5 text-base font-normal">
                      {slot.time}
                      {booked.has(slotKey(slot.time)) && <span className="ml-2 text-sm font-semibold text-primary">Booked</span>}
                    </Label>
                    <Switch
                      id={`slot-${slotKey(slot.time)}`}
                      checked={slot.available && !day.isBlocked}
                      disabled={day.isBlocked}
                      onCheckedChange={(available) => save({ timeSlots: slots.map((s) => (s.time === slot.time ? { ...s, available } : s)) })}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 text-sm text-muted-foreground">
                Changes save right away. Closing an hour or a day does not cancel the jobs it already has.
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
