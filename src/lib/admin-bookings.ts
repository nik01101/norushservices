import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { collection, doc, limit, onSnapshot, orderBy, query, Timestamp, where, type DocumentData } from 'firebase/firestore';
import { db } from '@/firebaseConfig';
import { dateIdOf, inShopTime, slotDate } from '@/lib/booking-slots';
import type { MoveDetails } from '@/lib/moving';
import { DEFAULT_SERVICES, priceNoteOf } from '@/lib/pricing';
import { asDate, asMove, asText } from '@/lib/saved-data';

/** What the admin panel reads from Firestore. Only an administrator may subscribe to bookings and messages. */

export type BookingStatus = 'Confirmed' | 'Pending' | 'Cancelled' | 'Completed';

export interface Booking {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceName: string;
  bookingDate: Date;
  /** The same moment, with fields that read as New York time. Only for showing it. */
  shopDate: Date;
  dateId: string;
  additionalInfo: string;
  /** Written by an administrator. Never sent to the customer. */
  adminNotes: string;
  /** In dollars. null when none was written. */
  agreedPrice: number | null;
  isPaid: boolean;
  customerAddress: string;
  move?: MoveDetails;
  status: BookingStatus;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: 'read' | 'unread';
  createdAt: Date | null;
}

export interface TimeSlot {
  time: string;
  available: boolean;
}

const statusOf = (value: unknown): BookingStatus => {
  const status = asText(value).toLowerCase();
  return (['Confirmed', 'Cancelled', 'Completed'] as const).find((s) => s.toLowerCase() === status) ?? 'Pending';
};

const toBooking = (id: string, data: DocumentData): Booking => {
  const bookingDate = asDate(data.bookingDate) ?? new Date(0);
  const shopDate = inShopTime(bookingDate);
  return {
    id,
    customerName: asText(data.customerName) || 'No name',
    customerEmail: asText(data.customerEmail),
    customerPhone: asText(data.customerPhone),
    serviceName: asText(data.serviceName),
    bookingDate,
    shopDate,
    dateId: dateIdOf(shopDate),
    additionalInfo: asText(data.additionalInfo),
    adminNotes: asText(data.adminNotes),
    agreedPrice: typeof data.agreedPrice === 'number' ? data.agreedPrice : null,
    isPaid: data.isPaid === true,
    customerAddress: asText(data.customerAddress),
    move: asMove(data.move),
    status: statusOf(data.status),
  };
};

const toMessage = (id: string, data: DocumentData): ContactMessage => ({
  id,
  name: asText(data.name),
  email: asText(data.email),
  phone: asText(data.phone),
  message: asText(data.message),
  status: data.status === 'unread' ? 'unread' : 'read',
  createdAt: asDate(data.createdAt),
});

/** The current time, refreshed every minute, so "today" is still right if the panel stays open overnight. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 60_000);
    // phones pause timers while the browser is in the background
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return now;
}

const failed = (what: string, setError: (error: boolean) => void) => (error: Error) => {
  console.error(`Error loading ${what}:`, error);
  setError(true);
};

const startOf = (dateId: string) => Timestamp.fromDate(slotDate(dateId, '12:00 AM'));

/** Every booking from today on, soonest first. `null` while loading. */
export function useUpcomingBookings(todayId: string) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const upcoming = query(collection(db, 'bookings'), where('bookingDate', '>=', startOf(todayId)), orderBy('bookingDate', 'asc'));
    return onSnapshot(upcoming, (snapshot) => {
      setBookings(snapshot.docs.map((d) => toBooking(d.id, d.data())));
      setError(false);
    }, failed('upcoming bookings', setError));
  }, [todayId]);

  return { bookings, error };
}

/** The last `count` bookings before today, newest first. Reads nothing while `count` is 0. */
export function usePastBookings(todayId: string, count: number) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!count) return;
    // one more than shown, to know if there are older ones
    const past = query(collection(db, 'bookings'), where('bookingDate', '<', startOf(todayId)), orderBy('bookingDate', 'desc'), limit(count + 1));
    return onSnapshot(past, (snapshot) => {
      setBookings(snapshot.docs.slice(0, count).map((d) => toBooking(d.id, d.data())));
      setHasMore(snapshot.docs.length > count);
      setError(false);
    }, failed('past bookings', setError));
  }, [todayId, count]);

  return { bookings, hasMore, error };
}

