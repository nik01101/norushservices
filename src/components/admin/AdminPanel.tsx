'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { User } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { BarChart3, CalendarDays, ClipboardList, ExternalLink, LogOut, Mail, Sun } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { db } from '@/firebaseConfig';
import { useToast } from '@/hooks/use-toast';
import { useBlockedDays, useBooking, useDefaultSlots, useNow, useUnreadMessages, useUpcomingBookings, type Booking } from '@/lib/admin-bookings';
import { emailBookingRescheduled, emailBookingStatus } from '@/lib/booking-emails';
import { claimMissingSlots, dateIdOf, inShopTime, moveBooking, SlotTakenError, updateBooking, type BookingChange, type BookingClash } from '@/lib/booking-slots';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import logo from '../../img/icon.webp';
import { BookingDetail } from './BookingDetail';
import { BusinessScreen } from './BusinessScreen';
import { BookingsScreen } from './BookingsScreen';
import { CalendarScreen } from './CalendarScreen';
import { InboxScreen } from './InboxScreen';
import { NewBookingScreen } from './NewBookingScreen';
import { LoadError } from './parts';
import { RescheduleDialog } from './RescheduleDialog';
import { TodayScreen } from './TodayScreen';

const TABS = [
  { id: 'today', name: 'Today', icon: Sun },
  { id: 'bookings', name: 'Bookings', icon: ClipboardList },
  { id: 'calendar', name: 'Calendar', icon: CalendarDays },
  { id: 'inbox', name: 'Inbox', icon: Mail },
  { id: 'business', name: 'Business', icon: BarChart3 },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** The panel itself. Rendered only once the user is known to be an administrator. */
export function AdminPanel({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const { toast } = useToast();
  const now = useNow();
  const todayId = dateIdOf(inShopTime(now));

  // The tab and the open booking live in the address, so the phone's back button works
  const params = useSearchParams();
  const tab: Tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'today';
  const openId = params.get('booking');
  const isAdding = params.has('new');
  const openedHere = useRef(false);

  const { bookings, error: bookingsError } = useUpcomingBookings(todayId);
  const inbox = useUnreadMessages();
  const defaultSlots = useDefaultSlots();
  const blockedDays = useBlockedDays();
  const fetched = useBooking(openId);
  const openBooking = fetched === undefined ? bookings?.find((b) => b.id === openId) : fetched;

  const [clashes, setClashes] = useState<BookingClash[]>([]); // old bookings that share an hour with another one
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [rescheduling, setRescheduling] = useState<Booking | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Bookings saved before hours were protected get theirs the first time the panel opens
  useEffect(() => {
    claimMissingSlots(db)
      .then(setClashes)
      .catch((err) => console.error('Error protecting the hours of existing bookings:', err));
  }, []);

  useEffect(() => {
    if (!openId && !isAdding) openedHere.current = false;
  }, [openId, isAdding]);

  const goToTab = (next: Tab) => {
    if (next !== tab || isAdding) window.history.pushState(null, '', `?tab=${next}`);
    window.scrollTo(0, 0);
  };
  const openDetail = (id: string) => {
    openedHere.current = true;
    window.history.pushState(null, '', `?tab=${tab}&booking=${encodeURIComponent(id)}`);
  };
  /** From one booking to another: "back" closes both. */
  const openAnother = (id: string) => window.history.replaceState(null, '', `?tab=${tab}&booking=${encodeURIComponent(id)}`);
  const openNewBooking = () => {
    openedHere.current = true;
    window.history.pushState(null, '', `?tab=${tab}&new`);
    window.scrollTo(0, 0);
  };
  const closeDetail = () => {
    if (openedHere.current) window.history.back();
    else window.history.replaceState(null, '', `?tab=${tab}`);
  };

  /** Runs after the change is saved. The change stands even if the email fails. */
  const tellCustomer = async (
    send: (id: string, idToken: string) => Promise<boolean>,
    booking: Pick<Booking, 'id' | 'customerName' | 'customerEmail'>,
    title: string,
  ) => {
    if (!booking.customerEmail) {
      toast({ title, description: `${booking.customerName} has no email here. Call or text them.` });
      return;
    }
    let sent = false;
    try {
      sent = await send(booking.id, await user.getIdToken());
    } catch (err) {
      console.warn('[EMAIL WARNING] Failed to email the customer:', err);
    }
    toast(sent
      ? { title, description: `We emailed ${booking.customerName}.` }
      : { title, description: `The email to ${booking.customerName} could not be sent. Please call or text them.`, variant: 'destructive' });
  };

  /** Saves a status. Returns whether it worked. */
  const saveStatus = async (booking: Booking, status: 'Confirmed' | 'Cancelled' | 'Completed') => {
    setBusyId(booking.id);
    try {
      await updateBooking(db, booking.id, { status });
      setClashes((prev) => prev.filter((clash) => clash.id !== booking.id));
      return true;
    } catch (err) {
      console.error('Error updating status:', err);
      toast({
        title: 'Not saved',
        description: err instanceof SlotTakenError
          ? 'Another booking already has this time. Reschedule this one first.'
          : 'Check your connection and try again.',
        variant: 'destructive',
      });
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const changeStatus = async (booking: Booking, status: 'Confirmed' | 'Cancelled') => {
    if (!(await saveStatus(booking, status))) return;
    await tellCustomer(emailBookingStatus, booking, status === 'Confirmed' ? 'Booking confirmed' : 'Booking cancelled');
  };

  // these two never email the customer
  const complete = async (booking: Booking) => {
    if (await saveStatus(booking, 'Completed')) toast({ title: 'Job completed', description: booking.agreedPrice === null ? 'Open it to add what you charged.' : 'You can find it under Bookings, Past.' });
  };
  const reopen = async (booking: Booking) => {
    if (await saveStatus(booking, 'Confirmed')) toast({ title: 'Back to confirmed' });
  };

  /** Saves details only the business sees. Returns whether it worked. */
  const saveDetails = async (booking: Booking, change: BookingChange, title: string) => {
    try {
      await updateBooking(db, booking.id, change);
      toast({ title });
      return true;
    } catch (err) {
      console.error('Error saving booking details:', err);
      toast({ title: 'Not saved', description: 'Check your connection and try again.', variant: 'destructive' });
      return false;
    }
  };

  const reschedule = async (booking: Booking, dateId: string, time: string) => {
    setBusyId(booking.id);
    try {
      await moveBooking(db, booking.id, dateId, time);
      setClashes((prev) => prev.filter((clash) => clash.id !== booking.id));
      setRescheduling(null);
    } catch (err) {
      console.error('Error rescheduling:', err);
      toast({
        title: 'Not saved',
        description: err instanceof SlotTakenError
          ? 'That time was just booked. Please pick another one.'
          : 'Check your connection and try again.',
        variant: 'destructive',
      });
      return;
    } finally {
      setBusyId(null);
    }
    await tellCustomer(emailBookingRescheduled, booking, 'Booking moved');
  };

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'contact_messages', id), { status: 'read' });
    } catch (err) {
      console.error('Error updating a message:', err);
      toast({ title: 'Not saved', description: 'Check your connection and try again.', variant: 'destructive' });
    }
  };

  const unread = inbox.messages?.length ?? 0;
  const isDecline = cancelling?.status === 'Pending';

  return (
    <div className="min-h-screen bg-[hsl(var(--popover))] md:flex">
      <nav
        aria-label="Admin"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-background pb-[env(safe-area-inset-bottom)] md:sticky md:inset-x-auto md:top-0 md:h-screen md:w-56 md:shrink-0 md:flex-col md:gap-1 md:border-r md:border-t-0 md:p-3"
      >
        <div className="hidden items-center gap-2 p-3 pb-5 text-lg font-bold md:flex">
          <Image src={logo} alt="" width={36} height={36} /> No Rush
        </div>
        {TABS.map(({ id, name, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => goToTab(id)}
            className={cn(
              'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:min-h-12 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-sm',
              tab === id ? 'font-bold text-primary md:bg-muted' : 'text-muted-foreground',
            )}
          >
            <span className="relative">
              <Icon className="h-6 w-6 md:h-5 md:w-5" aria-hidden />
              {id === 'inbox' && unread > 0 && (
                <span className="absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-[#402D29]">
                  {unread}<span className="sr-only"> unread</span>
                </span>
              )}
            </span>
            {name}
          </button>
        ))}
      </nav>

      <div className="min-w-0 flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8">
        <div className="mx-auto max-w-5xl px-4 pt-3 md:px-8">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-xs text-muted-foreground">{user.email}</span>
            <span className="flex shrink-0">
              <Button asChild variant="ghost" className="h-11 px-3">
                <Link href="/" target="_blank"><ExternalLink aria-hidden /> Website</Link>
              </Button>
              <Button variant="ghost" className="h-11 px-3" onClick={onSignOut}><LogOut aria-hidden /> Sign out</Button>
            </span>
          </div>

          {bookingsError && tab !== 'inbox' && tab !== 'business' && <LoadError what="your bookings" />}
          {isAdding ? (
            <NewBookingScreen
              user={user} todayId={todayId} blockedDays={blockedDays} defaultSlots={defaultSlots} onClose={closeDetail}
              onSaved={(booking, sendEmail) => {
                // replaces the form, so "back" doesn't return to it
                window.history.replaceState(null, '', `?tab=${tab}&booking=${booking.id}`);
                if (sendEmail && booking.customerEmail) tellCustomer(emailBookingStatus, booking, 'Booking saved');
                else toast({ title: 'Booking saved' });
              }}
            />
          ) : (
          <>
          {tab === 'today' && (
            <TodayScreen
              now={now} todayId={todayId} bookings={bookings} clashes={clashes} busyId={busyId}
              onOpen={openDetail} onConfirm={(b) => changeStatus(b, 'Confirmed')} onCancel={setCancelling}
              onComplete={complete} onAdd={openNewBooking}
            />
          )}
          {tab === 'bookings' && <BookingsScreen now={now} todayId={todayId} upcoming={bookings} onOpen={openDetail} onAdd={openNewBooking} />}
          {tab === 'calendar' && (
            <CalendarScreen todayId={todayId} bookings={bookings} blockedDays={blockedDays} defaultSlots={defaultSlots} onOpen={openDetail} />
          )}
          {tab === 'inbox' && <InboxScreen unread={inbox} onMarkAsRead={markAsRead} />}
          {tab === 'business' && <BusinessScreen user={user} now={now} todayId={todayId} onOpen={openDetail} />}
          </>
          )}
        </div>
      </div>

      <BookingDetail
        open={!!openId} booking={openBooking} now={now} isBusy={busyId === openId} onClose={closeDetail}
        onConfirm={(b) => changeStatus(b, 'Confirmed')} onReschedule={setRescheduling} onCancel={setCancelling}
        onComplete={complete} onReopen={reopen} onOpen={openAnother}
        onSaveNote={(b, adminNotes) => saveDetails(b, { adminNotes }, 'Note saved')}
        onSavePayment={(b, payment) => saveDetails(b, payment, payment.isPaid ? 'Marked as paid' : 'Price saved')}
      />

      {rescheduling && (
        <RescheduleDialog
          booking={rescheduling} todayId={todayId} blockedDays={blockedDays} defaultSlots={defaultSlots}
          isSaving={busyId === rescheduling.id} onClose={() => setRescheduling(null)}
          onSave={(dateId, time) => reschedule(rescheduling, dateId, time)}
        />
      )}

      <AlertDialog open={!!cancelling} onOpenChange={(open) => !open && setCancelling(null)}>
        <AlertDialogContent className="w-[calc(100%-2rem)] rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-body">{isDecline ? 'Decline this request?' : 'Cancel this booking?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelling && `${cancelling.customerName}, ${format(cancelling.shopDate, "EEE, MMM d 'at' h:mm a")}. `}
              {cancelling?.customerEmail
                ? 'We will email the customer that it is cancelled, and the time opens up for others.'
                : 'The time opens up for others. This customer has no email here, so call or text them.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:space-x-0">
            <AlertDialogCancel className="mt-0 h-12">Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="h-12 bg-[#b91c1c] text-white hover:bg-[#991b1b]"
              onClick={() => cancelling && changeStatus(cancelling, 'Cancelled')}
            >
              {isDecline ? 'Decline' : 'Cancel booking'}{cancelling?.customerEmail && ' and email customer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
