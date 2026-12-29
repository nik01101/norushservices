import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { Booking } from '@/lib/admin-bookings';
import { parsePrice } from '@/lib/money';

export type Payment = { agreedPrice: number | null; isPaid: boolean };

interface PaymentSectionProps {
  booking: Booking;
  /** Resolves to whether it was saved. */
  onSave: (booking: Booking, payment: Payment) => Promise<boolean>;
}

/** What was agreed for this job, and whether it is paid. The customer never sees it. */
export function PaymentSection({ booking, onSave }: PaymentSectionProps) {
  const saved = booking.agreedPrice === null ? '' : String(booking.agreedPrice);
  const [draft, setDraft] = useState<string | null>(null); // null while there is nothing to save
  const [isSaving, setIsSaving] = useState(false);

  const typed = draft ?? saved;
  const price = parsePrice(typed);
  const isWrong = price === undefined;

  const save = async (isPaid: boolean) => {
    if (price === undefined) return;
    setIsSaving(true);
    if (await onSave(booking, { agreedPrice: price, isPaid: isPaid && price !== null })) setDraft(null);
    setIsSaving(false);
  };

  return (
    <section className="rounded-xl border bg-background p-4">
      <Label htmlFor="agreed-price" className="font-bold">Agreed price</Label>
      <div className="mt-2 flex gap-2">
        <div className="relative flex-1">
          <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
          <Input
            id="agreed-price"
            className="h-12 pl-7"
            inputMode="decimal"
            autoComplete="off"
            maxLength={10}
            placeholder="0"
            value={typed}
            aria-invalid={isWrong}
            onChange={(e) => setDraft(e.target.value)}
          />
        </div>
        {draft !== null && draft !== saved && (
          <Button className="h-12 px-5" disabled={isWrong || isSaving} onClick={() => save(booking.isPaid)}>Save</Button>
        )}
      </div>
      {isWrong && <div role="alert" className="mt-2 text-sm text-red-700">Write an amount, such as 120 or 85.50.</div>}
      <div className="mt-2 flex min-h-11 items-center justify-between gap-4">
        <Label htmlFor="is-paid" className="flex-1 py-3 text-base font-normal">Paid</Label>
        <Switch id="is-paid" checked={booking.isPaid} disabled={isSaving || !price} onCheckedChange={save} />
      </div>
    </section>
  );
}
