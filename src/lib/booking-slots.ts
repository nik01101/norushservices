import { format } from 'date-fns';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type Firestore,
} from 'firebase/firestore';
import { asText } from '@/lib/saved-data';

/**
 * One booking per hour.
 *
 * Every active booking owns one document in `booked_slots`, whose id is its date and time
 * (for example 2026-12-30_2100). Both are written in the same transaction, and firestore.rules
 * refuses a booking without its slot, so two bookings can never share an hour. Slots are
 * public, so they only hold a date and the booking's id: never customer details.
 */

/** Appointments happen in New York, whatever the time zone of the browser. */
const TIME_ZONE = 'America/New_York';

export class SlotTakenError extends Error {
  constructor() {
    super('This time is already booked.');
    this.name = 'SlotTakenError';
  }
}

export const dateIdOf = (day: Date) => format(day, 'yyyy-MM-dd');

/** Local midnight of a "2026-12-30" id, for calendars. */
export const dayFromId = (dateId: string) => {
  const [year, month, day] = dateId.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/** "9:00 PM" and "09:00 PM" both become "2100". */
export const slotKey = (time: string) => {
  const [clock, period = ''] = time.trim().split(' ');
  const [hours, minutes] = clock.split(':').map(Number);
  const hour24 = (hours % 12) + (period.toUpperCase() === 'PM' ? 12 : 0);
  return `${String(hour24).padStart(2, '0')}${String(minutes).padStart(2, '0')}`;
};

export const slotIdOf = (dateId: string, time: string) => `${dateId}_${slotKey(time)}`;

const shopParts = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
});

/** A date whose local fields read as New York time. Only for formatting and calendars. */
export const inShopTime = (date: Date) => {
  const part = Object.fromEntries(shopParts.formatToParts(date).map((p) => [p.type, Number(p.value)]));
  return new Date(part.year, part.month - 1, part.day, part.hour, part.minute);
};

/** The real moment of an appointment, read as New York time. */
export const slotDate = (dateId: string, time: string) => {
  const [year, month, day] = dateId.split('-').map(Number);
  const key = slotKey(time);
  const wall = Date.UTC(year, month - 1, day, Number(key.slice(0, 2)), Number(key.slice(2)));
  // New York is 4 hours behind UTC in summer and 5 in winter
  const summer = new Date(wall + 4 * 3600_000);
  const readsBack = format(inShopTime(summer), 'yyyy-MM-dd_HHmm') === `${dateId}_${key}`;
  return readsBack ? summer : new Date(wall + 5 * 3600_000);
};

const isCancelled = (status: unknown) => String(status).toLowerCase() === 'cancelled';

const slotIdOfBooking = (data: { slotId?: string; bookingDate: Timestamp }) =>
  data.slotId ?? format(inShopTime(data.bookingDate.toDate()), 'yyyy-MM-dd_HHmm');