/** Every booking from one day up to, but not including, another. `null` while loading. */
export function useBookingsBetween(startId: string, endId: string) {
  const [found, setFound] = useState<{ range: string; bookings: Booking[] }>();
  const [error, setError] = useState(false);
  const range = `${startId} ${endId}`;

  useEffect(() => {
    const between = query(
      collection(db, 'bookings'),
      where('bookingDate', '>=', startOf(startId)),
      where('bookingDate', '<', startOf(endId)),
      orderBy('bookingDate', 'asc'),
    );
    return onSnapshot(between, (snapshot) => {
      setFound({ range, bookings: snapshot.docs.map((d) => toBooking(d.id, d.data())) });
      setError(false);
    }, failed('bookings for the totals', setError));
  }, [range, startId, endId]);

  return { bookings: found?.range === range ? found.bookings : null, error };
}

/** The `count` bookings with the latest dates, newest first. */
export function useRecentBookings(count: number) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => onSnapshot(
    query(collection(db, 'bookings'), orderBy('bookingDate', 'desc'), limit(count + 1)),
    (snapshot) => {
      setBookings(snapshot.docs.slice(0, count).map((d) => toBooking(d.id, d.data())));
      setHasMore(snapshot.docs.length > count);
      setError(false);
    },
    failed('recent bookings', setError),
  ), [count]);

  return { bookings, hasMore, error };
}

/** Other bookings with the same phone number or the same email, newest first. */
export function useCustomerHistory({ id, customerPhone, customerEmail }: Booking) {
  const [byPhone, setByPhone] = useState<Booking[]>([]);
  const [byEmail, setByEmail] = useState<Booking[]>([]);

  useEffect(() => {
    const watch = (field: string, value: string, set: (bookings: Booking[]) => void) => {
      set([]);
      if (!value) return () => {};
      return onSnapshot(
        query(collection(db, 'bookings'), where(field, '==', value), limit(50)),
        (snapshot) => set(snapshot.docs.map((d) => toBooking(d.id, d.data()))),
        (error) => console.error("Error loading a customer's bookings:", error),
      );
    };
    const stopPhone = watch('customerPhone', customerPhone, setByPhone);
    const stopEmail = watch('customerEmail', customerEmail, setByEmail);
    return () => { stopPhone(); stopEmail(); };
  }, [customerPhone, customerEmail]);

  const all = new Map([...byPhone, ...byEmail].map((b) => [b.id, b]));
  all.delete(id);
  return [...all.values()].sort((a, b) => b.bookingDate.getTime() - a.bookingDate.getTime());
}

/** One booking, kept up to date. `undefined` while loading, `null` when it doesn't exist. */
export function useBooking(id: string | null) {
  const [found, setFound] = useState<{ id: string; booking: Booking | null }>();

  useEffect(() => {
    if (!id) return;
    return onSnapshot(
      doc(db, 'bookings', id),
      (d) => setFound({ id, booking: d.exists() ? toBooking(d.id, d.data()) : null }),
      (error) => {
        console.error('Error loading a booking:', error);
        setFound({ id, booking: null });
      },
    );
  }, [id]);

  return found?.id === id ? found?.booking : undefined;
}

/** Every message nobody has marked as read, newest first, however old it is. */
export function useUnreadMessages() {
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => onSnapshot(
    // sorted here: Firestore would need an index to filter and sort at once
    query(collection(db, 'contact_messages'), where('status', '==', 'unread')),
    (snapshot) => {
      const time = (m: ContactMessage) => m.createdAt?.getTime() ?? 0;
      setMessages(snapshot.docs.map((d) => toMessage(d.id, d.data())).sort((a, b) => time(b) - time(a)));
      setError(false);
    },
    failed('new messages', setError),
  ), []);

  return { messages, error };
}

/** The newest `count` messages from the contact form, read or not. Reads nothing while `count` is 0. */
export function useMessages(count: number) {
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!count) return;
    const newest = query(collection(db, 'contact_messages'), orderBy('createdAt', 'desc'), limit(count + 1));
    return onSnapshot(newest, (snapshot) => {
      setMessages(snapshot.docs.slice(0, count).map((d) => toMessage(d.id, d.data())));
      setHasMore(snapshot.docs.length > count);
      setError(false);
    }, failed('messages', setError));
  }, [count]);

  return { messages, hasMore, error };
}

/** The usual hours, used by every day without hours of its own. */
export function useDefaultSlots() {
  const [slots, setSlots] = useState<TimeSlot[] | null>(null);
  useEffect(() => onSnapshot(
    doc(db, 'availability', 'settings'),
    (d) => setSlots(d.data()?.timeSlots ?? []),
    (error) => console.error('Error loading the usual hours:', error),
  ), []);
  return slots;
}

/** The hours of one day. `slots` is null when the day follows the usual hours. */
export function useDay(dateId: string | null) {
  const [day, setDay] = useState<{ dateId: string; isBlocked: boolean; slots: TimeSlot[] | null }>();
  useEffect(() => {
    if (!dateId) return;
    return onSnapshot(
      doc(db, 'daily_availability', dateId),
      (d) => setDay({ dateId, isBlocked: d.data()?.isBlocked ?? false, slots: d.data()?.timeSlots ?? null }),
      (error) => console.error('Error loading a day:', error),
    );
  }, [dateId]);
  return day?.dateId === dateId ? day : undefined;
}

