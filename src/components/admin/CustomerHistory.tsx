import { useCustomerHistory, type Booking } from '@/lib/admin-bookings';
import { BookingRow } from './parts';

/** The same person's other bookings, found by phone number or email. Nothing for a first-time customer. */
export function CustomerHistory({ booking, onOpen }: { booking: Booking; onOpen: (id: string) => void }) {
  const others = useCustomerHistory(booking);
  if (!others.length) return null;
  return (
    <section>
      <h3 className="mb-2 mt-4 font-body text-sm font-bold">Other bookings by this customer ({others.length})</h3>
      <div className="space-y-3">{others.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} showDate />)}</div>
    </section>
  );
}
