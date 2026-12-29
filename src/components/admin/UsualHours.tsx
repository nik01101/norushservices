import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { TimeSlot } from '@/lib/admin-bookings';
import { slotKey } from '@/lib/booking-slots';
import { Loading } from './parts';

/** 6:00 AM to 11:00 PM */
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6).map((h) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`);

/** The hours offered on every day without hours of its own. */
export function UsualHours({ slots, onSave }: { slots: TimeSlot[] | null; onSave: (slots: TimeSlot[]) => void }) {
  if (!slots) return <Loading />;
  const byTime = (a: TimeSlot, b: TimeSlot) => slotKey(a.time).localeCompare(slotKey(b.time));
  const known = new Set(slots.map((s) => slotKey(s.time)));
  const all = [...slots, ...HOURS.filter((time) => !known.has(slotKey(time))).map((time) => ({ time, available: false }))].sort(byTime);

  const toggle = (changed: TimeSlot, available: boolean) => {
    const others = slots.filter((s) => s.time !== changed.time);
    onSave([...others, { time: changed.time, available }].sort(byTime));
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 text-sm text-muted-foreground">
        The hours customers can book on a normal day. Changes save right away. Days where you changed the hours by hand keep their own.
      </div>
      <div className="divide-y rounded-xl border bg-background px-4">
        {all.map((slot) => (
          <div key={slot.time} className="flex min-h-12 items-center justify-between gap-4">
            <Label htmlFor={`usual-${slotKey(slot.time)}`} className="flex-1 py-3.5 text-base font-normal">{slot.time}</Label>
            <Switch id={`usual-${slotKey(slot.time)}`} checked={slot.available} onCheckedChange={(available) => toggle(slot, available)} />
          </div>
        ))}
      </div>
    </div>
  );
}
