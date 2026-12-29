
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { MoreHorizontal, Check, X, Loader2, LogOut, ExternalLink, ShieldCheck, Mail, Trash2, CheckCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { db, auth } from '@/firebaseConfig';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, Timestamp, setDoc, getDocs, getDoc, where, limit, startAfter, endBefore, limitToLast, type DocumentData } from 'firebase/firestore';
import { claimMissingSlots, dateIdOf, dayFromId, inShopTime, moveBooking, setBookingStatus, slotKey, SlotTakenError, type BookingClash } from '@/lib/booking-slots';
import { moveRows, type MoveDetails } from '@/lib/moving';
import { emailBookingStatus } from '@/lib/booking-emails';
import { asDate, asMove, asText } from '@/lib/saved-data';

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  status: 'read' | 'unread';
  createdAt: Date | null;
}
interface Booking {
  id: string;
  customerName: string;
  customerEmail: string;  
  customerPhone: string;
  serviceName: string;
  bookingDate: Date;
  additionalInfo?: string;
  customerAddress: string; 
  move?: MoveDetails;
  status: 'Confirmed' | 'Pending' | 'Cancelled';
}
interface TimeSlot {
  time: string;
  available: boolean;
}

const MESSAGES_PER_PAGE = 25;

const toBooking = (id: string, data: DocumentData): Booking => ({
  id,
  customerName: asText(data.customerName),
  customerEmail: asText(data.customerEmail),
  customerPhone: asText(data.customerPhone),
  serviceName: asText(data.serviceName),
  bookingDate: asDate(data.bookingDate) ?? new Date(0),
  additionalInfo: asText(data.additionalInfo),
  customerAddress: asText(data.customerAddress),
  move: asMove(data.move),
  status: asText(data.status) as Booking['status'],
});

const toMessage = (id: string, data: DocumentData): ContactMessage => ({
  id,
  name: asText(data.name),
  email: asText(data.email),
  phone: asText(data.phone),
  message: asText(data.message),
  status: data.status === 'unread' ? 'unread' : 'read',
  createdAt: asDate(data.createdAt),
});

