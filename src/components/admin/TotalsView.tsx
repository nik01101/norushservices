import { useState } from 'react';
import { addDays, addMonths, addWeeks, format, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isOver, useBookingsBetween, type Booking } from '@/lib/admin-bookings';
import { dateIdOf, dayFromId } from '@/lib/booking-slots';
import { money } from '@/lib/money';
import { cn } from '@/lib/utils';
import { BookingRow, LoadError, Loading, SectionTitle } from './parts';

/** How many weeks or months the chart shows at once. */
const PERIODS = 6;

const UNITS = {
  week: {
    start: (day: Date) => startOfWeek(day),
    add: addWeeks,
    short: (start: Date) => format(start, 'MMM d'),
    long: (start: Date) => `${format(start, 'MMM d')} to ${format(addDays(start, 6), 'MMM d, yyyy')}`,
  },
  month: {
    start: (day: Date) => startOfMonth(day),
    add: addMonths,
    short: (start: Date) => format(start, 'MMM'),
    long: (start: Date) => format(start, 'MMMM yyyy'),
  },
};

const sum = (bookings: Booking[]) => bookings.reduce((total, b) => total + (b.agreedPrice ?? 0), 0);
const jobs = (count: number) => `${count} ${count === 1 ? 'job' : 'jobs'}`;

interface TotalsViewProps {
  now: Date;
  todayId: string;
  onOpen: (id: string) => void;
}

/** What finished jobs brought in. A job counts on the day it was done, paid or not. */
export function TotalsView({ now, todayId, onOpen }: TotalsViewProps) {
  const [unitName, setUnitName] = useState<keyof typeof UNITS>('month');
  const [pagesBack, setPagesBack] = useState(0);
  const [selected, setSelected] = useState(PERIODS - 1);

  const unit = UNITS[unitName];
  const last = unit.add(unit.start(dayFromId(todayId)), -pagesBack * PERIODS);
  const starts = Array.from({ length: PERIODS }, (_, i) => unit.add(last, i - PERIODS + 1));
  const startIds = starts.map(dateIdOf);
  const endId = dateIdOf(unit.add(last, 1));
  const { bookings, error } = useBookingsBetween(startIds[0], endId);

  const accepted = bookings?.filter((b) => b.status === 'Confirmed' || b.status === 'Completed') ?? [];
  const periods = startIds.map((id, i) => accepted.filter((b) => b.dateId >= id && b.dateId < (startIds[i + 1] ?? endId)));
  const doneTotals = periods.map((period) => sum(period.filter((b) => isOver(b, now))));
  const highest = Math.max(...doneTotals, 1);

  const done = periods[selected].filter((b) => isOver(b, now));
  const coming = periods[selected].filter((b) => !isOver(b, now));
  const owed = done.filter((b) => b.agreedPrice && !b.isPaid);
  const unpriced = done.filter((b) => b.agreedPrice === null);
  const services = [...new Set(done.map((b) => b.serviceName))]
    .map((name) => {
      const ofService = done.filter((b) => b.serviceName === name);
      return { name: name || 'No service', total: sum(ofService), count: ofService.length };
    })
    .sort((a, b) => b.total - a.total || b.count - a.count);
  const topService = Math.max(...services.map((s) => s.total), 1);

  const choose = (name: keyof typeof UNITS) => {
    setUnitName(name);
    setPagesBack(0);
    setSelected(PERIODS - 1);
  };
  const turnPage = (pages: number) => {
    setPagesBack(pagesBack + pages);
    setSelected(PERIODS - 1);
  };

  return (
    <>
      {error && <LoadError what="your totals" />}
      <div className="lg:grid lg:grid-cols-2 lg:gap-8">
        <section className="self-start rounded-xl border bg-background p-4">
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" className="h-11 w-11 p-0" aria-label={`Earlier ${unitName}s`} onClick={() => turnPage(1)}><ChevronLeft aria-hidden /></Button>
            <div className="flex rounded-md border" role="group" aria-label="Group by">
              {(['week', 'month'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={unitName === name}
                  onClick={() => choose(name)}
                  className={cn('min-h-11 px-4 text-sm font-semibold first:rounded-l-md last:rounded-r-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', unitName === name && 'bg-muted')}
                >
                  {name === 'week' ? 'Weeks' : 'Months'}
                </button>
              ))}
            </div>
            <Button variant="outline" className="h-11 w-11 p-0" aria-label={`Later ${unitName}s`} disabled={!pagesBack} onClick={() => turnPage(-1)}><ChevronRight aria-hidden /></Button>
          </div>

          {!bookings ? !error && <Loading /> : (
            <div className="mt-4 flex" role="group" aria-label={`Finished jobs by ${unitName}`}>
              {starts.map((start, i) => (
                <button
                  key={startIds[i]}
                  type="button"
                  aria-pressed={selected === i}
                  aria-label={`${unit.long(start)}: ${money(doneTotals[i])}`}
                  onClick={() => setSelected(i)}
                  className="group min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-40 flex-col items-center justify-end border-b border-foreground/30">
                    <span className={cn('mb-1 text-[11px]', selected === i ? 'font-bold' : 'text-muted-foreground')}>
                      {money(Math.round(doneTotals[i]))}
                    </span>
                    <span
                      className={cn('w-6 rounded-t', selected === i ? 'bg-primary' : 'bg-primary/50 group-hover:bg-primary/70')}
                      style={{ height: `${(doneTotals[i] / highest) * 78}%` }}
                    />
                  </span>
                  <span className={cn('block pb-1 pt-2 text-xs', selected === i ? 'font-bold' : 'text-muted-foreground')}>{unit.short(start)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {bookings && (
          <div>
            <h2 className="mt-6 font-body text-sm font-bold lg:mt-0">{unit.long(starts[selected])}</h2>
            <div className="text-3xl font-bold">{money(sum(done))}</div>
            <div className="text-sm text-muted-foreground">from {jobs(done.length)} finished</div>
            <dl className="mt-3 divide-y rounded-xl border bg-background px-4">
              {[
                ['Paid', sum(done.filter((b) => b.isPaid)), ''],
                ['Still to collect', sum(owed), owed.length ? jobs(owed.length) : ''],
                ...(coming.length ? [['Coming up', sum(coming), jobs(coming.length)] as const] : []),
              ].map(([label, amount, note]) => (
                <div key={label} className="flex min-h-12 items-center justify-between gap-4">
                  <dt>{label}{note && <span className="ml-2 text-sm text-muted-foreground">{note}</span>}</dt>
                  <dd className="font-bold">{money(Number(amount))}</dd>
                </div>
              ))}
            </dl>

            {services.length > 0 && (
              <>
                <SectionTitle>By service</SectionTitle>
                <ul className="space-y-3 rounded-xl border bg-background p-4">
                  {services.map((service) => (
                    <li key={service.name}>
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="min-w-0 break-words">{service.name} <span className="text-muted-foreground">{jobs(service.count)}</span></span>
                        <span className="font-bold">{money(service.total)}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-r bg-primary" style={{ width: `${(service.total / topService) * 100}%` }} aria-hidden />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>

      {owed.length > 0 && <SectionTitle>Still to collect</SectionTitle>}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{owed.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} showDate />)}</div>
      {unpriced.length > 0 && <SectionTitle>Finished without a price ({unpriced.length})</SectionTitle>}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{unpriced.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} showDate />)}</div>
    </>
  );
}
