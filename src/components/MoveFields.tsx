'use client';

import type { ComponentProps } from 'react';
import { ChevronDown } from 'lucide-react';
import { AddressAutocompleteInput, UnitInput } from '@/components/ui/AddressAutocompleteInput';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HOME_SIZES, type MoveDetails } from '@/lib/moving';

interface MoveFieldsProps {
  move: MoveDetails;
  onChange: (change: Partial<MoveDetails>) => void;
  apiKey: string | null;
  units: MoveUnits;
  onUnitsChange: (change: Partial<MoveUnits>) => void;
}

/** Apartment numbers, kept apart from the addresses until the booking is saved. */
export interface MoveUnits {
  origin: string;
  destination: string;
}

/** The phone's own picker, dressed like the other inputs. */
export function NativeSelect({ options, ...props }: ComponentProps<'select'> & { options: (string | { value: string; label: string })[] }) {
  return (
    <div className="relative">
      <select
        {...props}
        className="h-10 w-full appearance-none rounded-md border border-input bg-background px-3 pr-9 text-base ring-offset-background invalid:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm"
      >
        <option value="" disabled>Select</option>
        {options.map((option) => {
          const { value, label } = typeof option === 'string' ? { value: option, label: option } : option;
          return <option key={value} value={value}>{label}</option>;
        })}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3 h-4 w-4 opacity-50" />
    </div>
  );
}

const ENDS = [
  { title: 'Moving from', address: 'origin', floor: 'originFloor', elevator: 'originElevator' },
  { title: 'Moving to', address: 'destination', floor: 'destinationFloor', elevator: 'destinationElevator' },
] as const;

/** What a move needs instead of a single address: both ends, how to get up there, and how much there is. */
export function MoveFields({ move, onChange, apiKey, units, onUnitsChange }: MoveFieldsProps) {
  return (
    <>
      {ENDS.map((end) => (
        <fieldset key={end.address} className="space-y-4 rounded-lg border p-4">
          <legend className="px-1 text-sm font-bold">{end.title}</legend>
          <div className="space-y-2">
            <Label htmlFor={end.address}>Address</Label>
            <AddressAutocompleteInput
              id={end.address}
              initialValue={move[end.address]}
              onAddressSelect={(address) => onChange({ [end.address]: address })}
              apiKey={apiKey}
              newYorkOnly
            />
          </div>
          <UnitInput
            id={`${end.address}-unit`}
            value={units[end.address]}
            onChange={(unit) => onUnitsChange({ [end.address]: unit })}
          />
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor={end.floor}>Floor</Label>
              <Input
                id={end.floor}
                type="number"
                inputMode="numeric"
                min={1}
                max={110}
                step={1}
                placeholder="1"
                value={move[end.floor]}
                onChange={(e) => onChange({ [end.floor]: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={end.elevator}>Elevator</Label>
              <NativeSelect
                id={end.elevator}
                options={['Yes', 'No']}
                value={move[end.elevator]}
                onChange={(e) => onChange({ [end.elevator]: e.target.value })}
                required
              />
            </div>
          </div>
        </fieldset>
      ))}
      <div className="space-y-2">
        <Label htmlFor="home-size">Home Size</Label>
        <NativeSelect
          id="home-size"
          options={HOME_SIZES}
          value={move.homeSize}
          onChange={(e) => onChange({ homeSize: e.target.value })}
          required
        />
      </div>
    </>
  );
}