export function useBlockedDays() {
  const [dateIds, setDateIds] = useState<string[]>([]);
  useEffect(() => onSnapshot(
    query(collection(db, 'daily_availability'), where('isBlocked', '==', true)),
    (snapshot) => setDateIds(snapshot.docs.map((d) => d.id)),
    (error) => console.error('Error loading blocked days:', error),
  ), []);
  return dateIds;
}

export interface ServiceOption {
  /** The document's id, saved on the booking */
  id: string;
  /** What kind of service it is, such as `local-moving` */
  serviceId: string;
  name: string;
  description: string;
  price: string;
  priceNote: string;
}

export function useServices() {
  const [services, setServices] = useState<ServiceOption[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    return onSnapshot(collection(db, 'services'), (snapshot) => {
      setServices(snapshot.docs.map((d) => {
        const { serviceId, name, description, price, priceNote } = d.data();
        return {
          id: d.id,
          serviceId: asText(serviceId),
          name: asText(name),
          description: asText(description ?? DEFAULT_SERVICES[serviceId]?.description),
          price: asText(price),
          priceNote: priceNoteOf({ serviceId, priceNote }),
        };
      }).sort((a, b) => a.name.localeCompare(b.name)));
      setError(false);
    }, failed('services', setError));
  }, []);
  return { services, error };
}

const digits = (phone: string) => phone.replace(/[^\d+]/g, '');

/** The same for "(212) 555-0100" and "+1 212 555 0100". */
export const phoneKey = (phone: string) => phone.replace(/\D/g, '').slice(-10);

// Customers type these values: only a number or an address may reach the link
export const callHref = (phone: string) => `tel:${digits(phone)}`;
export const textHref = (phone: string) => `sms:${digits(phone)}`;
/** Opens the phone's messages app with the text written. `?&` is what both iPhone and Android accept. */
const readyText = (phone: string, body: string) => `${textHref(phone)}?&body=${encodeURIComponent(body)}`;

/** Texts that fit where the booking is now. Nothing is sent until the person presses send. */
export function quickTexts(booking: Booking, now: Date): { label: string; href: string }[] {
  if (!hasNumber(booking.customerPhone)) return [];
  const hello = `Hi ${booking.customerName.trim().split(/\s+/)[0]}, this is No Rush.`;
  const service = booking.serviceName || 'No Rush';
  const time = format(booking.shopDate, 'h:mm a');
  const text = (label: string, body: string) => ({ label, href: readyText(booking.customerPhone, `${hello} ${body}`) });

  if (isOver(booking, now)) {
    return booking.status === 'Completed' || booking.status === 'Confirmed'
      ? [text('Thank you', 'Thank you for choosing us! If you need anything else, just reply to this text.')]
      : [];
  }
  if (booking.status !== 'Confirmed') return [];
  return [
    text('On my way', `I'm on my way to your ${time} ${service} appointment.`),
    text('Running late', `I'm running a little late for your ${time} appointment. Sorry for the wait, I'll be there as soon as I can.`),
    text('Reminder', `This is a reminder of your ${service} appointment on ${format(booking.shopDate, "EEEE, MMMM d 'at' h:mm a")}. See you then!`),
  ];
}

export const mailHref = (email: string) => `mailto:${encodeURIComponent(email).replace('%40', '@')}`;
export const mapHref = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
export const hasNumber = (phone: string) => /\d{3}/.test(digits(phone));

/** A job stays in view for an hour after it starts, or until it is marked as completed. */
const ARRIVING = 60 * 60_000;
export const isOver = (booking: Booking, now: Date) =>
  booking.status === 'Completed' || booking.bookingDate.getTime() + ARRIVING <= now.getTime();

/** Where the job starts: a move begins at its pickup address. */
export const firstStop = (booking: Booking) => booking.move?.origin || booking.customerAddress;

/** Finds a name, phone number (typed in any format), address, email or service. */
export function matchesSearch(booking: Booking, search: string) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  const { customerName, customerEmail, customerAddress, serviceName, move, adminNotes } = booking;
  const fields = [customerName, customerEmail, customerAddress, serviceName, move?.origin, move?.destination, adminNotes];
  if (fields.some((field) => field?.toLowerCase().includes(text))) return true;
  const number = text.replace(/\D/g, '');
  return /^[\d\s()+.-]+$/.test(text) && number.length >= 3 && booking.customerPhone.replace(/\D/g, '').includes(number);
}
