import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BookingSummary } from '@/components/BookingSummary';
import { CALL_HREF, PHONE, TEXT_HREF } from '@/lib/contact';
import { CheckCircle2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Request Received',
  robots: { index: false },
};

export default function BookingConfirmationPage() {
  return (
    <div className="container mx-auto flex items-center justify-center py-12 px-4 md:px-6 md:py-24">
      <Card className="max-w-lg w-full p-2 text-center shadow-lg sm:p-6">
        <CardHeader>
          <div className="mx-auto bg-accent rounded-full p-3 w-fit">
            <CheckCircle2 className="h-12 w-12 text-accent-foreground" aria-hidden />
          </div>
          <CardTitle className="text-2xl font-headline mt-4 sm:text-3xl">Request Received!</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <BookingSummary />
          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild variant="outline" className="h-11">
              <a href={CALL_HREF}>Call {PHONE}</a>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <a href={TEXT_HREF}>Text us</a>
            </Button>
          </div>
          <Button asChild className="h-11 w-full">
            <Link href="/">Back to Home</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
