
'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import type { Service, TimeSlot } from '@/lib/types';
import { db } from '@/firebaseConfig'; 
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { createBooking, dateIdOf, slotDate, slotKey, SlotTakenError } from '@/lib/booking-slots';
import { ArrowLeft, Info, Loader2 } from 'lucide-react';
import { Steps } from '@/components/tuls/Steps';
import { Slots, displayTime } from '@/components/tuls/Slots';
import { SubmitButton, type SubmitStatus } from '@/components/tuls/SubmitButton';
import { phoneFromInput } from '@/lib/phone';
import { cn } from '@/lib/utils';
import { MoveFields, type MoveUnits } from '@/components/MoveFields';
import { EMPTY_MOVE, MOVING_SERVICE_ID, moveRows, type MoveDetails } from '@/lib/moving';
import { AddressAutocompleteInput, UnitInput, withUnit } from '@/components/ui/AddressAutocompleteInput';
import { format } from 'date-fns';
import { emailNewBooking } from '@/lib/booking-emails';
import { LIMITS, MAX_DAYS_AHEAD } from '@/lib/limits';
import { CALL_HREF, PHONE, TEXT_HREF } from '@/lib/contact';
import { PRICE_NOTES } from '@/lib/pricing';
import { rememberBooking } from '@/lib/last-booking';

const TAKEN = 'Sorry, that time is no longer available. Please pick another one.';
const STEPS = ['Date & time', 'Your details', 'Review'];

interface BookingFormProps {
  service: Service & { id: string }; 
  defaultTimeSlots: TimeSlot[]; 
  /** Days without service, as yyyy-MM-dd */
  disabledDates: string[];
  googleMapsApiKey: string | null;
}

