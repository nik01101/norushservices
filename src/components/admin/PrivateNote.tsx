import { useState } from 'react';
import { StickyNote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Booking } from '@/lib/admin-bookings';
import { LIMITS } from '@/lib/limits';

interface PrivateNoteProps {
  booking: Booking;
  /** Resolves to whether it was saved. */
  onSave: (booking: Booking, note: string) => Promise<boolean>;
}

export function PrivateNote({ booking, onSave }: PrivateNoteProps) {
  const [draft, setDraft] = useState<string | null>(null); // null while there is nothing to save
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    if (await onSave(booking, (draft ?? '').trim())) setDraft(null);
    setIsSaving(false);
  };

  return (
    <section className="rounded-xl border bg-background p-4">
      <Label htmlFor="private-note" className="flex items-center gap-2 font-bold">
        <StickyNote className="h-4 w-4" aria-hidden /> Private note
      </Label>
      <Textarea
        id="private-note"
        className="mt-2"
        maxLength={LIMITS.adminNotes}
        placeholder="Only you see this"
        value={draft ?? booking.adminNotes}
        onChange={(e) => setDraft(e.target.value)}
      />
      {draft !== null && draft !== booking.adminNotes && (
        <Button className="mt-2 h-11 w-full" disabled={isSaving} onClick={save}>{isSaving ? 'Saving…' : 'Save note'}</Button>
      )}
    </section>
  );
}
