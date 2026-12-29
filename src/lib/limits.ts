/**
 * Longest text each form field accepts. firestore.rules refuses anything longer, so both
 * must change together.
 */
export const LIMITS = {
  name: 100,
  email: 254,
  phone: 40,
  address: 300,
  additionalInfo: 2000,
  message: 5000,
} as const;

/** How far ahead customers can book. The rules allow one day more, for time zones. */
export const MAX_DAYS_AHEAD = 365;
