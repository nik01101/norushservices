import 'server-only';
import { DEFAULT_SERVICES, type ServiceText } from '@/lib/pricing';

const CATALOG = 'https://firestore.googleapis.com/v1/projects/no-rush-ba08a/databases/(default)/documents/services';

/** Marks the pages that show the catalog, to refresh them when it changes. */
export const SERVICES_TAG = 'services';

type Fields = Record<string, { stringValue?: string } | undefined>;

/**
 * The texts of the service cards. A plain web request to the public catalog, so Next.js can keep
 * the pages ready-made and refresh them. If it fails, the original texts are shown.
 */
export async function getServiceTexts(): Promise<Record<string, ServiceText>> {
  const texts = { ...DEFAULT_SERVICES };
  try {
    const response = await fetch(CATALOG, { next: { revalidate: 60, tags: [SERVICES_TAG] }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Firestore answered ${response.status}`);
    const { documents = [] } = (await response.json()) as { documents?: { fields?: Fields }[] };
    for (const { fields = {} } of documents) {
      const text = (key: string) => fields[key]?.stringValue ?? '';
      const original = DEFAULT_SERVICES[text('serviceId')];
      // `editedAt` is only there once someone saved the service in the admin panel
      if (!original || !fields.editedAt || !text('name')) continue;
      texts[text('serviceId')] = {
        name: text('name'),
        description: text('description'),
        price: text('price'),
        priceNote: text('priceNote'),
      };
    }
  } catch (error) {
    console.error('Error loading the services catalog:', error);
  }
  return texts;
}
