import { useState } from 'react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { matchesSearch, phoneKey, useRecentBookings, type Booking } from '@/lib/admin-bookings';
import { money } from '@/lib/money';
import { Empty, LoadError, Loading } from './parts';

/** The list is made from this many of the latest bookings. */
const RECENT = 500;

/** One entry per phone number, or per email when there is no number. Newest booking first. */
function groupByCustomer(bookings: Booking[]) {
  const customers = new Map<string, Booking[]>();
  for (const booking of bookings) {
    if (booking.status === 'Cancelled') continue;
    const key = phoneKey(booking.customerPhone) || booking.customerEmail.toLowerCase() || booking.id;
    customers.set(key, [...(customers.get(key) ?? []), booking]);
  }
  return [...customers.entries()];
}

export function CustomersView({ onOpen }: { onOpen: (id: string) => void }) {
  const { bookings, hasMore, error } = useRecentBookings(RECENT);
  const [search, setSearch] = useState('');

  const customers = groupByCustomer(bookings ?? []).filter(([, theirs]) => theirs.some((b) => matchesSearch(b, search)));

  return (
    <>
      {error && <LoadError what="your customers" />}
      <Input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Name, phone or address"
        aria-label="Search customers by name, phone or address"
        className="mb-4 h-12 bg-background text-base md:text-base"
      />
      {!bookings ? !error && <Loading /> : !customers.length ? <Empty>No customers found.</Empty> : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {customers.map(([key, theirs]) => {
            const total = theirs.reduce((sum, b) => sum + (b.agreedPrice ?? 0), 0);
            return (
              <button
                key={key}
                type="button"
                onClick={() => onOpen(theirs[0].id)}
                className="flex min-h-16 w-full items-center gap-3 rounded-xl border bg-background px-4 py-3 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{theirs[0].customerName}</span>
                  <span className="block truncate text-sm text-muted-foreground">Latest: {theirs[0].serviceName}, {format(theirs[0].shopDate, 'MMM d, yyyy')}</span>
                </span>
                <span className="shrink-0 text-right text-sm">
                  <span className="block font-bold">{theirs.length} {theirs.length === 1 ? 'booking' : 'bookings'}</span>
                  {total > 0 && <span className="block text-muted-foreground">{money(total)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {hasMore && <div className="mt-4 text-center text-sm text-muted-foreground">Made from your latest {RECENT} bookings.</div>}
    </>
  );
}
