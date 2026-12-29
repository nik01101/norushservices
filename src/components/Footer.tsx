import Link from 'next/link';
import { CALL_HREF, EMAIL, PHONE, TEXT_HREF } from '@/lib/contact';

const link = 'inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline';

export function Footer() {
  return (
    <footer className="text-center text-sm">
      <div className="container mx-auto flex flex-wrap justify-center gap-x-6 px-4 md:px-6">
        <a href={CALL_HREF} className={link}>Call {PHONE}</a>
        <a href={TEXT_HREF} className={link}>Text us</a>
        <a href={`mailto:${EMAIL}`} className={link}>{EMAIL}</a>
      </div>
      <div className="footerbg px-4 py-4">
        <p className="text-black-foreground">
          &copy; {new Date().getFullYear()} No Rush. All rights reserved.
        </p>
        <Link href="/admin/login" className={`${link} text-xs font-normal`}>Admin login</Link>
      </div>
    </footer>
  );
}
