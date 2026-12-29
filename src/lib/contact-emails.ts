'use server';

import { sendContactMessageEmail } from '@/lib/email';
import { adminDb } from '@/lib/firebase-admin';
import { LIMITS } from '@/lib/limits';

/**
 * Anyone on the internet can call the function exported here, with any argument. It only
 * accepts a message's id, and it always writes to the business, once per message.
 */

const MAX_AGE = 15 * 60_000;

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');

/** After a visitor uses the contact form: tells the business. */
export async function emailContactMessage(messageId: string) {
  if (typeof messageId !== 'string' || !/^[\w-]{1,128}$/.test(messageId)) return;
  const ref = adminDb.doc(`contact_messages/${messageId}`);

  const message = await adminDb.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const data = snapshot.data();
    if (!data || data.emailedAt) return null;
    // the time the database saved it, which the browser can't choose
    if (Date.now() - snapshot.createTime!.toMillis() > MAX_AGE) return null;
    tx.update(ref, { emailedAt: new Date() });
    return data;
  });
  if (!message) return;

  await sendContactMessageEmail({
    name: text(message.name, LIMITS.name),
    email: text(message.email, LIMITS.email),
    phone: text(message.phone, LIMITS.phone),
    message: text(message.message, LIMITS.message),
  });
}
