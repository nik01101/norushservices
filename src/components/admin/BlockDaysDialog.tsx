import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Booking } from '@/lib/admin-bookings';
import { dateIdOf, dayFromId } from '@/lib/booking-slots';

const MAX_DAYS = 366;

/** Every day from one date to another, both included. Empty when the range makes no sense. */
function daysBetween(from: string, to: string) {
  const days: string[] = [];
  if (!from || !to) return days;
  for (const day = dayFromId(from); dateIdOf(day) <= to; day.setDate(day.getDate() + 1)) {
    if (days.length === MAX_DAYS) return [];
    days.push(dateIdOf(day));
  }
  return days;
}

interface BlockDaysDialogProps {
  todayId: string;
  jobs: Booking[];
  onClose: () => void;
  /** Resolves to whether it was saved. */
  onSave: (dateIds: string[], isBlocked: boolean) => Promise<boolean>;
}

export function BlockDaysDialog({ todayId, jobs, onClose, onSave }: BlockDaysDialogProps) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const days = from >= todayId ? daysBetween(from, to) : [];
  const jobsInside = jobs.filter((b) => days.includes(b.dateId)).length;
  const count = `${days.length} ${days.length === 1 ? 'day' : 'days'}`;

  const save = async (isBlocked: boolean) => {
    setIsSaving(true);
    if (await onSave(days, isBlocked)) onClose();
    else setIsSaving(false);
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && !isSaving && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] rounded-xl">
        <DialogHeader className="text-left">
          <DialogTitle className="font-body">Block several days</DialogTitle>
          <DialogDescription>For holidays or time off. Customers can&apos;t book on blocked days.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="block-from">First day</Label>
            <Input
              id="block-from" type="date" className="h-12" min={todayId} value={from}
              onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }}
            />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="block-to">Last day</Label>
            <Input id="block-to" type="date" className="h-12" min={from || todayId} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        {jobsInside > 0 && (
          <div role="alert" className="rounded-md border border-destructive p-3 text-sm">
            You have {jobsInside} {jobsInside === 1 ? 'job' : 'jobs'} on these days. Blocking does not cancel them.
          </div>
        )}
        <div className="space-y-2">
          <Button className="h-12 w-full" disabled={!days.length || isSaving} onClick={() => save(true)}>
            {days.length ? `Block ${count}` : 'Block'}
          </Button>
          <Button variant="outline" className="h-12 w-full" disabled={!days.length || isSaving} onClick={() => save(false)}>
            {days.length ? `Open ${count} again` : 'Open again'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
