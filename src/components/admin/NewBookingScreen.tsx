import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { ChevronLeft } from 'lucide-react';
import { MoveFields, NativeSelect, type MoveUnits } from '@/components/MoveFields';
import { AddressAutocompleteInput, UnitInput, withUnit } from '@/components/ui/AddressAutocompleteInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { addBooking, mapsKeyForAdmin } from '@/lib/admin-actions';
import { useServices, type TimeSlot } from '@/lib/admin-bookings';
import { LIMITS } from '@/lib/limits';
import { parsePrice } from '@/lib/money';
import { EMPTY_MOVE, MOVING_SERVICE_ID, type MoveDetails } from '@/lib/moving';
import { phoneFromInput } from '@/lib/phone';
import { Loading, LoadError, ScreenTitle } from './parts';
import { TimePicker } from './TimePicker';

interface NewBookingScreenProps {
  user: User;
  todayId: string;
  blockedDays: string[];
  defaultSlots: TimeSlot[] | null;
  onClose: () => void;
  onSaved: (booking: { id: string; customerName: string; customerEmail: string }, sendEmail: boolean) => void;
}

const PROBLEMS = {
  taken: 'That time was just booked. Please pick another one.',
  invalid: 'Check the details and the time, and try again.',
  'not-admin': 'Your session ended. Sign in again.',
  failed: 'Not saved. Check your connection and try again.',
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-4 rounded-xl border bg-background p-4">
    <h2 className="font-body text-base font-bold">{title}</h2>
    {children}
  </section>
);

