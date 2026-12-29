import { format } from 'date-fns';
import { Check, ChevronDown, MessageSquare, StickyNote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isOver, quickTexts, type Booking } from '@/lib/admin-bookings';
import { inShopTime, type BookingClash } from '@/lib/booking-slots';
import { AddButton, BookingActions, BookingRow, Empty, Loading, ScreenTitle, SectionTitle, StatusPill } from './parts';

interface TodayScreenProps {
  now: Date;
  todayId: string;
  bookings: Booking[] | null;
  clashes: BookingClash[];
  busyId: string | null;
  onOpen: (id: string) => void;
  onConfirm: (booking: Booking) => void;
  onCancel: (booking: Booking) => void;
  onComplete: (booking: Booking) => void;
  onAdd: () => void;
}

export function TodayScreen({ now, todayId, bookings, clashes, busyId, onOpen, onConfirm, onCancel, onComplete, onAdd }: TodayScreenProps) {
  const active = bookings?.filter((b) => b.status !== 'Cancelled') ?? [];
  const jobs = active.filter((b) => b.status === 'Confirmed');
  const pending = active.filter((b) => b.status === 'Pending' && !isOver(b, now));
  const next = jobs.find((b) => !isOver(b, now));
  const later = jobs.filter((b) => b.dateId === todayId && b !== next && !isOver(b, now));
  const hasStarted = !!next && next.bookingDate <= now;
  const onMyWay = next && !hasStarted && next.dateId === todayId ? quickTexts(next, now)[0] : undefined;
  const finished = active.filter((b) => isOver(b, now));

  return (
    <>
      <ScreenTitle title="Today" action={<AddButton onClick={onAdd} />}>{format(inShopTime(now), 'EEEE, MMMM d')}</ScreenTitle>

      {clashes.length > 0 && (
        <div role="alert" className="mb-4 rounded-xl border border-destructive bg-background p-4 text-sm">
          <div className="font-semibold">These bookings share a time with another one. Reschedule or cancel them:</div>
          {clashes.map((clash) => (
            <button key={clash.id} type="button" onClick={() => onOpen(clash.id)} className="mt-1 flex min-h-11 w-full items-center text-left underline underline-offset-4">
              {clash.customerName}, {format(inShopTime(clash.bookingDate), "MMM d 'at' h:mm a")}
            </button>
          ))}
        </div>
      )}

      {!bookings ? (
        <Loading />
      ) : (
        <div className="lg:grid lg:grid-cols-2 lg:gap-8">
          <div>
            <SectionTitle>Next job</SectionTitle>
            {next ? (
              <article className="rounded-xl border bg-background p-4">
                <button type="button" onClick={() => onOpen(next.id)} className="block w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-2xl font-bold">{format(next.shopDate, 'h:mm a')}</span>
                    <StatusPill status={next.status} />
                  </span>
                  {next.dateId !== todayId && <span className="block font-semibold">{format(next.shopDate, 'EEEE, MMMM d')}</span>}
                  <span className="mt-2 block break-words text-lg font-semibold">{next.customerName}</span>
                  <span className="block text-sm text-muted-foreground">{next.serviceName}</span>
                  <span className="block break-words text-sm text-muted-foreground">{next.move?.origin || next.customerAddress}</span>
                  {next.adminNotes && (
                    <span className="mt-2 flex gap-2 text-sm">
                      <StickyNote className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                      <span className="line-clamp-3 min-w-0 whitespace-pre-wrap break-words">{next.adminNotes}</span>
                    </span>
                  )}
                </button>
                <div className="mt-4"><BookingActions booking={next} /></div>
                {onMyWay && (
                  <Button asChild className="mt-2 h-12 w-full"><a href={onMyWay.href}><MessageSquare aria-hidden /> Text “On my way”</a></Button>
                )}
                {hasStarted && (
                  <Button className="mt-2 h-12 w-full" disabled={busyId === next.id} onClick={() => onComplete(next)}>
                    <Check aria-hidden /> Mark as completed
                  </Button>
                )}
              </article>
            ) : (
              <Empty>No confirmed jobs coming up.</Empty>
            )}
            {later.length > 0 && <SectionTitle>Later today</SectionTitle>}
            <div className="space-y-3">{later.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} />)}</div>
          </div>

          <div>
            <SectionTitle>Waiting for your answer ({pending.length})</SectionTitle>
            {!pending.length && <Empty>You have answered every request.</Empty>}
            <div className="space-y-3">
              {pending.map((b) => (
                <article key={b.id} className="rounded-xl border bg-background p-4">
                  <button type="button" onClick={() => onOpen(b.id)} className="block w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="block break-words font-semibold">{b.customerName}, {b.serviceName}</span>
                    <span className="block text-sm text-muted-foreground">
                      {format(b.shopDate, "EEE, MMM d 'at' h:mm a")}{b.move?.homeSize && `, ${b.move.homeSize}`}
                    </span>
                  </button>
                  <div className="mt-3 flex gap-2">
                    <Button className="h-12 flex-1" disabled={busyId === b.id} onClick={() => onConfirm(b)}><Check aria-hidden /> Confirm</Button>
                    <Button variant="outline" className="h-12 flex-1" disabled={busyId === b.id} onClick={() => onCancel(b)}>Decline</Button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {finished.length > 0 && (
            <details className="group mt-6 lg:col-span-2">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-xl border px-4 text-sm font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                Earlier today ({finished.length})
                <ChevronDown className="h-5 w-5 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                {finished.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} />)}
              </div>
            </details>
          )}
        </div>
      )}
    </>
  );
}
