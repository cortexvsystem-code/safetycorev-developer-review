import { createVerify } from 'crypto';

const CERT_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let certCache: { expiresAt: number; certs: Record<string, string> } | null = null;

export type VerifiedFirebaseUser = {
  uid: string;
  email?: string;
  claims: Record<string, unknown>;
};

function fail(message: string, status = 401): never {
  const error = new Error(message) as Error & { status?: number };
  error.status = status;
  throw error;
}

function decodeJson(part: string) {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return fail('Malformed Firebase ID token');
  }
}

async function getCertificates() {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) return certCache.certs;
  const res = await fetch(CERT_URL);
  if (!res.ok) fail(`Unable to load Firebase signing certificates (${res.status})`, 503);
  const certs = await res.json() as Record<string, string>;
  const maxAge = Number((res.headers.get('cache-control') || '').match(/max-age=(\d+)/)?.[1] || 3600);
  certCache = { certs, expiresAt: now + Math.max(300, maxAge - 60) * 1000 };
  return certs;
}

export async function verifyFirebaseAuthorization(authorization?: string): Promise<VerifiedFirebaseUser> {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '';
  if (!projectId) fail('FIREBASE_PROJECT_ID is required for SQL authorization', 503);
  if (!authorization?.startsWith('Bearer ')) fail('Firebase authentication required');

  const token = authorization.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) fail('Malformed Firebase ID token');
  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = decodeJson(encodedHeader);
  const claims = decodeJson(encodedPayload);

  if (header.alg !== 'RS256' || typeof header.kid !== 'string') fail('Unsupported Firebase ID token');
  const certs = await getCertificates();
  const cert = certs[header.kid];
  if (!cert) fail('Unknown Firebase signing key');

  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${encodedHeader}.${encodedPayload}`);
  verifier.end();
  const valid = verifier.verify(cert, Buffer.from(encodedSignature, 'base64url'));
  if (!valid) fail('Invalid Firebase ID token signature');

  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== projectId) fail('Firebase token audience mismatch');
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) fail('Firebase token issuer mismatch');
  if (typeof claims.exp !== 'number' || claims.exp <= now) fail('Firebase ID token expired');
  if (typeof claims.iat !== 'number' || claims.iat > now + 60) fail('Firebase ID token issued-at time is invalid');
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) fail('Firebase user identity is invalid');

  return { uid: claims.sub, email: typeof claims.email === 'string' ? claims.email : undefined, claims };
}
