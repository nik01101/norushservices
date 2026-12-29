import { EMPTY_MOVE, type MoveDetails } from '@/lib/moving';

/**
 * Readers for what visitors saved. One odd value in the database must not stop the admin
 * panel from showing everything else.
 */

export const asText = (value: unknown) =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';

/** A Firestore timestamp as a Date, or null when it is anything else. */
export const asDate = (value: unknown): Date | null => {
  const toDate = (value as { toDate?: unknown } | null | undefined)?.toDate;
  return typeof toDate === 'function' ? (toDate.call(value) as Date) : null;
};

export const asMove = (value: unknown): MoveDetails | undefined =>
  value && typeof value === 'object'
    ? (Object.fromEntries(
        Object.keys(EMPTY_MOVE).map((key) => [key, asText((value as Record<string, unknown>)[key])]),
      ) as unknown as MoveDetails)
    : undefined;
