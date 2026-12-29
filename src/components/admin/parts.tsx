import type { ReactNode } from 'react';
import { format } from 'date-fns';
import { Loader2, Mail, MessageSquare, Navigation, Phone, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { callHref, firstStop, hasNumber, mailHref, mapHref, textHref, type Booking, type BookingStatus } from '@/lib/admin-bookings';
import { money } from '@/lib/money';
import { cn } from '@/lib/utils';

export const STATUS_COLOURS: Record<BookingStatus, string> = {
  Confirmed: 'bg-primary text-white',
  Pending: 'bg-accent text-[#402D29]',
  Completed: 'bg-secondary text-secondary-foreground',
  Cancelled: 'bg-muted text-foreground line-through',
};

export function StatusPill({ status }: { status: BookingStatus }) {
  return <span className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', STATUS_COLOURS[status])}>{status}</span>;
}

export function ScreenTitle({ title, action, children }: { title: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl md:text-2xl">{title}</h1>
        {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
      </div>
      {action}
    </header>
  );
}

export const AddButton = ({ onClick }: { onClick: () => void }) => (
  <Button className="h-12 shrink-0 rounded-full px-4" onClick={onClick}><Plus aria-hidden /> New booking</Button>
);

export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-2 mt-6 font-body text-sm font-bold">{children}</h2>
);

export const FilterChip = ({ isOn, onClick, children }: { isOn: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onClick}
    className={cn(
      'min-h-11 shrink-0 rounded-full border px-3.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      isOn ? 'bg-secondary text-secondary-foreground' : 'bg-background',
    )}
  >
    {children}
  </button>
);

export const Loading = () => (
  <div className="flex h-32 items-center justify-center" role="status">
    <Loader2 className="h-8 w-8 animate-spin" aria-hidden />
    <span className="sr-only">Loading</span>
  </div>
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</div>
);

export const LoadError = ({ what }: { what: string }) => (
  <div role="alert" className="mb-3 rounded-xl border border-destructive p-4 text-sm">
    We couldn&apos;t load {what}. Check your connection and reload the page.
  </div>
);

/** One booking in a list. The whole row opens it. */
export function BookingRow({ booking, onOpen, showDate = false }: { booking: Booking; onOpen: (id: string) => void; showDate?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(booking.id)}
      className="flex min-h-16 w-full items-center gap-3 rounded-xl border bg-background px-4 py-3 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="w-[4.5rem] shrink-0 text-sm font-bold">
        {showDate && <span className="block">{format(booking.shopDate, 'MMM d')}</span>}
        <span className={showDate ? 'font-normal' : ''}>{format(booking.shopDate, 'h:mm a')}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{booking.customerName}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {booking.agreedPrice !== null && `${money(booking.agreedPrice)}${booking.isPaid ? ' paid' : ''}, `}{booking.serviceName}
        </span>
      </span>
      <StatusPill status={booking.status} />
    </button>
  );
}

function ActionLink({ href, icon: Icon, label, name, newTab }: { href: string; icon: typeof Phone; label: string; name: string; newTab?: boolean }) {
  return (
    <Button asChild variant="outline" className="h-12 min-w-0 flex-1 px-2">
      <a href={href} aria-label={`${label} ${name}`} {...(newTab && { target: '_blank', rel: 'noopener noreferrer' })}>
        <Icon aria-hidden />
        {label}
      </a>
    </Button>
  );
}

/** One-tap ways to reach a customer. A way without its phone, email or address is left out. */
export function ContactActions({ name, phone, email, address }: { name: string; phone: string; email?: string; address?: string }) {
  return (
    <div className="flex gap-2">
      {hasNumber(phone) && <ActionLink href={callHref(phone)} icon={Phone} label="Call" name={name} />}
      {hasNumber(phone) && <ActionLink href={textHref(phone)} icon={MessageSquare} label="Text" name={name} />}
      {email && <ActionLink href={mailHref(email)} icon={Mail} label="Email" name={name} />}
      {address && <ActionLink href={mapHref(address)} icon={Navigation} label="Map" name={name} newTab />}
    </div>
  );
}

export const BookingActions = ({ booking, withEmail }: { booking: Booking; withEmail?: boolean }) => (
  <ContactActions
    name={booking.customerName}
    phone={booking.customerPhone}
    email={withEmail ? booking.customerEmail : undefined}
    address={firstStop(booking)}
  />
);
