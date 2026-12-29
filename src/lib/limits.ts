/**
 * Longest text each form field accepts. firestore.rules refuses anything longer, so both
 * must change together.
 */
export const LIMITS = {
  name: 100,
  email: 254,
  phone: 40,
  /** The rules accept 300: this leaves room for the apartment in front. */
  address: 270,
  unit: 20,
  additionalInfo: 2000,
  message: 5000,
  /** Only administrators write these, so the rules don't check them. */
  adminNotes: 2000,
  servicePrice: 40,
  serviceText: 300,
} as const;

/** How far ahead customers can book. The rules allow one day more, for time zones. */
export const MAX_DAYS_AHEAD = 365;
