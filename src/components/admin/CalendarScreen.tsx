import { useState } from 'react';
import { format } from 'date-fns';
import { deleteField, doc, setDoc, Timestamp, writeBatch } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { db } from '@/firebaseConfig';
import { useToast } from '@/hooks/use-toast';
import { useDay, type Booking, type TimeSlot } from '@/lib/admin-bookings';
import { dateIdOf, dayFromId, slotKey } from '@/lib/booking-slots';
import { BlockDaysDialog } from './BlockDaysDialog';
import { DayPickerCalendar } from './DayPickerCalendar';
import { BookingRow, Empty, FilterChip, Loading, ScreenTitle, SectionTitle } from './parts';
import { UsualHours } from './UsualHours';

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
  const [showUsual, setShowUsual] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);

  const active = bookings?.filter((b) => b.status !== 'Cancelled') ?? [];
  const jobs = active.filter((b) => b.dateId === dateId);
  const booked = new Set(jobs.map((b) => format(b.shopDate, 'HHmm')));
  const slots = day?.slots ?? defaultSlots;

  const attempt = async (saving: Promise<void>) => {
    try {
      await saving;
      return true;
    } catch (error) {
      console.error('Error saving hours:', error);
      toast({ title: 'Not saved', description: 'Check your connection and try again.', variant: 'destructive' });
      return false;
    }
  };

  const dayDoc = (id: string) => doc(db, 'daily_availability', id);
  const dateOf = (id: string) => ({ date: Timestamp.fromDate(dayFromId(id)) });

  const save = (change: { isBlocked: boolean } | { timeSlots: TimeSlot[] }) =>
    attempt(setDoc(dayDoc(dateId), { ...change, ...dateOf(dateId) }, { merge: true }));
  const followUsualHours = () => attempt(setDoc(dayDoc(dateId), { timeSlots: deleteField() }, { merge: true }));
  const saveUsual = (timeSlots: TimeSlot[]) => attempt(setDoc(doc(db, 'availability', 'settings'), { timeSlots }, { merge: true }));

  const saveDays = async (dateIds: string[], isBlocked: boolean) => {
    const batch = writeBatch(db);
    dateIds.forEach((id) => batch.set(dayDoc(id), { isBlocked, ...dateOf(id) }, { merge: true }));
    const isSaved = await attempt(batch.commit());
    if (isSaved) toast({ title: isBlocked ? 'Days blocked' : 'Days open again' });
    return isSaved;
  };

  return (
    <>
      <ScreenTitle title="Calendar" />
      <div className="mb-4 flex gap-2" role="group" aria-label="Show">
        <FilterChip isOn={!showUsual} onClick={() => setShowUsual(false)}>Days</FilterChip>
        <FilterChip isOn={showUsual} onClick={() => setShowUsual(true)}>Usual hours</FilterChip>
      </div>
      {isBlocking && <BlockDaysDialog todayId={todayId} jobs={active} onClose={() => setIsBlocking(false)} onSave={saveDays} />}
      {showUsual ? <UsualHours slots={defaultSlots} onSave={saveUsual} /> : (
      <div className="lg:grid lg:grid-cols-2 lg:gap-8">
        <div className="self-start rounded-xl border bg-background p-3">
          <DayPickerCalendar
            todayId={todayId}
            blockedDays={blockedDays}
            selectedId={dateId}
            onSelect={(picked) => setDateId(dateIdOf(picked))}
            modifiers={{ booked: active.map((b) => dayFromId(b.dateId)) }}
          />
          <div className="mt-2 text-center text-xs text-muted-foreground">A dot marks days with jobs.</div>
          <Button variant="outline" className="mt-3 h-12 w-full" onClick={() => setIsBlocking(true)}>Block several days</Button>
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
              {day.slots && (
                <Button variant="outline" className="mt-3 h-12 w-full" onClick={followUsualHours}>Go back to the usual hours</Button>
              )}
            </>
          )}
        </div>
      </div>
      )}
    </>
  );
}
