import icon192 from '@/img/admin/icon-192.png';
import icon512 from '@/img/admin/icon-512.png';
import iconMaskable from '@/img/admin/icon-maskable.png';

export const dynamic = 'force-static';

/** Describes the admin panel as an app. Only /admin pages link to it, so customers are never offered it. */
export function GET() {
  return Response.json(
    {
      name: 'No Rush Admin',
      short_name: 'No Rush',
      start_url: '/admin/dashboard',
      scope: '/admin',
      display: 'standalone',
      background_color: '#f6ecdf',
      theme_color: '#f6ecdf',
      icons: [
        { src: icon192.src, sizes: '192x192', type: 'image/png' },
        { src: icon512.src, sizes: '512x512', type: 'image/png' },
        { src: iconMaskable.src, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
}
