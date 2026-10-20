import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

/**
 * Firebase Client Configuration
 * 
 * SECURITY ARCHITECTURE NOTES:
 * 1. THE FRONTEND IS NOT A SECURITY BOUNDARY.
 * 2. Firebase web config values (API Key, etc.) are public identifiers, not secrets.
 *    They are managed via environment variables for configuration flexibility.
 * 3. Real access control is enforced via:
 *    - Firestore Security Rules (server-side validation)
 *    - Firebase Authentication (identity verification)
 *    - Tenant/Carrier scoping (data isolation)
 * 4. Sensitive API secrets (SMTP, SMS gateways, etc.) MUST NOT live here.
 *    They should be managed via Google Cloud Secret Manager and accessed through Cloud Functions.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Check if all required config values are present
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

// Initialize Firebase
// Avoid re-initializing if already initialized (helpful for HMR/Dev)
// Only initialize if config is present to avoid "invalid-api-key" errors
const app = isFirebaseConfigured 
  ? (getApps().length > 0 ? getApp() : initializeApp(firebaseConfig))
  : null;

// Initialize Services
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

export default app;
