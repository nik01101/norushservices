import { Calendar, type CalendarProps } from '@/components/ui/calendar';
import { dayFromId } from '@/lib/booking-slots';

type Props = Pick<CalendarProps, 'modifiers' | 'defaultMonth'> & {
  todayId: string;
  blockedDays: string[];
  selectedId: string | null;
  onSelect: (day: Date) => void;
};

/** The calendar with days as wide as the screen allows, so they are easy to tap. */
export function DayPickerCalendar({ todayId, blockedDays, selectedId, onSelect, modifiers, defaultMonth }: Props) {
  const today = dayFromId(todayId);
  return (
    <Calendar
      mode="single"
      required
      className="w-full p-0"
      today={today}
      disabled={{ before: today }}
      fromMonth={today}
      defaultMonth={defaultMonth}
      selected={selectedId ? dayFromId(selectedId) : undefined}
      onSelect={(day) => day && onSelect(day)}
      modifiers={{ blocked: blockedDays.map(dayFromId), ...modifiers }}
      modifiersClassNames={{
        blocked: 'line-through opacity-50',
        booked: 'after:absolute after:bottom-1.5 after:left-1/2 after:h-1.5 after:w-1.5 after:-translate-x-1/2 after:rounded-full after:bg-current',
      }}
      classNames={{
        months: 'w-full',
        month: 'w-full space-y-2',
        caption: 'relative flex h-11 items-center justify-center',
        caption_label: 'text-base font-semibold',
        nav_button: 'inline-flex h-11 w-11 items-center justify-center rounded-md border bg-background disabled:opacity-30',
        nav_button_previous: 'absolute left-0',
        nav_button_next: 'absolute right-0',
        table: 'w-full border-collapse',
        head_row: 'flex',
        head_cell: 'flex-1 text-xs font-normal text-muted-foreground',
        row: 'mt-1 flex w-full',
        cell: 'flex-1 p-0.5',
        day: 'relative inline-flex h-11 w-full items-center justify-center rounded-md text-base hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
        day_selected: 'bg-primary text-white hover:bg-primary',
        day_today: 'font-bold ring-1 ring-inset ring-accent',
        day_outside: 'text-muted-foreground',
        day_disabled: 'opacity-40',
      }}
    />
  );
}
