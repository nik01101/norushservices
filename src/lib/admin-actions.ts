'use server';

import { revalidateTag } from 'next/cache';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { dateIdOf, dayFromId, slotDate, slotIdOf } from '@/lib/booking-slots';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { LIMITS } from '@/lib/limits';
import { SERVICES_TAG } from '@/lib/service-cards';
import { parsePrice } from '@/lib/money';
import { EMPTY_MOVE, MOVING_SERVICE_ID, type MoveDetails } from '@/lib/moving';
import { getGoogleMapsApiKey } from '@/lib/server-utils';

/**
 * Anyone on the internet can call the functions exported here, with any arguments. This access
 * skips firestore.rules, so each one first checks that the caller is an administrator.
 */

async function isAdmin(idToken: unknown) {
  if (typeof idToken !== 'string') return false;
  try {
    const { uid } = await adminAuth.verifyIdToken(idToken);
    return (await adminDb.doc(`admins/${uid}`).get()).exists;
  } catch {
    return false;
  }
}

/** For address suggestions. `null` leaves a plain address field. */
export async function mapsKeyForAdmin(idToken: string) {
  return (await isAdmin(idToken)) ? getGoogleMapsApiKey() : null;
}

/** After a service is edited: rebuilds the pages that show it, without waiting for their next refresh. */
export async function refreshServicePages(idToken: string) {
  if (!(await isAdmin(idToken))) return;
  revalidateTag(SERVICES_TAG);
}

export interface NewBooking {
  serviceId: string;
  customerName: string;
  customerPhone: string;
  /** Optional, unlike in the public form: people who call may not give one. */
  customerEmail: string;
  customerAddress: string;
  move?: MoveDetails;
  additionalInfo: string;
  adminNotes: string;
  /** In dollars. null when nothing was agreed yet. */
  agreedPrice: number | null;
  dateId: string;
  time: string;
}

type Result = { ok: true; id: string } | { ok: false; reason: 'taken' | 'invalid' | 'not-admin' | 'failed' };

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Saves a confirmed booking for a customer who called or wrote, and takes its hour. */
export async function addBooking(input: NewBooking, idToken: string): Promise<Result> {
  if (!(await isAdmin(idToken))) return { ok: false, reason: 'not-admin' };

  const customerName = text(input?.customerName, LIMITS.name);
  const customerPhone = text(input?.customerPhone, LIMITS.phone);
  const customerEmail = text(input?.customerEmail, LIMITS.email);
  const customerAddress = text(input?.customerAddress, 300);
  const { serviceId, dateId, time, agreedPrice } = input ?? {};
  const isValid =
    customerName && customerPhone && customerAddress
    && (!customerEmail || /^[^@\s]+@[^@\s]+$/.test(customerEmail))
    && (agreedPrice == null || (typeof agreedPrice === 'number' && parsePrice(String(agreedPrice)) === agreedPrice))
    && typeof serviceId === 'string' && /^[\w-]{1,128}$/.test(serviceId)
    && typeof dateId === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateId) && dateIdOf(dayFromId(dateId)) === dateId
    && typeof time === 'string' && /^(0?[1-9]|1[0-2]):[0-5]\d (AM|PM)$/.test(time);
  if (!isValid) return { ok: false, reason: 'invalid' };

  const bookingDate = slotDate(dateId, time);
  if (bookingDate <= new Date()) return { ok: false, reason: 'invalid' };

  try {
    const service = (await adminDb.doc(`services/${serviceId}`).get()).data();
    if (!service) return { ok: false, reason: 'invalid' };
    const isMoving = service.serviceId === MOVING_SERVICE_ID;
    const move = Object.fromEntries(Object.keys(EMPTY_MOVE).map((key) => [key, text(input.move?.[key as keyof MoveDetails], 300)]));
    if (isMoving && Object.values(move).some((value) => !value)) return { ok: false, reason: 'invalid' };

    const slotId = slotIdOf(dateId, time);
    const slotRef = adminDb.doc(`booked_slots/${slotId}`);
    const bookingRef = adminDb.collection('bookings').doc();
    const isSaved = await adminDb.runTransaction(async (tx) => {
      if ((await tx.get(slotRef)).exists) return false;
      tx.create(slotRef, { date: dateId, bookingId: bookingRef.id });
      tx.create(bookingRef, {
        serviceId,
        serviceName: text(service.name, 200),
        servicePrice: text(service.price, 100).replace(/^\$\$/, '$') || 'Fixed Rate',
        customerName,
        customerPhone,
        customerEmail,
        customerAddress,
        ...(isMoving && { move }),
        additionalInfo: text(input.additionalInfo, LIMITS.additionalInfo),
        adminNotes: text(input.adminNotes, LIMITS.adminNotes),
        agreedPrice: typeof agreedPrice === 'number' ? agreedPrice : null,
        isPaid: false,
        bookingDate: Timestamp.fromDate(bookingDate),
        slotId,
        slotTime: time,
        status: 'Confirmed',
        addedByAdmin: true,
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
    return isSaved ? { ok: true, id: bookingRef.id } : { ok: false, reason: 'taken' };
  } catch (error) {
    console.error('Error adding a booking by hand:', error);
    return { ok: false, reason: 'failed' };
  }
}
