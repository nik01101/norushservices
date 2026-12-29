import { useState } from 'react';
import { format } from 'date-fns';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { matchesSearch, usePastBookings, type Booking } from '@/lib/admin-bookings';
import { cn } from '@/lib/utils';
import { BookingRow, Empty, LoadError, Loading, ScreenTitle, SectionTitle } from './parts';

const FILTERS = ['Upcoming', 'Pending', 'Past', 'Cancelled'] as const;
type Filter = (typeof FILTERS)[number];

const PAST_PER_PAGE = 25;
/** Searching, and listing cancelled bookings, looks back over this many past bookings at once. */
const PAST_TO_SEARCH = 300;

const EMPTY: Record<Filter, string> = {
  Upcoming: 'No upcoming bookings.',
  Pending: 'You have answered every request.',
  Past: 'No past bookings yet.',
  Cancelled: 'No cancelled bookings.',
};

interface BookingsScreenProps {
  todayId: string;
  upcoming: Booking[] | null;
  onOpen: (id: string) => void;
}

export function BookingsScreen({ todayId, upcoming, onOpen }: BookingsScreenProps) {
  const [filter, setFilter] = useState<Filter>('Upcoming');
  const [search, setSearch] = useState('');
  const [pages, setPages] = useState(1);

  const searching = search.trim() !== '';
  const usesPast = searching || filter === 'Past' || filter === 'Cancelled';
  const pageSize = searching || filter === 'Cancelled' ? PAST_TO_SEARCH : PAST_PER_PAGE;
  const past = usePastBookings(todayId, usesPast ? pageSize * pages : 0);

  const ahead = upcoming ?? [];
  const before = past.bookings ?? [];
  // a search looks everywhere, whatever the filter
  const shown = searching
    ? [...ahead, ...before].filter((b) => matchesSearch(b, search))
    : {
        Upcoming: ahead.filter((b) => b.status !== 'Cancelled'),
        Pending: ahead.filter((b) => b.status === 'Pending'),
        Past: before.filter((b) => b.status !== 'Cancelled'),
        Cancelled: [...ahead, ...before].filter((b) => b.status === 'Cancelled'),
      }[filter];

  const isLoading = !upcoming || (usesPast && !past.bookings && !past.error);
  const days = [...new Set(shown.map((b) => b.dateId))];

  return (
    <>
      <ScreenTitle title="Bookings" />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPages(1); }}
          placeholder="Name, phone or address"
          aria-label="Search all bookings by name, phone or address"
          className="h-12 bg-background pl-10 text-base md:text-base"
        />
      </div>
      {!searching && (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Show">
          {FILTERS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === name}
              onClick={() => { setFilter(name); setPages(1); }}
              className={cn(
                'min-h-11 shrink-0 rounded-full border px-3.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                filter === name ? 'bg-secondary text-secondary-foreground' : 'bg-background',
              )}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4">
        {past.error && usesPast && <LoadError what="past bookings" />}
        {isLoading ? <Loading /> : !shown.length ? (
          <Empty>{searching ? `Nothing found for “${search.trim()}”.` : EMPTY[filter]}</Empty>
        ) : days.map((dateId) => {
          const ofDay = shown.filter((b) => b.dateId === dateId);
          const sameYear = dateId.slice(0, 4) === todayId.slice(0, 4);
          return (
            <section key={dateId}>
              <SectionTitle>
                {dateId === todayId ? 'Today' : format(ofDay[0].shopDate, sameYear ? 'EEEE, MMMM d' : 'EEEE, MMMM d, yyyy')}
              </SectionTitle>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {ofDay.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} />)}
              </div>
            </section>
          );
        })}
        {!isLoading && usesPast && past.hasMore && (
          <Button variant="outline" className="mt-4 h-12 w-full" onClick={() => setPages((n) => n + 1)}>
            {searching ? 'Search older bookings' : 'Show older bookings'}
          </Button>
        )}
      </div>
    </>
  );
}
