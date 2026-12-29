'use client';

import { useEffect, useState } from 'react';
import { readLastBooking, type LastBooking } from '@/lib/last-booking';

/** What was requested and what happens next. Without a request in this tab, only the next steps. */
export function BookingSummary() {
  const [booking, setBooking] = useState<LastBooking | null>(null);
  useEffect(() => setBooking(readLastBooking()), []);

  return (
    <>
      {booking && (
        <dl className="divide-y rounded-lg border text-left text-sm">
          {[
            ['Service', booking.service],
            ['When', booking.when],
            ['Price', booking.priceNote ? `${booking.price}\n${booking.priceNote}` : booking.price],
          ].map(([term, value]) => (
            <div key={term} className="flex gap-4 px-4 py-3">
              <dt className="w-16 shrink-0 text-muted-foreground">{term}</dt>
              <dd className="min-w-0 whitespace-pre-line break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p>
        <strong>Your appointment is not confirmed yet.</strong> We will call or email you to confirm the time and the
        final details.
      </p>
      <p className="break-words text-sm">
        {booking ? `We are sending a copy of your request to ${booking.email}.` : 'We are sending you a copy of your request by email.'}{' '}
        If you don&apos;t see it, check your spam folder.
      </p>
    </>
  );
}