export default function AdminDashboard() {
  const router = useRouter();
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [accessProblem, setAccessProblem] = useState<'not-admin' | 'error' | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace('/admin/login');
        return;
      }
      setCurrentUser(user);
      // firestore.rules only gives data to users listed in /admins
      try {
        const adminDoc = await getDoc(doc(db, 'admins', user.uid));
        setAccessProblem(adminDoc.exists() ? null : 'not-admin');
      } catch (err) {
        console.error("Admin check error:", err);
        setAccessProblem('error');
      }
      setIsAuthChecking(false);
    });
    return () => unsubscribeAuth();
  }, [router]);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      router.push('/admin/login');
      toast({ title: 'Signed out successfully' });
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [messagesShown, setMessagesShown] = useState(MESSAGES_PER_PAGE);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [timeSlotsForDay, setTimeSlotsForDay] = useState<TimeSlot[]>([]);
  const [defaultTimeSlots, setDefaultTimeSlots] = useState<TimeSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isDayBlocked, setIsDayBlocked] = useState(false);
  const [dateForEditing, setDateForEditing] = useState<Date | undefined>();
  const [fullyBlockedDates, setFullyBlockedDates] = useState<Date[]>([]);
  const [bookedKeysForDay, setBookedKeysForDay] = useState<Set<string>>(new Set()); // hours with a booking on the day being edited
  const [clashes, setClashes] = useState<BookingClash[]>([]); // old bookings that share an hour with another one


  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoadingBookings, setIsLoadingBookings] = useState(true);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(true);
  const allDocsRef = useRef<Map<string, Booking>>(new Map()); // tracks all loaded bookings across pagination switches
  const docsInViewRefs = useRef<import('firebase/firestore').DocumentReference[]>([]); // refs currently monitored by onSnapshot

  const [lastVisible, setLastVisible] = useState<any>(null); // Stores the last document of the current page
  const [firstVisible, setFirstVisible] = useState<any>(null); // Stores the first document of the current page
  const [paginationKey, setPaginationKey] = useState(0); // toggles to re-trigger subscription useEffect on pagination change
  const [page, setPage] = useState(1);
  const bookingsPerPage = 10;

  const [reschedulingBooking, setReschedulingBooking] = useState<Booking | null>(null);
  const [timeSlotsForReschedule, setTimeSlotsForReschedule] = useState<TimeSlot[]>([]);
  const [newDate, setNewDate] = useState<Date | undefined>(undefined);
  const [newTime, setNewTime] = useState<string | undefined>(undefined);

  const fetchBookings = (direction: 'next' | 'prev' | 'initial' = 'initial') => {
    setIsLoadingBookings(true);

    let q = query(
      collection(db, 'bookings'), 
      orderBy('bookingDate', 'asc')
    );

    if (direction === 'next' && lastVisible) {
      q = query(q, startAfter(lastVisible), limit(bookingsPerPage));
      setPage(prev => prev + 1);
    } else if (direction === 'prev' && firstVisible) {
      q = query(q, endBefore(firstVisible), limitToLast(bookingsPerPage));
      setPage(prev => prev - 1);
    } else { // Initial fetch or edge case
      q = query(q, limit(bookingsPerPage));
      setPage(1);
    }

    getDocs(q).then((querySnapshot) => {
      if (!querySnapshot.empty) {
        const firstDoc = querySnapshot.docs[0];
        const lastDoc = querySnapshot.docs[querySnapshot.docs.length - 1];
        setFirstVisible(firstDoc);
        setLastVisible(lastDoc);

        const docsInView = querySnapshot.docs.map(d => d.ref);
        docsInViewRefs.current = docsInView;

        const loaded: Booking[] = querySnapshot.docs.map(doc => toBooking(doc.id, doc.data()));
        
        // merge into allDocsRef so real-time listener has fresh data to work with
        const updatedMap = new Map(allDocsRef.current);
        loaded.forEach(b => updatedMap.set(b.id, b));
        allDocsRef.current = updatedMap;

        setBookings(loaded);
        setPaginationKey(prev => prev + 1); // re-trigger subscription for new docs
      } else if (direction !== 'initial') {
        if (direction === 'next') setPage(prev => prev - 1);
        if (direction === 'prev') {
          const pageBeforeLast = page - 2 >= 1 ? page - 2 : 1;
          setPage(pageBeforeLast);
        }
        toast({ title: "No more bookings to show.", variant: 'destructive' });
      }
      setIsLoadingBookings(false);
    });
  };

  // Initial fetch + real-time subscription setup — runs on mount and when doc refs change during pagination
  useEffect(() => {
    if (page === 1 && !firstVisible) {
      allDocsRef.current.clear();
      fetchBookings('initial');
    }
  }, [page, firstVisible]);

  // Real-time subscription: keep current-view bookings live-updated via onSnapshot
  const subscriptionRefs = useRef<Map<string, () => void>>(new Map());

  useEffect(() => {
    // Unsubscribe from all previously watched docs
    subscriptionRefs.current.forEach(unsub => unsub());
    subscriptionRefs.current.clear();

    // Attach listeners for each doc currently in view
    docsInViewRefs.current.forEach(ref => {
      const unsub = onSnapshot(ref, (docSnap) => {
        if (!docSnap.exists()) return;
        const booking: Booking = toBooking(docSnap.id, docSnap.data());

        const updatedMap = new Map(allDocsRef.current);
        const wasExisting = updatedMap.has(booking.id);
        if (!wasExisting) {
          // Only visible doc arrived real-time — extend view
          docsInViewRefs.current.push(ref);
        }
        updatedMap.set(booking.id, booking);
        allDocsRef.current = updatedMap;

        setBookings(prev => prev.map(b => b.id === booking.id ? booking : b));
      });
      subscriptionRefs.current.set(ref.id, unsub);
    });

    return () => {
      // cleanup handled at top of effect
    };
  }, [docsInViewRefs, paginationKey]);


  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'availability', 'settings'), (docSnap) => {
      if (docSnap.exists()) {
        setDefaultTimeSlots(docSnap.data().timeSlots || []);
      }
      setIsLoadingAvailability(false); 
    });
    return () => unsub();
  }, []);

  const handleDateClick = async (date: Date) => {
    setSelectedDate(date);
    setDateForEditing(date); 
    setIsModalOpen(true);
    setIsLoadingSlots(true);
  
    const dateId = format(date, 'yyyy-MM-dd');
    const dayDocRef = doc(db, 'daily_availability', dateId);
    const [docSnap, bookedSnap] = await Promise.all([
      getDoc(dayDocRef),
      getDocs(query(collection(db, 'booked_slots'), where('date', '==', dateId))),
    ]);
    setBookedKeysForDay(new Set(bookedSnap.docs.map(d => d.id.split('_')[1])));
  
    if (docSnap.exists()) {
      const data = docSnap.data();
      setTimeSlotsForDay(data.timeSlots || defaultTimeSlots);
      setIsDayBlocked(data.isBlocked || false); 
    } else {
      setTimeSlotsForDay(defaultTimeSlots);
      setIsDayBlocked(false);
    }
    setIsLoadingSlots(false);
  };

  // Bookings saved before hours were protected get theirs the first time the panel opens
  useEffect(() => {
    if (isAuthChecking || accessProblem) return;
    claimMissingSlots(db)
      .then(setClashes)
      .catch((err) => console.error('Error protecting the hours of existing bookings:', err));
  }, [isAuthChecking, accessProblem]);

  const handleToggleTimeSlotInModal = (time: string) => {
    const updatedSlots = timeSlotsForDay.map(slot =>
      slot.time === time ? { ...slot, available: !slot.available } : slot
    );
    setTimeSlotsForDay(updatedSlots);
  };

  const handleSaveChanges = async () => {
    if (!selectedDate) return;
  
    const dateId = format(selectedDate, 'yyyy-MM-dd');
    const dayDocRef = doc(db, 'daily_availability', dateId);
  
    try {
      await setDoc(dayDocRef, {
        timeSlots: timeSlotsForDay,
        isBlocked: isDayBlocked, 
        date: Timestamp.fromDate(selectedDate)
      }, { merge: true });
  
      toast({ title: 'Success!', description: `Availability for ${dateId} has been saved.` });
      setIsModalOpen(false);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to save changes.', variant: 'destructive' });
    }
  };

  useEffect(() => {
    const dailyAvailabilityRef = collection(db, 'daily_availability');
    const q = query(dailyAvailabilityRef, where('isBlocked', '==', true));
  
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const blockedDates = querySnapshot.docs.map(doc => 
        dayFromId(doc.id)
      );
      setFullyBlockedDates(blockedDates);
    });
  
    return () => unsubscribe(); 
  }, []);

  useEffect(() => {
    if (!newDate) return;
  
    let ignore = false;
    const fetchAvailabilityForReschedule = async () => {
      const dateId = format(newDate, 'yyyy-MM-dd');
      const [docSnap, bookedSnap] = await Promise.all([
        getDoc(doc(db, 'daily_availability', dateId)),
        getDocs(query(collection(db, 'booked_slots'), where('date', '==', dateId))),
      ]);
      if (ignore) return;

      const day = docSnap.data();
      const slots: TimeSlot[] = day?.isBlocked ? [] : day?.timeSlots || defaultTimeSlots;
      const taken = new Set(
        bookedSnap.docs.filter(d => d.data().bookingId !== reschedulingBooking?.id).map(d => d.id.split('_')[1])
      );
      setTimeSlotsForReschedule(slots.map(slot => ({ ...slot, available: slot.available && !taken.has(slotKey(slot.time)) })));
    };
  
    fetchAvailabilityForReschedule();
    return () => { ignore = true; };
  }, [newDate, defaultTimeSlots, reschedulingBooking]);

  useEffect(() => {
    // one more than shown, to know if there are older ones
    const messagesQuery = query(collection(db, 'contact_messages'), orderBy('createdAt', 'desc'), limit(messagesShown + 1));
    
    const unsubscribe = onSnapshot(messagesQuery, (querySnapshot) => {
        setMessages(querySnapshot.docs.slice(0, messagesShown).map(doc => toMessage(doc.id, doc.data())));
        setHasMoreMessages(querySnapshot.docs.length > messagesShown);
        setIsLoadingMessages(false);
    });

    return () => unsubscribe(); 
}, [messagesShown]);

