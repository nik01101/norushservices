import { useState } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Booking, TimeSlot } from '@/lib/admin-bookings';
import { TimePicker } from './TimePicker';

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

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && !isSaving && onClose()}>
      <DialogContent className="flex max-h-[100dvh] flex-col gap-0 p-0 sm:max-h-[90vh]" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader className="p-4 pb-2 pr-12 text-left">
          <DialogTitle className="font-body">New time for {booking.customerName}</DialogTitle>
          <DialogDescription>Now {format(booking.shopDate, "EEE, MMM d 'at' h:mm a")}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <TimePicker
            todayId={todayId} blockedDays={blockedDays} defaultSlots={defaultSlots} dateId={dateId} time={time}
            onChange={(nextDate, nextTime) => { setDateId(nextDate); setTime(nextTime); }}
          />
        </div>
        <DialogFooter className="flex-row gap-2 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:space-x-0">
          <Button variant="outline" className="h-12 flex-1" disabled={isSaving} onClick={onClose}>Back</Button>
          <Button className="h-12 flex-[2]" disabled={!time || isSaving} onClick={() => time && onSave(dateId, time)}>
            {booking.customerEmail ? 'Move and email customer' : 'Move'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
