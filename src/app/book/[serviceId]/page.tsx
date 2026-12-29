import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BookingForm } from '@/components/BookingForm';
import { priceNoteOf } from '@/lib/pricing';
import type { Service } from '@/lib/types';
import { getGoogleMapsApiKey } from '@/lib/server-utils';
import { db } from '@/firebaseConfig';
import { collection, query, where, getDocs, doc, getDoc, limit } from 'firebase/firestore';

async function getServiceByServiceId(serviceId: string): Promise<Service> {
  const servicesCollectionRef = collection(db, 'services');
  const q = query(servicesCollectionRef, where('serviceId', '==', serviceId), limit(1));
  
  const querySnapshot = await getDocs(q);

  if (querySnapshot.empty) {
    notFound();
  }

  const serviceDoc = querySnapshot.docs[0];
  const { serviceId: kind, name, description, price, priceNote } = serviceDoc.data();
  // only plain texts: the form runs in the browser and can't receive Firestore's dates
  return { id: serviceDoc.id, serviceId: kind, name, description, price, priceNote };
}

async function getAvailability() {
  const settingsDocRef = doc(db, 'availability', 'settings');
  const settingsDocSnap = await getDoc(settingsDocRef);
  
  if (!settingsDocSnap.exists()) {
    throw new Error("Availability settings not found in the database.");
  }
  const settingsData = settingsDocSnap.data();
  
  const dailyAvailabilityRef = collection(db, 'daily_availability');
  const q = query(dailyAvailabilityRef, where('isBlocked', '==', true));
  const querySnapshot = await getDocs(q);
  
  // Days travel as yyyy-MM-dd text: a Date would shift by a day between time zones
  const globallyDisabledDates = (settingsData.disabledDates || [])
    .map((dateStr: string) => dateStr.slice(0, 10))
    .filter((dateId: string) => /^\d{4}-\d{2}-\d{2}$/.test(dateId));
  const dailyBlockedDates = querySnapshot.docs.map(doc => doc.id);
  const allDisabledDates = [...globallyDisabledDates, ...dailyBlockedDates];
  
  return {
    defaultTimeSlots: settingsData.timeSlots,
    disabledDates: allDisabledDates,
  };
}


import type { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ serviceId: string }> }): Promise<Metadata> {
  const { serviceId } = await params;
  const formattedTitle = serviceId
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  return {
    title: `Book ${formattedTitle} | No Rush NYC`,
    description: `Book reliable ${formattedTitle} in New York City with No Rush. Quick scheduling and transparent pricing.`,
  };
}

export default async function BookingPage({ params }: { params: Promise<{ serviceId: string }> }) {
  const { serviceId } = await params;
  const [service, availability, googleMapsApiKey] = await Promise.all([
    getServiceByServiceId(serviceId),
    getAvailability(),
    getGoogleMapsApiKey() 
  ]);
  
  if (!googleMapsApiKey) {
    console.error("CRITICAL: Google Maps API key is missing. Address input will not work.");
  }

  return (
    <div className="bodybg min-h-screen">
      <div className="container mx-auto py-12 px-4 md:px-6">
        <div className="mb-8">
          <Button variant="outline" asChild>
            <Link href="/#services">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Services
            </Link>
          </Button>
        </div>

        <Card className="max-w-4xl mx-auto shadow-lg">
          <CardHeader className="text-center bg-muted p-6">
            <CardTitle className="text-3xl font-bold font-headline">{service.name}</CardTitle>
            <CardDescription className="text-lg">{service.description}</CardDescription>
            <p className="pt-2 font-bold">{service.price ? service.price.replace(/^\$\$/, '$') : 'Fixed Rate'}</p>
            {priceNoteOf(service) && <p className="text-sm">{priceNoteOf(service)}</p>}
          </CardHeader>
          <CardContent className="px-4 py-8 sm:p-8">
            <BookingForm 
              service={service} 
              defaultTimeSlots={availability.defaultTimeSlots} 
              disabledDates={availability.disabledDates}
              googleMapsApiKey={googleMapsApiKey}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}