/** A booking for someone who called or wrote. It is saved as confirmed. */
export function NewBookingScreen({ user, todayId, blockedDays, defaultSlots, onClose, onSaved }: NewBookingScreenProps) {
  const { services, error: servicesError } = useServices();
  const [mapsKey, setMapsKey] = useState<string | null>(); // undefined while loading

  const [serviceId, setServiceId] = useState('');
  const [when, setWhen] = useState<{ dateId: string; time: string | null }>({ dateId: todayId, time: null });
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [address, setAddress] = useState('');
  const [unit, setUnit] = useState('');
  const [move, setMove] = useState<MoveDetails>(EMPTY_MOVE);
  const [units, setUnits] = useState<MoveUnits>({ origin: '', destination: '' });
  const [info, setInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [price, setPrice] = useState('');
  const [problem, setProblem] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let ignore = false;
    user.getIdToken().then(mapsKeyForAdmin).catch(() => null).then((key) => !ignore && setMapsKey(key));
    return () => { ignore = true; };
  }, [user]);

  const isMoving = services?.find((s) => s.id === serviceId)?.serviceId === MOVING_SERVICE_ID;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!when.time) return setProblem('Pick a time.');
    if (isMoving ? !(move.origin && move.destination) : !address) {
      return setProblem('Choose the address from the suggestions, or use it as typed.');
    }
    const agreedPrice = parsePrice(price);
    if (agreedPrice === undefined) return setProblem('Write the price as an amount, such as 120 or 85.50.');
    setProblem('');
    setIsSaving(true);
    try {
      const fullMove = { ...move, origin: withUnit(move.origin, units.origin), destination: withUnit(move.destination, units.destination) };
      const result = await addBooking({
        serviceId,
        customerName: name,
        customerPhone: phone,
        customerEmail: email,
        customerAddress: isMoving ? fullMove.origin : withUnit(address, unit),
        ...(isMoving && { move: fullMove }),
        additionalInfo: info,
        adminNotes: notes,
        agreedPrice,
        dateId: when.dateId,
        time: when.time,
      }, await user.getIdToken());
      if (result.ok) return onSaved({ id: result.id, customerName: name.trim(), customerEmail: email.trim() }, sendEmail);
      setProblem(PROBLEMS[result.reason]);
      if (result.reason === 'taken') setWhen({ ...when, time: null });
    } catch (error) {
      console.error('Error adding a booking:', error);
      setProblem(PROBLEMS.failed);
    }
    setIsSaving(false);
  };

  return (
    <div className="mx-auto max-w-xl">
      <Button variant="ghost" className="-ml-3 mb-1 h-11 px-3" onClick={onClose}><ChevronLeft aria-hidden /> Back</Button>
      <ScreenTitle title="New booking">For customers who call or write. It is saved as confirmed.</ScreenTitle>
      {servicesError && <LoadError what="your services" />}
      <form onSubmit={save} className="space-y-4">
        <Section title="Service">
          <Label htmlFor="new-service" className="sr-only">Service</Label>
          <NativeSelect
            id="new-service"
            options={services?.map((s) => ({ value: s.id, label: s.name })) ?? []}
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            required
          />
        </Section>

        <Section title="Day and time">
          <TimePicker
            // read the booked hours again after losing one
            key={problem === PROBLEMS.taken ? 'again' : 'first'}
            todayId={todayId} blockedDays={blockedDays} defaultSlots={defaultSlots} dateId={when.dateId} time={when.time}
            onChange={(dateId, time) => { setWhen({ dateId, time }); if (time) setProblem(''); }}
          />
        </Section>

        <Section title="Customer">
          <div className="space-y-2">
            <Label htmlFor="new-name">Name</Label>
            <Input id="new-name" className="h-12" autoComplete="off" maxLength={LIMITS.name} value={name} onChange={(e) => setName(e.target.value)} pattern=".*\S.*" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-phone">Phone</Label>
            <Input id="new-phone" className="h-12" type="tel" autoComplete="off" maxLength={LIMITS.phone} value={phone} onChange={(e) => setPhone(phoneFromInput(e.target))} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-email">Email (optional)</Label>
            <Input id="new-email" className="h-12" type="email" autoComplete="off" maxLength={LIMITS.email} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {email.trim() && (
            <div className="flex min-h-11 items-center justify-between gap-4">
              <Label htmlFor="new-send" className="flex-1 py-3">Email them the confirmation</Label>
              <Switch id="new-send" checked={sendEmail} onCheckedChange={setSendEmail} />
            </div>
          )}
        </Section>

        <Section title={isMoving ? 'Move' : 'Address'}>
          {mapsKey === undefined ? <Loading /> : isMoving ? (
            <MoveFields
              move={move} onChange={(change) => setMove((m) => ({ ...m, ...change }))} apiKey={mapsKey}
              units={units} onUnitsChange={(change) => setUnits((u) => ({ ...u, ...change }))}
            />
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="new-address">Street address</Label>
                <AddressAutocompleteInput id="new-address" onAddressSelect={setAddress} apiKey={mapsKey} />
              </div>
              <UnitInput id="new-unit" value={unit} onChange={setUnit} />
            </>
          )}
        </Section>

        <Section title="Price and notes">
          <div className="space-y-2">
            <Label htmlFor="new-price">Agreed price in dollars (optional)</Label>
            <Input id="new-price" className="h-12" inputMode="decimal" autoComplete="off" maxLength={10} value={price} onChange={(e) => setPrice(e.target.value)} />
            <div className="text-xs text-muted-foreground">Only you see this.</div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-info">Job details (optional)</Label>
            <Textarea id="new-info" maxLength={LIMITS.additionalInfo} value={info} onChange={(e) => setInfo(e.target.value)} />
            <div className="text-xs text-muted-foreground">Included in the emails to the customer.</div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-notes">Private note (optional)</Label>
            <Textarea id="new-notes" maxLength={LIMITS.adminNotes} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <div className="text-xs text-muted-foreground">Only you see this.</div>
          </div>
        </Section>

        <div role="alert" className="text-center text-sm font-medium text-red-700 empty:hidden">{problem}</div>
        <Button type="submit" className="h-12 w-full text-base" disabled={isSaving || !services}>{isSaving ? 'Saving…' : 'Save booking'}</Button>
      </form>
    </div>
  );
}
