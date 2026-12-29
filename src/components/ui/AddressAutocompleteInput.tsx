'use client';

import { useJsApiLoader, Autocomplete } from '@react-google-maps/api';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LIMITS } from '@/lib/limits';
import { useEffect, useRef, useState } from 'react';

// Covers New York City and the part of New Jersey next to it (Hoboken, Jersey City, Newark)
const SERVICE_BOUNDS = {
  north: 40.917577,
  south: 40.477399,
  east: -73.700272,
  west: -74.25909,
};

const LIBRARIES: 'places'[] = ['places'];

/** How long to wait for Google Maps before letting people type their address by hand. */
const MAPS_TIMEOUT = 6000;

/** Shortest text worth offering as an address. */
const MIN_TYPED = 8;

const NY_ONLY = 'We only do moves within New York City. Call us if you need something else.';

interface AddressAutocompleteInputProps {
  /** Receives the address once it is ready to use, and '' while it is being edited. */
  onAddressSelect: (address: string) => void;
  initialValue?: string;
  apiKey: string | null;
  id?: string;
  /** Refuse New Jersey addresses. */
  newYorkOnly?: boolean;
}

const isNewJersey = (address: string) => /\b(NJ|N\.J\.|New Jersey)(?=\W|$)/i.test(address);

/** Address with Google's suggestions. If Maps is not available, a plain field: it never blocks a booking. */
export function AddressAutocompleteInput(props: AddressAutocompleteInputProps) {
  const [failed, setFailed] = useState(!props.apiKey);
  return failed ? <PlainAddress {...props} /> : <SuggestedAddress {...props} onFail={() => setFailed(true)} />;
}

const placeholderFor = (newYorkOnly?: boolean) =>
  newYorkOnly ? 'Enter a New York City address' : 'Enter your NYC or New Jersey address';

function PlainAddress({ onAddressSelect, initialValue = '', id = 'address', newYorkOnly }: AddressAutocompleteInputProps) {
  const [value, setValue] = useState(initialValue);
  const refused = !!newYorkOnly && isNewJersey(value);
  return (
    <>
      <Input
        id={id}
        type="text"
        autoComplete="street-address"
        placeholder="Street, city and ZIP code"
        minLength={MIN_TYPED}
        maxLength={LIMITS.address}
        value={value}
        onChange={(e) => {
          const typed = e.target.value;
          setValue(typed);
          onAddressSelect(newYorkOnly && isNewJersey(typed) ? '' : typed.trim());
        }}
        required
      />
      {refused && <p role="alert" className="text-sm !text-red-700">{NY_ONLY}</p>}
    </>
  );
}

function SuggestedAddress({
  onAddressSelect,
  initialValue = '',
  apiKey,
  id = 'address',
  newYorkOnly,
  onFail,
}: AddressAutocompleteInputProps & { onFail: () => void }) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: apiKey || '',
    libraries: LIBRARIES,
  });
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [inputValue, setInputValue] = useState(initialValue);
  const [accepted, setAccepted] = useState(!!initialValue);
  const [problem, setProblem] = useState('');

  const fail = useRef(onFail);
  useEffect(() => {
    fail.current = onFail;
  });

  useEffect(() => {
    if (loadError) return fail.current();
    if (isLoaded) return;
    const id = setTimeout(() => fail.current(), MAPS_TIMEOUT);
    return () => clearTimeout(id);
  }, [isLoaded, loadError]);

  // Google disables the field and calls this global when it refuses the key
  useEffect(() => {
    const onRefused = () => fail.current();
    window.addEventListener('maps-refused', onRefused);
    (window as unknown as { gm_authFailure: () => void }).gm_authFailure = () =>
      window.dispatchEvent(new Event('maps-refused'));
    return () => window.removeEventListener('maps-refused', onRefused);
  }, []);

  const accept = (address: string) => {
    if (newYorkOnly && isNewJersey(address)) {
      setAccepted(false);
      setProblem(NY_ONLY);
      onAddressSelect('');
      return;
    }
    setAccepted(true);
    setProblem('');
    onAddressSelect(address);
  };

  const onPlaceChanged = () => {
    const address = autocompleteRef.current?.getPlace()?.formatted_address;
    // Enter without a suggestion gives no address: keep what was typed
    if (!address) return;
    setInputValue(address);
    accept(address);
  };

  if (!isLoaded) {
    return <Input id={id} placeholder="Loading address..." disabled />;
  }

  return (
    <>
      <Autocomplete
        onLoad={(instance) => {
          autocompleteRef.current = instance;
        }}
        onPlaceChanged={onPlaceChanged}
        options={{
          bounds: SERVICE_BOUNDS,
          strictBounds: true,
          componentRestrictions: { country: 'us' },
          types: ['address'],
          fields: ['formatted_address'],
        }}
      >
        <Input
          id={id}
          type="text"
          placeholder={placeholderFor(newYorkOnly)}
          maxLength={LIMITS.address}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setAccepted(false);
            setProblem('');
            onAddressSelect(''); // edited by hand: it has to be picked again
          }}
          // Enter picks a suggestion here; it must not submit the form
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          required
        />
      </Autocomplete>
      {problem && <p role="alert" className="text-sm !text-red-700">{problem}</p>}
      {!accepted && !problem && inputValue.trim().length >= MIN_TYPED && (
        <button
          type="button"
          className="min-h-11 text-left text-sm font-medium text-primary underline underline-offset-4"
          onClick={() => accept(inputValue.trim())}
        >
          Not in the list? Use the address as typed
        </button>
      )}
    </>
  );
}

/** Apartment number. Google's suggestions leave it out. */
export function UnitInput({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Apt / unit (optional)</Label>
      <Input id={id} maxLength={LIMITS.unit} autoComplete="address-line2" placeholder="e.g., 4B" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** One line with the apartment first, as it is saved, shown and emailed. */
export const withUnit = (address: string, unit: string) => {
  const apartment = unit.trim();
  if (!apartment || !address) return address;
  return `${/^\d|^[a-z]$|^ph/i.test(apartment) ? 'Apt ' : ''}${apartment}, ${address}`;
};
