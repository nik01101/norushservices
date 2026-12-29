'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, MessageSquare, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { NavPill } from '@/components/tuls/NavPill';
import { cn } from '@/lib/utils';
import { CALL_HREF, PHONE, TEXT_HREF } from '@/lib/contact';
import Image from 'next/image';
import logo from '../img/icon_3.png';

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname();

  const navItems = [
    { name: 'Home', href: '/' },
    { name: 'Services', href: '/services' },
    { name: 'About', href: '/about' },
    { name: 'Gallery', href: '/gallery' },
    { name: 'Contact', href: '/contact' },
  ];

  return (
    <header className="backdrop-blur-sm top-0 z-40 sticky">
      <div className="container mx-auto flex h-20 items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg">
          <Image src={logo} alt="No Rush logo" width={40} height={40} quality={100} />
          <div>
            <span className="leading-none">No Rush</span>
            <p className="text-xs font-normal text-muted-foreground -mt-1 leading-tight">
              NYC &amp; NJ
            </p>
          </div>
        </Link>
        <NavPill items={navItems} activeHref={pathname} className="hidden md:flex" />
        <div className="hidden md:flex items-center gap-4">
          <a href={CALL_HREF} className="hidden items-center gap-2 whitespace-nowrap text-sm font-medium hover:underline lg:flex">
            <Phone className="h-4 w-4" aria-hidden />
            {PHONE}
          </a>
          <Button asChild>
            <Link href="/services">Book Now</Link>
          </Button>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <Button asChild variant="outline" size="icon" className="hidden h-11 w-11 min-[360px]:inline-flex">
            <a href={CALL_HREF} aria-label={`Call No Rush, ${PHONE}`}>
              <Phone className="h-5 w-5" />
            </a>
          </Button>
          <Button asChild className="h-11 px-3">
            <Link href="/services">Book Now</Link>
          </Button>
          <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="h-11 w-11">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <div className="flex flex-col gap-6 p-6">
                <Link href="/" className="flex items-center gap-2 font-bold text-lg" onClick={() => setIsMenuOpen(false)}>
                  <Image src={logo} alt="No Rush logo" width={32} height={32} />
                  <div>
                    <span className="leading-none">No Rush</span>
                    <p className="text-xs font-normal text-muted-foreground -mt-1 leading-tight">
                      NYC &amp; NJ
                    </p>
                  </div>
                </Link>
                <nav className="grid gap-4">
                  {navItems.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsMenuOpen(false)}
                      className={cn(
                        'text-base font-medium transition-colors hover:text-primary',
                         pathname === item.href ? 'text-primary' : 'text-foreground'
                      )}
                    >
                      {item.name}
                    </Link>
                  ))}
                </nav>
                <div className="mt-4 grid gap-3">
                  <Button asChild variant="outline" className="h-11">
                    <a href={CALL_HREF}><Phone /> Call {PHONE}</a>
                  </Button>
                  <Button asChild variant="outline" className="h-11">
                    <a href={TEXT_HREF}><MessageSquare /> Text us</a>
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}