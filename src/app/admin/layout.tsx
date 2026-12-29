import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Admin',
  // Lets the phone add the panel to its home screen and open it like an app
  manifest: '/admin/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'No Rush' },
};

export const viewport: Viewport = {
  // the panel leaves room for the phone's own bars (see env(safe-area-inset-bottom))
  viewportFit: 'cover',
  themeColor: '#f6ecdf',
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="bg-background min-h-screen">{children}</div>
}
