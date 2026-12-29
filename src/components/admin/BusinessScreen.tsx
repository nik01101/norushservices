import { useState } from 'react';
import type { User } from 'firebase/auth';
import { CustomersView } from './CustomersView';
import { FilterChip, ScreenTitle } from './parts';
import { ServicesView } from './ServicesView';
import { TotalsView } from './TotalsView';

const VIEWS = ['Totals', 'Customers', 'Services'] as const;

interface BusinessScreenProps {
  user: User;
  now: Date;
  todayId: string;
  onOpen: (id: string) => void;
}

export function BusinessScreen({ user, now, todayId, onOpen }: BusinessScreenProps) {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Totals');
  return (
    <>
      <ScreenTitle title="Business" />
      <div className="mb-4 flex gap-2" role="group" aria-label="Show">
        {VIEWS.map((name) => <FilterChip key={name} isOn={view === name} onClick={() => setView(name)}>{name}</FilterChip>)}
      </div>
      {view === 'Totals' && <TotalsView now={now} todayId={todayId} onOpen={onOpen} />}
      {view === 'Customers' && <CustomersView onOpen={onOpen} />}
      {view === 'Services' && <ServicesView user={user} />}
    </>
  );
}
