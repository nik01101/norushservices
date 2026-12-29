import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { db } from '@/firebaseConfig';
import { useToast } from '@/hooks/use-toast';
import { refreshServicePages } from '@/lib/admin-actions';
import { useServices, type ServiceOption } from '@/lib/admin-bookings';
import { LIMITS } from '@/lib/limits';
import type { ServiceText } from '@/lib/pricing';
import { LoadError, Loading } from './parts';

const FIELDS: { key: keyof ServiceText; label: string; max: number; long?: boolean; required?: boolean }[] = [
  { key: 'name', label: 'Name', max: LIMITS.name, required: true },
  { key: 'price', label: 'Price', max: LIMITS.servicePrice, required: true },
  { key: 'priceNote', label: 'Note about the price (optional)', max: LIMITS.serviceText, long: true },
  { key: 'description', label: 'Description', max: LIMITS.serviceText, long: true, required: true },
];

function ServiceForm({ service, user, onDone }: { service: ServiceOption; user: User; onDone: () => void }) {
  const { toast } = useToast();
  const [texts, setTexts] = useState<ServiceText>({
    name: service.name, price: service.price, priceNote: service.priceNote, description: service.description,
  });
  const [isSaving, setIsSaving] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const trimmed = Object.fromEntries(FIELDS.map(({ key }) => [key, texts[key].trim()]));
      await updateDoc(doc(db, 'services', service.id), { ...trimmed, editedAt: serverTimestamp() });
    } catch (error) {
      console.error('Error saving a service:', error);
      toast({ title: 'Not saved', description: 'Check your connection and try again.', variant: 'destructive' });
      setIsSaving(false);
      return;
    }
    // without this the pages still refresh by themselves
    user.getIdToken().then(refreshServicePages).catch((error) => console.warn('Could not refresh the website:', error));
    toast({ title: 'Service saved', description: 'The website shows it within a few minutes.' });
    onDone();
  };

  return (
    <form onSubmit={save} className="space-y-4 border-t pt-4">
      {FIELDS.map(({ key, label, max, long, required }) => {
        const Field = long ? Textarea : Input;
        return (
          <div key={key} className="space-y-2">
            <Label htmlFor={`${service.id}-${key}`}>{label}</Label>
            <Field
              id={`${service.id}-${key}`}
              className={long ? '' : 'h-12'}
              maxLength={max}
              required={required}
              value={texts[key]}
              onChange={(e: { target: { value: string } }) => setTexts((t) => ({ ...t, [key]: e.target.value }))}
            />
          </div>
        );
      })}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-12 flex-1" disabled={isSaving} onClick={onDone}>Back</Button>
        <Button type="submit" className="h-12 flex-1" disabled={isSaving}>{isSaving ? 'Saving…' : 'Save'}</Button>
      </div>
    </form>
  );
}

/** What customers read about each service, on the website and in their emails. */
export function ServicesView({ user }: { user: User }) {
  const { services, error } = useServices();
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <>
      <div className="mb-3 text-sm text-muted-foreground">What customers see on the website and in their emails. Bookings you already have keep the old name.</div>
      {error && <LoadError what="your services" />}
      {!services ? !error && <Loading /> : (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          {services.map((service) => (
            <article key={service.id} className="min-w-0 space-y-3 rounded-xl border bg-background p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-body text-base font-semibold">{service.name}</h2>
                  <div className="text-sm font-bold">{service.price}</div>
                </div>
                {editing !== service.id && <Button variant="outline" className="h-11 px-5" aria-label={`Edit ${service.name}`} onClick={() => setEditing(service.id)}>Edit</Button>}
              </div>
              {editing === service.id
                ? <ServiceForm service={service} user={user} onDone={() => setEditing(null)} />
                : <div className="break-words text-sm text-muted-foreground">{service.description}{service.priceNote && ` ${service.priceNote}`}</div>}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