/** Saves a customer's request and takes its hour, or throws SlotTakenError. */
export async function createBooking(db: Firestore, data: Record<string, unknown>, dateId: string, time: string) {
  const slotId = slotIdOf(dateId, time);
  const slotRef = doc(db, 'booked_slots', slotId);
  const bookingRef = doc(collection(db, 'bookings'));

  try {
    await runTransaction(db, async (tx) => {
      if ((await tx.get(slotRef)).exists()) throw new SlotTakenError();
      tx.set(slotRef, { date: dateId, bookingId: bookingRef.id });
      tx.set(bookingRef, {
        ...data,
        bookingDate: Timestamp.fromDate(slotDate(dateId, time)),
        slotId,
        slotTime: time,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    // The rules also refuse an hour that was taken, switched off or blocked a moment ago
    if ((error as { code?: string }).code === 'permission-denied') {
      console.error('Booking refused by firestore.rules:', error);
      throw new SlotTakenError();
    }
    throw error;
  }
  return bookingRef.id;
}

/** Admin: moves a booking to another hour, freeing the old one. */
export async function moveBooking(db: Firestore, bookingId: string, dateId: string, time: string) {
  const bookingRef = doc(db, 'bookings', bookingId);
  const slotId = slotIdOf(dateId, time);
  const slotRef = doc(db, 'booked_slots', slotId);

  await runTransaction(db, async (tx) => {
    const booking = (await tx.get(bookingRef)).data() as { slotId?: string; bookingDate: Timestamp; status: string };
    const oldSlotRef = doc(db, 'booked_slots', slotIdOfBooking(booking));
    const [slot, oldSlot] = [await tx.get(slotRef), await tx.get(oldSlotRef)];
    const active = !isCancelled(booking.status);

    if (active && slot.exists() && slot.data().bookingId !== bookingId) throw new SlotTakenError();
    if (active && !slot.exists()) tx.set(slotRef, { date: dateId, bookingId });
    if (oldSlotRef.id !== slotId && oldSlot.data()?.bookingId === bookingId) tx.delete(oldSlotRef);
    tx.update(bookingRef, { bookingDate: Timestamp.fromDate(slotDate(dateId, time)), slotId, slotTime: time });
  });
}

export interface BookingChange {
  status?: string;
  adminNotes?: string;
  /** In dollars. null removes it. */
  agreedPrice?: number | null;
  isPaid?: boolean;
}

/**
 * Admin: changes a booking's status, private note or payment. Cancelling frees its hour; any other status
 * needs it, and bookings saved before `booked_slots` existed get theirs here.
 */
export async function updateBooking(db: Firestore, bookingId: string, change: BookingChange) {
  const bookingRef = doc(db, 'bookings', bookingId);

  await runTransaction(db, async (tx) => {
    const booking = (await tx.get(bookingRef)).data() as { slotId?: string; bookingDate: Timestamp; status: string };
    const slotId = slotIdOfBooking(booking);
    const slotRef = doc(db, 'booked_slots', slotId);
    const slot = await tx.get(slotRef);
    const owned = slot.data()?.bookingId === bookingId;

    if (isCancelled(change.status ?? booking.status)) {
      if (owned) tx.delete(slotRef);
    } else if (!owned) {
      if (slot.exists()) throw new SlotTakenError();
      tx.set(slotRef, { date: slotId.slice(0, 10), bookingId });
    }
    tx.update(bookingRef, { ...change, slotId });
  });
}

export interface BookingClash {
  id: string;
  customerName: string;
  bookingDate: Date;
}

/**
 * Admin: gives an hour to upcoming bookings that were saved before `booked_slots` existed.
 * Returns the ones whose hour already belongs to another booking, which need a new time.
 * Also frees hours whose booking was deleted by hand in the Firebase console.
 */
export async function claimMissingSlots(db: Firestore): Promise<BookingClash[]> {
  // slots first: any slot read here already has its booking when the bookings are read
  const today = format(inShopTime(new Date()), 'yyyy-MM-dd');
  const slots = await getDocs(query(collection(db, 'booked_slots'), where('date', '>', today)));
  const upcoming = await getDocs(
    query(collection(db, 'bookings'), where('bookingDate', '>=', Timestamp.now()), orderBy('bookingDate')),
  );
  const bookingIds = new Set(upcoming.docs.map((d) => d.id));
  await Promise.all(slots.docs.filter((s) => !bookingIds.has(s.data().bookingId)).map((s) => deleteDoc(s.ref)));

  const missing = upcoming.docs
    .filter((d) => !d.data().slotId && !isCancelled(d.data().status))
    // confirmed customers keep their hour first, then whoever asked earlier
    .sort((a, b) => {
      const rank = (d: typeof a) => (String(d.data().status).toLowerCase() === 'confirmed' ? 0 : 1);
      const asked = (d: typeof a) => d.data().createdAt?.toMillis?.() ?? 0;
      return rank(a) - rank(b) || asked(a) - asked(b);
    });

  const clashes: BookingClash[] = [];
  for (const booking of missing) {
    try {
      await updateBooking(db, booking.id, { status: booking.data().status });
    } catch (error) {
      if (!(error instanceof SlotTakenError)) throw error;
      clashes.push({
        id: booking.id,
        customerName: asText(booking.data().customerName),
        bookingDate: booking.data().bookingDate.toDate(),
      });
    }
  }
  return clashes;
}