const handleMarkAsRead = async (messageId: string) => {
    const messageDocRef = doc(db, 'contact_messages', messageId);
    try {
        await updateDoc(messageDocRef, { status: 'read' });
        toast({ title: 'Success!', description: 'Message marked as read.' });
    } catch (error) {
        toast({ title: 'Error', description: 'Failed to update message.', variant: 'destructive' });
    }
};


const handleUpdateStatus = async (booking: Booking, status: 'Confirmed' | 'Pending' | 'Cancelled') => {
  try {
    await setBookingStatus(db, booking.id, status);
    toast({ title: 'Success!', description: `Booking status updated to ${status}.` });

    // Send customer email when booking is confirmed or cancelled
    if (status !== 'Pending') {
      currentUser
        ?.getIdToken()
        .then((idToken) => emailBookingStatus(booking.id, idToken))
        .catch((err) => console.warn('[EMAIL WARNING] Failed to send status email:', err));
    }

  } catch (error) {
    console.error("Error updating status or sending email:", error);
    toast({
      title: 'Error',
      description: error instanceof SlotTakenError
        ? 'Another booking already has this time. Reschedule this one first.'
        : 'Failed to update booking status.',
      variant: 'destructive',
    });
  }
};

  const openRescheduleDialog = (booking: Booking) => {
    setReschedulingBooking(booking);
    const current = inShopTime(booking.bookingDate);
    setNewDate(current);
    setNewTime(format(current, 'h:mm a'));
  };

  const closeRescheduleDialog = () => {
    setReschedulingBooking(null);
    setNewDate(undefined);
    setNewTime(undefined);
  }

  const handleReschedule = async () => {
    if (!reschedulingBooking || !newDate || !newTime) return;

    try {
      await moveBooking(db, reschedulingBooking.id, dateIdOf(newDate), newTime);
      setClashes(prev => prev.filter(clash => clash.id !== reschedulingBooking.id));
      toast({ title: 'Booking Rescheduled!', description: `Booking for ${reschedulingBooking.customerName} has been moved.` });
      closeRescheduleDialog();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof SlotTakenError
          ? 'That time is already booked. Please pick another one.'
          : 'Failed to reschedule booking.',
        variant: 'destructive',
      });
    }
  };

  const canReschedule = !!newTime && timeSlotsForReschedule.some(
    slot => slot.available && slotKey(slot.time) === slotKey(newTime)
  );

  const isDateInPast = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0); 
    return date < today;
  };

  const calendarModifiers = {
    blocked: fullyBlockedDates,
  };

  const calendarModifiersClassNames = {
    blocked: 'bg-muted text-muted-foreground !line-through opacity-50',
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-muted-foreground text-sm font-medium">Verifying administrator session...</p>
      </div>
    );
  }

  if (accessProblem) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold">
          {accessProblem === 'not-admin' ? 'This account is not an administrator' : "We couldn't check your access"}
        </h1>
        <p className="text-muted-foreground text-sm">
          {accessProblem === 'not-admin'
            ? 'An administrator can add this user ID to the "admins" collection in Firebase:'
            : 'Check your connection and reload the page.'}
        </p>
        {accessProblem === 'not-admin' && <code className="break-all rounded bg-muted px-3 py-2 text-sm">{currentUser?.uid}</code>}
        <Button variant="outline" onClick={handleSignOut}>Sign out</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/40">
      <div className="flex h-screen">

        <main className="flex-1 p-8 overflow-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-4 border-b">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Authenticated as: <span className="font-medium text-foreground">{currentUser?.email || 'Admin'}</span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" asChild>
                <Link href="/" target="_blank">
                  <ExternalLink className="h-4 w-4 mr-1.5" />
                  View Live Site
                </Link>
              </Button>
              <Button variant="destructive" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-1.5" />
                Sign Out
              </Button>
            </div>
          </div>
          <div id="messages" className="bg-background p-6 rounded-lg shadow-sm mb-8">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                  <Mail /> Inbox
              </h2>
              {isLoadingMessages ? (
                  <div className="flex justify-center items-center h-24"><Loader2 className="h-8 w-8 animate-spin" /></div>
              ) : (
                  <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                      {messages.map(msg => (
                          <Card key={msg.id} className={msg.status === 'unread' ? 'border-primary' : ''}>
                              <CardHeader className="flex flex-row items-start justify-between pb-2">
                                  <div>
                                      <CardTitle className="text-base font-medium">
                                          From: {msg.name}
                                      </CardTitle>
                                      <div className="text-sm text-muted-foreground">{msg.email}</div>
                                      {msg.phone && (
                                          <div className="text-sm text-muted-foreground">{msg.phone}</div>
                                      )}
                                  </div>
                                  <div className="flex flex-col items-end gap-2">
                                      {msg.status === 'unread' ? (
                                          <Badge>Unread</Badge>
                                      ) : (
                                          <Badge variant="secondary">Read</Badge>
                                      )}
                                      <span className="text-xs text-muted-foreground">
                                          {msg.createdAt ? format(msg.createdAt, 'MMM d, p') : 'No date'}
                                      </span>
                                  </div>
                              </CardHeader>
                              <CardContent>
                                  <p className="text-sm text-foreground whitespace-pre-wrap">{msg.message}</p>
                                  {msg.status === 'unread' && (
                                      <Button 
                                          variant="outline" 
                                          size="sm" 
                                          className="mt-4"
                                          onClick={() => handleMarkAsRead(msg.id)}
                                      >
                                          <CheckCircle className="mr-2 h-4 w-4" /> Mark as Read
                                      </Button>
                                  )}
                              </CardContent>
                          </Card>
                      ))}
                      {hasMoreMessages && (
                          <Button variant="outline" className="w-full" onClick={() => setMessagesShown(shown => shown + MESSAGES_PER_PAGE)}>
                              Show older messages
                          </Button>
                      )}
                  </div>
              )}
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <div id="bookings" className="bg-background p-6 rounded-lg shadow-sm">
              <h2 className="text-2xl font-bold mb-4">Upcoming Bookings</h2>
              {clashes.length > 0 && (
                <div role="alert" className="mb-4 rounded-md border border-destructive p-4 text-sm">
                  <p className="font-medium">These bookings share a time with another one. Reschedule or cancel them:</p>
                  <ul className="mt-2 list-disc pl-5">
                    {clashes.map(clash => (
                      <li key={clash.id}>
                        {clash.customerName}, {format(inShopTime(clash.bookingDate), "MMM d, yyyy 'at' p")}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {isLoadingBookings ? (
                <div className="flex justify-center items-center h-48">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hidden md:table-row">
                        <TableHead>Customer & Contact</TableHead>
                        <TableHead>Service & Address</TableHead>
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead><span className="sr-only">Actions</span></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bookings.map((booking) => (
                        <TableRow 
                          key={booking.id} 
                          className="block md:table-row border-b md:border-b-0 mb-4 md:mb-0"
                        >

                          <TableCell className="block md:table-cell">
                            <span className="font-bold md:hidden">Customer: </span>
                            <div className="font-medium inline md:block">{booking.customerName}</div>
                            <div className="text-sm text-muted-foreground pl-4 md:pl-0">
                              <div>{booking.customerEmail}</div>
                              <div>{booking.customerPhone}</div>
                            </div>
                          </TableCell>

                          <TableCell className="block md:table-cell">
                            <span className="font-bold md:hidden">Service: </span>
                            <div className="font-medium inline md:block">{booking.serviceName}</div>
                            <div className="text-sm text-muted-foreground pl-4 md:pl-0">
                              {booking.move ? (
                                moveRows(booking.move).map(([label, value]) => (
                                  <div key={label} className="whitespace-pre-line">
                                    <span className="font-medium text-foreground">{label}:</span> {value}
                                  </div>
                                ))
                              ) : (
                                <div>{booking.customerAddress}</div>
                              )}
                              {booking.additionalInfo && (
                                <p className="text-xs italic mt-1">"{booking.additionalInfo}"</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="block md:table-cell">
                            <span className="font-bold md:hidden">When: </span>
                            <span className="text-sm">
                              {format(inShopTime(booking.bookingDate), 'MMM d, yyyy')} at {format(inShopTime(booking.bookingDate), 'p')}
                            </span>
                          </TableCell>
                          <TableCell className="block md:table-cell">
                            <span className="font-bold md:hidden mr-2">Status: </span>
                            <Badge variant={booking.status === 'Confirmed' ? 'default' : booking.status === 'Cancelled' ? 'destructive' : 'secondary'}>
                              {booking.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="block md:table-cell text-right pr-2 md:pr-4">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <span className="sr-only">Open menu</span>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleUpdateStatus(booking, 'Confirmed')}>
                                  <Check className="mr-2 h-4 w-4"/>Confirm
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleUpdateStatus(booking, 'Cancelled')}>
                                  <X className="mr-2 h-4 w-4"/>Cancel
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => openRescheduleDialog(booking)}>
                                  Reschedule
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>

                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
              <div className="flex items-center justify-end space-x-2 py-4">
                <span className="text-sm text-muted-foreground">Page {page}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchBookings('prev')}
                  disabled={page <= 1} 
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchBookings('next')}
                  disabled={bookings.length < bookingsPerPage}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
            

            <div id="availability" className="bg-background p-6 rounded-lg shadow-sm">
              <h2 className="text-2xl font-bold mb-4">Manage Daily Availability</h2>
                {isLoadingAvailability ? (
                <div className="flex justify-center items-center h-48">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <div>
                  <p className="text-muted-foreground mb-4">
                    Click a date on the calendar below to manage its specific time slots.
                  </p>
                  <div className="flex justify-center">
                    <Calendar
                      mode="single"
                      selected={dateForEditing} 
                      onSelect={(date) => date && handleDateClick(date)}
                      modifiers={calendarModifiers}
                      modifiersClassNames={calendarModifiersClassNames}
                      disabled={isDateInPast}
                      initialFocus
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Manage Availability for {selectedDate ? format(selectedDate, 'MMMM d, yyyy') : ''}
            </DialogTitle>
            <DialogDescription>
              Block the whole day, or turn single time slots on or off.
            </DialogDescription>
          </DialogHeader>
          
          {isLoadingSlots ? (
            <div className="flex justify-center items-center h-48"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : (
            <div className="space-y-2 py-4 max-h-[60vh] overflow-y-auto pr-6">
              <div className="flex items-center justify-between rounded-md border p-3">
                <Label htmlFor="block-day">Block the entire day</Label>
                <Switch id="block-day" checked={isDayBlocked} onCheckedChange={setIsDayBlocked} />
              </div>
              {bookedKeysForDay.size > 0 && (
                <p className="text-sm text-muted-foreground">
                  Blocking a day or a time does not cancel the bookings it already has.
                </p>
              )}
              <h4 className="pt-2 font-medium text-muted-foreground">Individual Time Slots</h4>
              {timeSlotsForDay.map(slot => (
                <div key={slot.time} className="flex items-center justify-between p-2 bg-muted rounded-md">
                  <Label htmlFor={`time-modal-${slot.time}`}>
                    {slot.time}
                    {bookedKeysForDay.has(slotKey(slot.time)) && <Badge className="ml-2">Booked</Badge>}
                  </Label>
                  <Switch
                    id={`time-modal-${slot.time}`}
                    checked={slot.available && !isDayBlocked}
                    disabled={isDayBlocked}
                    onCheckedChange={() => handleToggleTimeSlotInModal(slot.time)}
                  />
                </div>
              ))}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveChanges}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!reschedulingBooking} onOpenChange={closeRescheduleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule Booking</DialogTitle>
            <DialogDescription>
              Select a new date and time. Available times for the selected date are shown below.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-4 py-4 max-h-[75vh] overflow-y-auto pr-6">
          
              <Calendar
                  mode="single"
                  selected={newDate}
                  onSelect={setNewDate}
                  disabled={(date) => date < new Date(new Date().setHours(0,0,0,0))}
              />

              <div className="w-full max-w-sm pt-4">
                <h4 className="font-semibold text-center mb-2">Select a New Time</h4>
                {!timeSlotsForReschedule.some(slot => slot.available) && (
                    <p className="text-center text-sm text-muted-foreground">No times are open on this day.</p>
                )}
                <div className="grid grid-cols-3 gap-2">
                    {timeSlotsForReschedule.map((slot) => (
                        <Button
                            key={slot.time}
                            variant={newTime && slotKey(newTime) === slotKey(slot.time) ? 'default' : 'secondary'}
                            onClick={() => setNewTime(slot.time)}
                            disabled={!slot.available}
                        >
                            {slot.time}
                        </Button>
                    ))}
                </div>
              </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeRescheduleDialog}>Cancel</Button>
            <Button onClick={handleReschedule} disabled={!canReschedule}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
