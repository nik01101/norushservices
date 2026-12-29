/** Format a US number as it is typed: (929) 637-2276. International numbers (+…) are left alone. */
export function formatUsPhone(value: string): string {
  if (value.trim().startsWith('+')) return value;
  let digits = value.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  if (digits.length > 10) return value;
  if (digits.length < 4) return digits;
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** Same, for an input's onChange: only reformats while typing at the end, so edits in the middle keep the cursor. */
export function phoneFromInput(input: HTMLInputElement): string {
  const atEnd = input.selectionStart === null || input.selectionStart === input.value.length;
  return atEnd ? formatUsPhone(input.value) : input.value;
}
