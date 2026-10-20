/**
 * Dependency-free PostgreSQL bridge for R8.
 *
 * SafetyCoreV can point this at a PostgREST-compatible endpoint (including Supabase REST)
 * backed by the PostgreSQL schema in sql/migrations/001_r8_foundation.sql.
 * This lets the R8 UI dual-write/read durable SQL state now without removing Firebase Auth.
 * A direct pg/Drizzle repository can replace this adapter later without changing the UI API.
 */

const rawPostgrestUrl = (process.env.POSTGREST_URL || '').replace(/\/$/, '');
const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const baseUrl = rawPostgrestUrl || (supabaseUrl ? `${supabaseUrl}/rest/v1` : '');
const serviceKey = process.env.POSTGREST_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export function postgresRestConfigured() {
  return Boolean(baseUrl && serviceKey);
}

function endpoint(path: string) {
  // POSTGREST_URL is treated as the exact REST root. SUPABASE_URL is normalized
  // to its /rest/v1 endpoint when baseUrl is built above.
  return `${baseUrl}/${path.replace(/^\//, '')}`;
}

function headers(extra: Record<string, string> = {}) {
  return {
    'Content-Type': 'application/json',
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    ...extra,
  };
}


export type PostgresRestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  prefer?: string;
};

export async function postgresRestRequest<T = any>(path: string, options: PostgresRestOptions = {}): Promise<T> {
  if (!postgresRestConfigured()) {
    throw Object.assign(new Error('PostgreSQL/PostgREST is not configured'), { status: 503 });
  }
  const method = options.method || 'GET';
  const extra: Record<string, string> = {};
  if (options.prefer) extra.Prefer = options.prefer;
  const res = await fetch(endpoint(path), {
    method,
    headers: headers(extra),
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (!res.ok) {
    const text = await res.text();
    const error = Object.assign(new Error(`PostgreSQL request failed (${res.status}): ${text}`), { status: res.status });
    throw error;
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

async function getRows<T>(path: string): Promise<T[]> {
  if (!postgresRestConfigured()) return [];
  const res = await fetch(endpoint(path), { headers: headers() });
  if (!res.ok) throw new Error(`PostgreSQL query failed (${res.status}): ${await res.text()}`);
  return await res.json() as T[];
}

export type R8StateRow = {
  state_key: string;
  carrier_id: string | null;
  domain: string;
  payload: unknown;
  updated_at?: string;
};

export async function assertCarrierAccess(firebaseUid: string, carrierId: string | null): Promise<void> {
  const denied = () => Object.assign(new Error('Carrier access denied'), { status: 403 });
  if (!postgresRestConfigured()) {
    throw Object.assign(new Error('Authoritative PostgreSQL service unavailable'), { status: 503 });
  }
  if (typeof firebaseUid !== 'string' || !firebaseUid.trim()) throw denied();
  if (typeof carrierId !== 'string' || !carrierId.trim()) throw denied();

  // Resolve identity and tenant from the database, never from caller-provided tenant context.
  // Deliberately select only authorization columns; neither PII nor carrier names are needed.
  const carriers = await getRows<{ carrier_id: string; tenant_id: string; status: string }>(
    `carriers?carrier_id=eq.${encodeURIComponent(carrierId)}&select=carrier_id,tenant_id,status&limit=1`
  );
  const carrier = carriers.find(row => row.carrier_id === carrierId);
  if (!carrier || !carrier.tenant_id || carrier.status !== 'ACTIVE') throw denied();

  const users = await getRows<{ user_id: string; status: string }>(
    `platform_users?firebase_uid=eq.${encodeURIComponent(firebaseUid)}&select=user_id,status&limit=1`
  );
  const user = users[0];
  if (!user?.user_id || user.status !== 'ACTIVE') throw denied();

  // ACTIVE is the membership boolean in the accepted R8 schema. Any inactive/revoked
  // membership is ineligible; carrier-null only grants scope *within its own tenant*.
  const memberships = await getRows<{
    membership_id: string; tenant_id: string; carrier_id: string | null;
    role_code: string; active: boolean;
  }>(
    `carrier_memberships?user_id=eq.${encodeURIComponent(user.user_id)}&active=is.true&select=membership_id,tenant_id,carrier_id,role_code,active`
  );
  const allowed = memberships.some(m =>
    m.active === true && Boolean(m.membership_id) && Boolean(m.role_code?.trim()) &&
    m.tenant_id === carrier.tenant_id &&
    (m.carrier_id === carrier.carrier_id || m.carrier_id === null)
  );
  if (!allowed) throw denied();
}

export async function readR8State(stateKey: string): Promise<R8StateRow | null> {
  if (!postgresRestConfigured()) return null;
  const url = endpoint(`r8_state_documents?state_key=eq.${encodeURIComponent(stateKey)}&select=state_key,carrier_id,domain,payload,updated_at&limit=1`);
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) throw new Error(`PostgreSQL state read failed (${res.status}): ${await res.text()}`);
  const rows = await res.json() as R8StateRow[];
  return rows[0] || null;
}

export async function upsertR8State(row: R8StateRow): Promise<void> {
  if (!postgresRestConfigured()) return;
  const res = await fetch(endpoint('r8_state_documents?on_conflict=state_key'), {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify([{ ...row, updated_at: new Date().toISOString() }]),
  });
  if (!res.ok) throw new Error(`PostgreSQL state write failed (${res.status}): ${await res.text()}`);
}

export function postgresRestEnvironmentPresence() {
  return {
    postgrestUrlPresent: Boolean(process.env.POSTGREST_URL),
    postgrestServiceKeyPresent: Boolean(process.env.POSTGREST_SERVICE_KEY),
    supabaseUrlPresent: Boolean(process.env.SUPABASE_URL),
    supabaseServiceRoleKeyPresent: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  };
}
