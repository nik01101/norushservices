import { useRef, type ReactNode } from 'react';
import { format } from 'date-fns';
import { Check, ChevronLeft, Clock, MapPin, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { mapHref, quickTexts, type Booking } from '@/lib/admin-bookings';
import { moveRows } from '@/lib/moving';
import { BookingActions, Empty, Loading, StatusPill } from './parts';
import { CustomerHistory } from './CustomerHistory';
import { PaymentSection, type Payment } from './PaymentSection';
import { PrivateNote } from './PrivateNote';

interface BookingDetailProps {
  open: boolean;
  /** `undefined` while loading, `null` when it doesn't exist */
  booking: Booking | null | undefined;
  now: Date;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: (booking: Booking) => void;
  onReschedule: (booking: Booking) => void;
  onCancel: (booking: Booking) => void;
  onComplete: (booking: Booking) => void;
  onReopen: (booking: Booking) => void;
  onSavePayment: (booking: Booking, payment: Payment) => Promise<boolean>;
  onOpen: (id: string) => void;
  onSaveNote: (booking: Booking, note: string) => Promise<boolean>;
}

const Place = ({ label, address, children }: { label: string; address: string; children?: ReactNode }) => (
  <a href={mapHref(address)} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-start gap-3 py-3 text-sm">
    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
    <span className="min-w-0">
      <span className="block font-bold">{label}</span>
      <span className="block break-words underline underline-offset-4">{address}</span>
      {children && <span className="block text-muted-foreground">{children}</span>}
    </span>
  </a>
);

/** Everything about one booking: the whole screen on a phone, a side panel on a computer. */
export function BookingDetail({ open, booking, now, isBusy, onClose, onConfirm, onReschedule, onCancel, onComplete, onReopen, onSaveNote, onSavePayment, onOpen }: BookingDetailProps) {
  const panel = useRef<HTMLDivElement>(null);
  const rows = booking?.move ? moveRows(booking.move) : [];
  const texts = booking ? quickTexts(booking, now) : [];
  const isPast = !!booking && booking.bookingDate < now;

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent
        ref={panel}
        tabIndex={-1}
        // focus the panel, not its first button, so a phone doesn't outline "back" on every visit
        onOpenAutoFocus={(e) => { e.preventDefault(); panel.current?.focus(); }}
        className="w-full overflow-y-auto border-0 bg-[hsl(var(--popover))] p-0 focus:outline-none sm:max-w-md [&>button:last-child]:hidden"
      >
        <div className="sticky top-0 z-10 flex items-center gap-1 border-b bg-[hsl(var(--popover))] px-2 py-2">
          <Button variant="ghost" className="h-12 w-12 shrink-0 p-0 [&_svg]:size-6" onClick={onClose} aria-label="Back">
            <ChevronLeft aria-hidden />
          </Button>
          <SheetTitle className="min-w-0 flex-1 truncate font-body">{booking?.customerName ?? 'Booking'}</SheetTitle>
          {booking && <span className="pr-2"><StatusPill status={booking.status} /></span>}
        </div>
        <SheetDescription className="sr-only">Booking details</SheetDescription>

        <div className="space-y-3 p-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {booking === undefined && <Loading />}
          {booking === null && <Empty>This booking could not be found.</Empty>}
          {booking && (
            <>
              <BookingActions booking={booking} withEmail />

              {texts.length > 0 && (
                <section aria-label="Ready-made texts" className="flex flex-wrap gap-2">
                  {texts.map(({ label, href }) => (
                    <a key={label} href={href} className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-background px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <MessageSquare className="h-4 w-4" aria-hidden /> {label}
                    </a>
                  ))}
                </section>
              )}

              <section className="rounded-xl border bg-background p-4">
                <div className="text-lg font-bold">{format(booking.shopDate, "EEE, MMM d, yyyy 'at' h:mm a")}</div>
                <div>{booking.serviceName}{booking.move?.homeSize && `, ${booking.move.homeSize}`}</div>
                <div className="mt-2 divide-y border-t">
                  {booking.move ? (
                    rows.slice(0, 2).map(([label, value]) => {
                      const [address, access] = value.split('\n');
                      return <Place key={label} label={label} address={address}>{access}</Place>;
                    })
                  ) : (
                    booking.customerAddress && <Place label="Address" address={booking.customerAddress} />
                  )}
                </div>
                {booking.additionalInfo && (
                  <div className="border-t pt-3 text-sm">
                    <div className="font-bold">Customer&apos;s notes</div>
                    <div className="whitespace-pre-wrap break-words">{booking.additionalInfo}</div>
                  </div>
                )}
              </section>

              <section className="break-words rounded-xl border bg-background p-4 text-sm">
                <div className="font-bold">Contact</div>
                <div className="select-text">{booking.customerPhone}</div>
                <div className="select-text">{booking.customerEmail}</div>
              </section>

              {booking.status !== 'Cancelled' && <PaymentSection key={`payment-${booking.id}`} booking={booking} onSave={onSavePayment} />}
              <PrivateNote key={booking.id} booking={booking} onSave={onSaveNote} />

              {isPast && (booking.status === 'Confirmed' || booking.status === 'Pending') && (
                <Button className="h-12 w-full text-base" disabled={isBusy} onClick={() => onComplete(booking)}>
                  <Check aria-hidden /> Mark as completed
                </Button>
              )}
              {booking.status === 'Completed' && (
                <Button variant="outline" className="h-12 w-full" disabled={isBusy} onClick={() => onReopen(booking)}>Not completed yet</Button>
              )}
              {(booking.status === 'Pending' || booking.status === 'Cancelled') && !isPast && (
                <Button className="h-12 w-full text-base" disabled={isBusy} onClick={() => onConfirm(booking)}>
                  <Check aria-hidden /> {booking.status === 'Cancelled' ? 'Confirm again' : 'Confirm'}{booking.customerEmail && ' and email customer'}
                </Button>
              )}
              {(booking.status === 'Pending' || booking.status === 'Confirmed') && (
                <div className="flex gap-2">
                  <Button variant="outline" className="h-12 flex-1" disabled={isBusy} onClick={() => onReschedule(booking)}>
                    <Clock aria-hidden /> Reschedule
                  </Button>
                  <Button variant="outline" className="h-12 flex-1 border-destructive" disabled={isBusy} onClick={() => onCancel(booking)}>
                    {booking.status === 'Pending' ? 'Decline' : 'Cancel booking'}
                  </Button>
                </div>
              )}

              <CustomerHistory booking={booking} onOpen={onOpen} />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
