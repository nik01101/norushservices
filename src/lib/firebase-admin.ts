import 'server-only';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// App Hosting gives the server its own identity, so there is no key to store here.
// This access skips firestore.rules: every use must check who is asking.
const app = getApps()[0] ?? initializeApp({ projectId: 'no-rush-ba08a' });

export const adminDb = getFirestore(app);
export const adminAuth = getAuth(app);
