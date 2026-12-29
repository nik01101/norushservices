import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { db } from '@/firebaseConfig';
import { useDay, type Booking, type TimeSlot } from '@/lib/admin-bookings';
import { dateIdOf, dayFromId, slotDate, slotKey } from '@/lib/booking-slots';
import { DayPickerCalendar } from './DayPickerCalendar';
import { Loading } from './parts';

interface RescheduleDialogProps {
  booking: Booking;
  todayId: string;
  blockedDays: string[];
  defaultSlots: TimeSlot[] | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (dateId: string, time: string) => void;
}

export function RescheduleDialog({ booking, todayId, blockedDays, defaultSlots, isSaving, onClose, onSave }: RescheduleDialogProps) {
  const [dateId, setDateId] = useState(booking.dateId < todayId ? todayId : booking.dateId);
  const [time, setTime] = useState<string | null>(null);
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
    <Dialog open onOpenChange={(isOpen) => !isOpen && !isSaving && onClose()}>
      <DialogContent className="flex max-h-[100dvh] flex-col gap-0 p-0 sm:max-h-[90vh]" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader className="p-4 pb-2 pr-12 text-left">
          <DialogTitle className="font-body">New time for {booking.customerName}</DialogTitle>
          <DialogDescription>Now {format(booking.shopDate, "EEE, MMM d 'at' h:mm a")}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <DayPickerCalendar
            todayId={todayId}
            blockedDays={blockedDays}
            selectedId={dateId}
            defaultMonth={dayFromId(dateId)}
            onSelect={(picked) => { setDateId(dateIdOf(picked)); setTime(null); }}
          />
          <h3 className="mb-2 mt-4 font-body text-sm font-bold">Open times on {format(dayFromId(dateId), 'EEE, MMM d')}</h3>
          {!isReady ? <Loading /> : !open.length ? (
            <div className="text-sm text-muted-foreground">No times are open on this day.</div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {open.map((slot) => (
                <Button
                  key={slot.time}
                  variant={time === slot.time ? 'default' : 'outline'}
                  aria-pressed={time === slot.time}
                  className="h-12"
                  onClick={() => setTime(slot.time)}
                >
                  {slot.time}
                </Button>
              ))}
            </div>
          )}
        </div>
        <DialogFooter className="flex-row gap-2 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:space-x-0">
          <Button variant="outline" className="h-12 flex-1" disabled={isSaving} onClick={onClose}>Back</Button>
          <Button className="h-12 flex-[2]" disabled={!time || isSaving} onClick={() => time && onSave(dateId, time)}>
            {booking.status === 'Cancelled' ? 'Move' : 'Move and email customer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
