/**
 * What the website says about each service until it is edited in the admin panel (Business,
 * Services). From then on, the `services` collection decides. Keyed by `serviceId`.
 */
export interface ServiceText {
  name: string;
  description: string;
  price: string;
  /** What customers should know about the price before they book. Can be empty. */
  priceNote: string;
}

export const DEFAULT_SERVICES: Record<string, ServiceText> = {
  'furniture-assembly': {
    name: 'Furniture Assembly',
    description: 'Expert assembly for your flat-pack furniture. Quick, reliable, and hassle-free.',
    price: '$50/Hr',
    priceNote: 'The minimum service time is 2 hours.',
  },
  'tv-mounting': {
    name: 'Mounting',
    description: 'Secure and professional mounting services for any wall type.',
    price: 'Fixed Rate',
    priceNote: 'The price will be agreed upon with the client after the reservation.',
  },
  'trash-removal': {
    name: 'Trash Removal Service',
    description: 'Efficient removal of unwanted furniture and trash. Extra fee may apply based on weight.',
    price: 'Fixed Rate',
    priceNote: 'Price will be based on weight.',
  },
  'local-moving': {
    name: 'Moving',
    description: 'Efficient and careful moving services for your home or office within New York City.',
    price: '$80/Hr',
    priceNote: '',
  },
};

/** The note saved in the catalog, even an empty one, or the original. */
export const priceNoteOf = (service: { serviceId: string; priceNote?: string }) =>
  service.priceNote ?? DEFAULT_SERVICES[service.serviceId]?.priceNote ?? '';
