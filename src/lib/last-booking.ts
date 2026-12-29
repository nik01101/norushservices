/** The request just sent, for the confirmation page. Kept in this tab only, never in the address bar. */
export interface LastBooking {
  service: string;
  when: string;
  price: string;
  priceNote?: string;
  email: string;
}

const KEY = 'norush:last-booking';

export function rememberBooking(booking: LastBooking) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(booking));
  } catch {
    // private browsing can refuse storage: the page then shows no summary
  }
}

export function readLastBooking(): LastBooking | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}
