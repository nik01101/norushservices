'use server';

import { format } from 'date-fns';
import type { DocumentData } from 'firebase-admin/firestore';
import { inShopTime } from '@/lib/booking-slots';
import {
  sendBookingCancellationEmail,
  sendBookingConfirmationEmails,
  sendBookingRescheduledEmail,
  sendBookingStatusConfirmationEmail,
} from '@/lib/email';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { EMPTY_MOVE, type MoveDetails } from '@/lib/moving';

/**
 * Anyone on the internet can call the functions exported here, with any arguments. They only
 * accept a booking's id: the recipient and the contents come from the saved booking.
 */

const MAX_AGE = 15 * 60_000;

const text = (value: unknown, max = 200) => (typeof value === 'string' ? value.slice(0, max) : '');

const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{1,128}$/.test(value);

async function emailDataOf(booking: DocumentData) {
  // the name and price come from the catalog, not from what the customer's browser saved
  const service = isId(booking.serviceId)
    ? (await adminDb.doc(`services/${booking.serviceId}`).get()).data()
    : undefined;
  const date = inShopTime(booking.bookingDate.toDate());
  const move = booking.move
    ? (Object.fromEntries(Object.keys(EMPTY_MOVE).map((key) => [key, text(booking.move[key], 300)])) as unknown as MoveDetails)
    : undefined;

  return {
    customerName: text(booking.customerName, 100),
    customerEmail: text(booking.customerEmail),
    customerPhone: text(booking.customerPhone, 40),
    serviceName: text(service?.name) || 'No Rush service',
    servicePrice: text(service?.price).replace(/^\$\$/, '$') || 'Fixed Rate',
    formattedDate: format(date, 'EEEE, MMMM d, yyyy'),
    formattedTime: format(date, 'h:mm a'),
    customerAddress: text(booking.customerAddress, 300),
    move,
    additionalInfo: text(booking.additionalInfo, 2000) || undefined,
  };
}

/** After a customer books: emails them and the business, once per booking. */
export async function emailNewBooking(bookingId: string) {
  if (!isId(bookingId)) return;
  const ref = adminDb.doc(`bookings/${bookingId}`);

  const booking = await adminDb.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const data = snapshot.data();
    if (!data || data.status !== 'pending' || data.requestEmailedAt) return null;
    // the time the database saved it, which the browser can't choose
    if (Date.now() - snapshot.createTime!.toMillis() > MAX_AGE) return null;
    tx.update(ref, { requestEmailedAt: new Date() });
    return data;
  });

  if (booking) await sendBookingConfirmationEmails(await emailDataOf(booking));
}

/** The booking an administrator just changed. Throws when the caller is not one. */
async function bookingForAdmin(bookingId: string, idToken: string) {
  if (!isId(bookingId) || typeof idToken !== 'string') return undefined;
  const { uid } = await adminAuth.verifyIdToken(idToken);
  if (!(await adminDb.doc(`admins/${uid}`).get()).exists) throw new Error('Administrators only.');
  return (await adminDb.doc(`bookings/${bookingId}`).get()).data();
}

/** After an administrator confirms or cancels a booking: tells the customer. Returns whether it was sent. */
export async function emailBookingStatus(bookingId: string, idToken: string) {
  const booking = await bookingForAdmin(bookingId, idToken);
  if (booking?.status === 'Confirmed') return (await sendBookingStatusConfirmationEmail(await emailDataOf(booking))).success;
  if (booking?.status === 'Cancelled') return (await sendBookingCancellationEmail(await emailDataOf(booking))).success;
  return false;
}

/** After an administrator moves a booking: tells the customer the new time. Returns whether it was sent. */
export async function emailBookingRescheduled(bookingId: string, idToken: string) {
  const booking = await bookingForAdmin(bookingId, idToken);
  if (!booking || booking.status === 'Cancelled') return false;
  return (await sendBookingRescheduledEmail(await emailDataOf(booking), booking.status === 'Confirmed')).success;
}