export function BookingForm({ service, defaultTimeSlots, disabledDates, googleMapsApiKey}: BookingFormProps) {
const router = useRouter();
const { toast } = useToast();

const [date, setDate] = useState<Date | undefined>(); 
const [selectedTime, setSelectedTime] = useState<string | undefined>();
const [daySlots, setDaySlots] = useState<TimeSlot[] | null>(null); // null while loading
const [bookedKeys, setBookedKeys] = useState<Set<string> | null>(null); // hours taken by other bookings
const [blockedDates, setBlockedDates] = useState<string[]>([]);
const [additionalInfo, setAdditionalInfo] = useState('');
const [name, setName] = useState('');
const [email, setEmail] = useState('');
const [phone, setPhone] = useState('');
const [address, setAddress] = useState('');
const isMoving = service.serviceId === MOVING_SERVICE_ID;
const [move, setMove] = useState<MoveDetails>(EMPTY_MOVE);
const [unit, setUnit] = useState('');
const [moveUnits, setMoveUnits] = useState<MoveUnits>({ origin: '', destination: '' });
const [status, setStatus] = useState<SubmitStatus>('idle');
const [step, setStep] = useState(0);
const [forward, setForward] = useState(true);
const [problem, setProblem] = useState('');
const topRef = useRef<HTMLDivElement>(null);
const detailsRef = useRef<HTMLDivElement>(null);
const price = service.price ? service.price.replace(/^\$\$/, '$') : 'Fixed Rate';
const priceNote = PRICE_NOTES[service.serviceId];

// what gets saved, shown and emailed: the addresses with their apartment
const fullAddress = withUnit(address, isMoving ? moveUnits.origin : unit);
const fullMove: MoveDetails = {
  ...move,
  origin: withUnit(move.origin, moveUnits.origin),
  destination: withUnit(move.destination, moveUnits.destination),
};

const goToStep = (next: number) => {
  setProblem('');
  setForward(next > step);
  setStep(next);
};

const handleContinue = () => {
  if (step === 0) {
    if (!selectedTime) return setProblem('Pick a time to continue.');
    return goToStep(1);
  }
  // let the browser point at the first field that needs attention
  const fields = detailsRef.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select') ?? [];
  for (const field of fields) {
    if (!field.disabled && !field.reportValidity()) return;
  }
  if (isMoving && !(address && move.destination)) {
    return setProblem(`Choose your ${address ? 'drop-off' : 'pickup'} address from the suggestions, or use it as typed.`);
  }
  if (!address) return setProblem('Choose your address from the suggestions, or use it as typed.');
  goToStep(2);
};

// bring each new step into view and tell screen readers where they are
const firstRender = useRef(true);
useEffect(() => {
  if (firstRender.current) {
    firstRender.current = false;
    return;
  }
  topRef.current?.querySelector<HTMLElement>(`[data-step="${step}"] h2`)?.focus({ preventScroll: true });
  if (topRef.current && topRef.current.getBoundingClientRect().top < 0) {
    topRef.current.scrollIntoView({ block: 'start' });
  }
}, [step]);

useEffect(() => {
  if (status !== 'error') return;
  const id = setTimeout(() => setStatus('idle'), 2500);
  return () => clearTimeout(id);
}, [status]);

const handleAddressSelect = (selectedAddress: string) => {
  setAddress(selectedAddress);
  setProblem('');
};

// the pickup address is also the booking's main address
const handleMoveChange = (change: Partial<MoveDetails>) => {
  setMove((current) => ({ ...current, ...change }));
  if (change.origin !== undefined) setAddress(change.origin);
  setProblem('');
};

const handleDateSelect = (selectedDate: Date | undefined) => {
  if (selectedDate) {
    setDate(selectedDate);
  }
};

const modifiersClassNames = {
  unavailable: 'bg-muted text-muted-foreground !line-through opacity-50 cursor-not-allowed',
};

useEffect(() => {
  setDate(new Date());
}, []);

// Days blocked in the admin panel, kept up to date while the page is open
useEffect(() => {
  const blocked = query(collection(db, 'daily_availability'), where('isBlocked', '==', true));
  return onSnapshot(
    blocked,
    (snap) => setBlockedDates(snap.docs.map((d) => d.id)),
    (error) => console.error('Error loading blocked days:', error),
  );
}, []);

// The chosen day's hours and the ones already booked, also live
useEffect(() => {
  if (!date) return;
  const dateId = dateIdOf(date);
  setSelectedTime(undefined);
  setDaySlots(null);
  setBookedKeys(null);

  const fail = (error: unknown) => {
    console.error('Error loading times:', error);
    setDaySlots([]);
    setBookedKeys(new Set());
    setProblem("We couldn't load the times for this day. Please refresh the page.");
  };
  const stopDay = onSnapshot(
    doc(db, 'daily_availability', dateId),
    (snap) => {
      const day = snap.data();
      setDaySlots(day?.isBlocked ? [] : day?.timeSlots ?? defaultTimeSlots);
    },
    fail,
  );
  const stopBooked = onSnapshot(
    query(collection(db, 'booked_slots'), where('date', '==', dateId)),
    (snap) => setBookedKeys(new Set(snap.docs.map((d) => d.id.split('_')[1]))),
    fail,
  );
  return () => {
    stopDay();
    stopBooked();
  };
}, [date, defaultTimeSlots]);

const isLoadingTimeSlots = !daySlots || !bookedKeys;
const timeSlotsForSelectedDay = useMemo(() => {
  if (!date || !daySlots || !bookedKeys || disabledDates.includes(dateIdOf(date))) return [];
  const dateId = dateIdOf(date);
  return daySlots.map((slot) => ({
    ...slot,
    available: slot.available && !bookedKeys.has(slotKey(slot.time)) && slotDate(dateId, slot.time) > new Date(),
  }));
}, [date, daySlots, bookedKeys, disabledDates]);

// Someone else took the chosen hour while this customer was filling in the form
useEffect(() => {
  if (status !== 'idle' || !selectedTime || isLoadingTimeSlots) return;
  if (timeSlotsForSelectedDay.some((slot) => slot.time === selectedTime && slot.available)) return;
  setSelectedTime(undefined);
  setForward(false);
  setStep(0);
  setProblem(TAKEN);
}, [status, selectedTime, isLoadingTimeSlots, timeSlotsForSelectedDay]);

const isDateUnavailable = (date: Date) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0); 

  const dateId = dateIdOf(date);
  const lastDay = new Date(today);
  lastDay.setDate(lastDay.getDate() + MAX_DAYS_AHEAD);
  return date < today || date > lastDay || disabledDates.includes(dateId) || blockedDates.includes(dateId);
}

