// The 'export' keyword is essential!
export interface Service {
  id: string; 
  serviceId: string;
  name: string;
  /** Missing until the service is edited in the admin panel. */
  description?: string;
  price: string;
  priceNote?: string;
}

export interface AvailabilitySettings {
  timeSlots: TimeSlot[];
  disabledDates: string[];
}
import { Timestamp } from 'firebase/firestore';

export interface Booking {
  id: string; 
  customerName: string;
  serviceName: string;
  bookingDate: Timestamp | Date;
  customerAddress: string;
  additionalInfo?: string; 
  status: 'Confirmed' | 'Pending' | 'Cancelled';
}

export interface TimeSlot {
  time: string;
  available: boolean;
}