'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** The public menu and footer have no place in the admin panel, where they cover the work. */
export function HideOnAdmin({ children }: { children: ReactNode }) {
  return usePathname().startsWith('/admin') ? null : <>{children}</>;
}