const modifiers = {
  unavailable: isDateUnavailable,
};

const handleBooking = async (e: React.FormEvent) => {
  e.preventDefault();
  if (status === 'busy' || status === 'done') return;
  if (step < STEPS.length - 1) return handleContinue();
  if (!date || !selectedTime || !name || !email || !address || !phone) {
    toast({
      title: 'Missing Information',
      description: 'Please fill out all fields to complete your booking.',
      variant: 'destructive',
    });
    return;
  }

  setStatus('busy');

  try {
    const normalizedPrice = price;
    const newBookingData = {
      serviceId: service.id,
      serviceName: service.name,
      servicePrice: normalizedPrice,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      customerAddress: fullAddress,
      ...(isMoving && { move: fullMove }),
      additionalInfo: additionalInfo,
    };

    // saves the booking and takes its hour in one step, so nobody else can have it
    const bookingId = await createBooking(db, newBookingData, dateIdOf(date), selectedTime);

    // Trigger email notifications (non-blocking to ensure fast user response)
    emailNewBooking(bookingId).catch((emailErr) => {
      console.warn('[EMAIL WARNING] Failed to send automated emails:', emailErr);
    });

    setStatus('done');
    rememberBooking({
      service: service.name,
      when: `${format(date, 'EEEE, MMMM d, yyyy')} at ${displayTime(selectedTime)}`,
      price,
      priceNote,
      email,
    });
    router.push('/booking-confirmation');

  } catch (error) {
    if (error instanceof SlotTakenError) {
      setSelectedTime(undefined);
      setForward(false);
      setStep(0);
      setProblem(TAKEN);
      setStatus('idle');
      return;
    }
    console.error("Error creating booking:", error);
    toast({
      title: 'Booking Failed',
      description: 'Something went wrong. Please try again.',
      variant: 'destructive',
    });
    setStatus('error');
  }
};

if (!date) {
  return (
    <div className="mx-auto max-w-md animate-pulse space-y-8">
      <div className="h-16 rounded-lg bg-muted" />
      <div className="h-[330px] rounded-lg bg-muted" />
    </div>
  );
}

const panel = (index: number) => ({
  'data-step': index,
  hidden: step !== index,
  className: cn('step-in', forward ? '[--from:24px]' : '[--from:-24px]'),
});
const heading = 'font-bold text-xl mb-4 font-headline focus:outline-none';

return (
  <div ref={topRef} className="scroll-mt-28 space-y-8">
    <Steps steps={STEPS} current={status === 'done' ? STEPS.length : step} onStepClick={status === 'idle' ? goToStep : undefined} />

    <form onSubmit={handleBooking} noValidate className="-mx-2 space-y-6 overflow-x-clip px-2">
      <div {...panel(0)}>
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 tabIndex={-1} className={heading}>Select a Date</h2>
            <Card>
              <CardContent className="p-2 flex justify-center">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={handleDateSelect}
                  disabled={isDateUnavailable}
                  modifiers={modifiers}
                  modifiersClassNames={modifiersClassNames}
                />
              </CardContent>
            </Card>
          </div>
          <div>
            <h2 className={heading}>Select a Time</h2>
            <p className="mb-4 text-sm">{format(date, 'EEEE, MMMM d')}</p>
            {isLoadingTimeSlots ? (
              <div className="flex justify-center items-center h-24">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <Slots
                key={date.toDateString()}
                slots={timeSlotsForSelectedDay}
                value={selectedTime}
                onChange={(time) => {
                  setSelectedTime(time);
                  setProblem('');
                }}
              />
            )}
          </div>
        </div>
      </div>

      <div {...panel(1)}>
        <div ref={detailsRef} className="mx-auto max-w-xl space-y-6">
          <h2 tabIndex={-1} className={heading}>Enter Your Details</h2>
          <div className="space-y-2">
            <Label htmlFor="name">Full Name</Label>
            <Input id="name" maxLength={LIMITS.name} autoComplete="name" placeholder="John Doe" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" maxLength={LIMITS.email} type="email" autoComplete="email" placeholder="john.doe@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" maxLength={LIMITS.phone} type="tel" autoComplete="tel" placeholder="(123) 456-7890" value={phone} onChange={(e) => setPhone(phoneFromInput(e.target))} required />
            </div>
          </div>
          {isMoving ? (
            <MoveFields move={move} onChange={handleMoveChange} apiKey={googleMapsApiKey} units={moveUnits} onUnitsChange={(change) => setMoveUnits((current) => ({ ...current, ...change }))} />
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <AddressAutocompleteInput onAddressSelect={handleAddressSelect} apiKey={googleMapsApiKey}/>
              </div>
              <UnitInput id="address-unit" value={unit} onChange={setUnit} />
            </>
          )}
          <div className="space-y-2">
            <Label htmlFor="additional-info">Additional Information (optional)</Label>
            <Textarea
              id="additional-info"
              maxLength={LIMITS.additionalInfo}
              placeholder={isMoving
                ? 'e.g., large or fragile items, parking instructions, building rules, etc.'
                : 'e.g., specific IKEA model numbers, parking instructions, 2nd floor walk-up, etc.'}
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              rows={4}
            />
          </div>
        </div>
      </div>

      <div {...panel(2)}>
        <div className="mx-auto max-w-xl space-y-6">
          <h2 tabIndex={-1} className={heading}>Review Your Request</h2>
          <dl className="divide-y rounded-lg border text-sm">
            {[
              ['Service', service.name],
              ['When', selectedTime ? `${format(date, 'EEEE, MMMM d, yyyy')} at ${displayTime(selectedTime)}` : ''],
              ['Price', priceNote ? `${price}\n${priceNote}` : price],
              ['Name', name],
              ['Contact', `${email}\n${phone}`],
              ...(isMoving ? moveRows(fullMove) : [['Address', fullAddress]]),
              ['Notes', additionalInfo],
            ].filter(([, value]) => value).map(([term, value]) => (
              <div key={term} className="flex gap-4 px-4 py-3">
                <dt className="w-20 shrink-0 text-muted-foreground">{term}</dt>
                <dd className="min-w-0 whitespace-pre-line break-words font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex items-start space-x-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
            <Info className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <p>
              Please note: This is a booking request. We will contact you via phone or email to confirm the final appointment details and availability.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-xl space-y-3">
        <p role="alert" className="text-center text-sm font-medium !text-red-700 empty:hidden">{problem}</p>
        <div className="flex gap-3">
          {step > 0 && (
            <Button type="button" variant="outline" className="h-12 rounded-lg px-5" onClick={() => goToStep(step - 1)} disabled={status !== 'idle'}>
              <ArrowLeft /> Back
            </Button>
          )}
          <SubmitButton
            className="flex-1"
            status={status}
            label={step === 2 ? 'Request booking' : 'Continue'}
            busyLabel="Submitting request…"
            doneLabel="Request sent"
          />
        </div>
        <p className="text-center text-sm">
          Prefer to talk? <a href={CALL_HREF} className="font-medium underline underline-offset-4">Call {PHONE}</a> or{' '}
          <a href={TEXT_HREF} className="font-medium underline underline-offset-4">text us</a>.
        </p>
      </div>
    </form>
  </div>
);
}
