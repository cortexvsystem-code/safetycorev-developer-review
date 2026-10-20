import { postgresRestConfigured, postgresRestRequest } from './postgresRest.js';
import type { VerifiedFirebaseUser } from './firebaseToken.js';
import { ADMINISTRATIVE_WORKFLOW_ROLES, exactRoleAllowed } from '../src/workflowAuthority.js';
import { deriveCarrierApplicationProfile, type CarrierApplicationAddress, type CarrierApplicationAddressKind } from '../src/carrierApplicationProfileModel.js';

export type CarrierApplicationProfileRow = {
  carrier_id: string;
  physical_address_line1: string | null;
  physical_address_line2: string | null;
  physical_city: string | null;
  physical_state: string | null;
  physical_postal_code: string | null;
  mailing_same_as_physical: boolean;
  mailing_address_line1: string | null;
  mailing_address_line2: string | null;
  mailing_city: string | null;
  mailing_state: string | null;
  mailing_postal_code: string | null;
  phone: string | null;
  email: string | null;
  application_address_kind: CarrierApplicationAddressKind;
  updated_by_uid: string;
  created_at: string;
  updated_at: string;
};
export type CarrierIdentityRow = {
  carrier_id: string;
  tenant_id: string;
  legal_name: string;
  dba_name: string | null;
  usdot_number: string | null;
  mc_number: string | null;
  status: string;
};
export type CarrierApplicationProfileView = {
  carrier_id: string;
  legal_name: string;
  dba_name: string | null;
  usdot_number: string | null;
  mc_number: string | null;
  profile: CarrierApplicationProfileRow | null;
  applicationProfileComplete: boolean;
  applicationAddressComplete: boolean;
  missingApplicationProfileFields: string[];
  effectiveApplicationAddress: CarrierApplicationAddress | null;
};

type Membership = { tenant_id: string; carrier_id: string | null; role_code: string };
type StaffIdentity = { userId: string; memberships: Membership[] };

function fail(message: string, status = 400, code?: string): never {
  throw Object.assign(new Error(message), { status, code });
}
function configured() {
  if (!postgresRestConfigured()) fail('PostgreSQL is not configured', 503, 'POSTGRES_NOT_CONFIGURED');
}
function clean(value: unknown, max = 240) {
  const result = String(value ?? '').trim();
  if (result.length > max) fail(`Field exceeds ${max} characters`, 422, 'PROFILE_FIELD_TOO_LONG');
  return result;
}
function optional(value: unknown, max = 240) {
  const result = clean(value, max);
  return result || null;
}
function normalizedKind(value: unknown): CarrierApplicationAddressKind {
  const kind = String(value || 'PHYSICAL').trim().toUpperCase();
  if (kind !== 'PHYSICAL' && kind !== 'MAILING') fail('application_address_kind must be PHYSICAL or MAILING', 422, 'INVALID_APPLICATION_ADDRESS_KIND');
  return kind;
}
function normalizedBoolean(value: unknown, fallback = true) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  fail('mailing_same_as_physical must be boolean', 422, 'INVALID_MAILING_SAME_AS_PHYSICAL');
}
function validEmail(value: string | null) {
  return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
function validPhone(value: string | null) {
  return !value || /^[0-9+()\-.\s]{7,32}$/.test(value);
}
async function staffIdentity(actor: VerifiedFirebaseUser): Promise<StaffIdentity> {
  configured();
  const users = await postgresRestRequest<Array<{ user_id: string; status: string }>>(
    `platform_users?firebase_uid=eq.${encodeURIComponent(actor.uid)}&select=user_id,status&limit=1`
  );
  const user = users[0];
  if (!user || user.status !== 'ACTIVE') fail('Authenticated staff user is not provisioned', 403, 'STAFF_NOT_PROVISIONED');
  const memberships = await postgresRestRequest<Membership[]>(
    `carrier_memberships?user_id=eq.${encodeURIComponent(user.user_id)}&active=is.true&select=tenant_id,carrier_id,role_code`
  );
  return { userId: user.user_id, memberships };
}
function membershipAllowsCarrier(membership: Membership, carrier: CarrierIdentityRow) {
  return membership.carrier_id === carrier.carrier_id || (membership.carrier_id === null && membership.tenant_id === carrier.tenant_id);
}
function rolesForCarrier(identity: StaffIdentity, carrier: CarrierIdentityRow) {
  return identity.memberships.filter(m => membershipAllowsCarrier(m, carrier)).map(m => String(m.role_code || '').trim().toUpperCase());
}
async function canonicalCarrier(carrierId: string) {
  if (!carrierId) fail('carrierId is required', 400, 'CARRIER_ID_REQUIRED');
  const rows = await postgresRestRequest<CarrierIdentityRow[]>(
    `carriers?carrier_id=eq.${encodeURIComponent(carrierId)}&select=carrier_id,tenant_id,legal_name,dba_name,usdot_number,mc_number,status&limit=1`
  );
  if (!rows[0]) fail('Carrier not found', 404, 'CARRIER_NOT_FOUND');
  return rows[0];
}
async function profileRow(carrierId: string) {
  const rows = await postgresRestRequest<CarrierApplicationProfileRow[]>(
    `carrier_application_profiles?carrier_id=eq.${encodeURIComponent(carrierId)}&select=*&limit=1`
  );
  return rows[0] || null;
}
function view(carrier: CarrierIdentityRow, profile: CarrierApplicationProfileRow | null): CarrierApplicationProfileView {
  return {
    carrier_id: carrier.carrier_id,
    legal_name: carrier.legal_name,
    dba_name: carrier.dba_name,
    usdot_number: carrier.usdot_number,
    mc_number: carrier.mc_number,
    profile,
    ...deriveCarrierApplicationProfile(carrier, profile),
  };
}

export async function listAccessibleApplicationCarriers(actor: VerifiedFirebaseUser): Promise<CarrierApplicationProfileView[]> {
  const identity = await staffIdentity(actor);
  const carriers = await postgresRestRequest<CarrierIdentityRow[]>(
    'carriers?status=eq.ACTIVE&select=carrier_id,tenant_id,legal_name,dba_name,usdot_number,mc_number,status&order=legal_name.asc'
  );
  const accessible = carriers.filter(carrier => identity.memberships.some(m => membershipAllowsCarrier(m, carrier)));
  if (!accessible.length) return [];
  // Service-role query remains server-only. Filter before any response to avoid cross-carrier disclosure.
  const rows = await postgresRestRequest<CarrierApplicationProfileRow[]>('carrier_application_profiles?select=*');
  const byCarrier = new Map(rows.filter(row => accessible.some(c => c.carrier_id === row.carrier_id)).map(row => [row.carrier_id, row]));
  return accessible.map(carrier => view(carrier, byCarrier.get(carrier.carrier_id) || null));
}

export async function readCarrierApplicationProfile(actor: VerifiedFirebaseUser, carrierId: string): Promise<CarrierApplicationProfileView> {
  const identity = await staffIdentity(actor);
  const carrier = await canonicalCarrier(carrierId);
  if (!identity.memberships.some(m => membershipAllowsCarrier(m, carrier))) fail('User is not authorized for this carrier', 403, 'CARRIER_ACCESS_DENIED');
  return view(carrier, await profileRow(carrier.carrier_id));
}

export async function readCarrierApplicationProfileForEnvelope(carrierId: string): Promise<CarrierApplicationProfileView> {
  configured();
  const carrier = await canonicalCarrier(carrierId);
  return view(carrier, await profileRow(carrier.carrier_id));
}

export async function attachCarrierApplicationProfile<T extends Record<string, any>>(envelope: T): Promise<T> {
  const carrierId = String(envelope?.application?.carrier_id || envelope?.carrier?.carrier_id || '');
  if (!carrierId) return envelope;
  const canonical = await readCarrierApplicationProfileForEnvelope(carrierId);
  return {
    ...envelope,
    carrier: {
      ...(envelope.carrier || {}),
      carrier_id: canonical.carrier_id,
      legal_name: canonical.legal_name,
      dba_name: canonical.dba_name,
      usdot_number: canonical.usdot_number,
      mc_number: canonical.mc_number,
      applicationProfile: canonical.profile,
      applicationProfileComplete: canonical.applicationProfileComplete,
      applicationAddressComplete: canonical.applicationAddressComplete,
      missingApplicationProfileFields: canonical.missingApplicationProfileFields,
      effectiveApplicationAddress: canonical.effectiveApplicationAddress,
    },
  };
}

export async function upsertCarrierApplicationProfile(actor: VerifiedFirebaseUser, carrierId: string, input: Record<string, unknown>, requestId: string): Promise<CarrierApplicationProfileView> {
  const identity = await staffIdentity(actor);
  const carrier = await canonicalCarrier(carrierId);
  const roles = rolesForCarrier(identity, carrier);
  if (!roles.length) fail('User is not authorized for this carrier', 403, 'CARRIER_ACCESS_DENIED');
  if (!exactRoleAllowed(roles, ADMINISTRATIVE_WORKFLOW_ROLES)) fail('Carrier application profile update requires administrative authority', 403, 'CARRIER_PROFILE_ADMIN_REQUIRED');

  const email = optional(input.email, 320);
  const phone = optional(input.phone, 32);
  if (!validEmail(email)) fail('email is invalid', 422, 'INVALID_PROFILE_EMAIL');
  if (!validPhone(phone)) fail('phone is invalid', 422, 'INVALID_PROFILE_PHONE');
  const existing = await profileRow(carrier.carrier_id);
  const next = {
    carrier_id: carrier.carrier_id,
    physical_address_line1: optional(input.physical_address_line1, 240),
    physical_address_line2: optional(input.physical_address_line2, 240),
    physical_city: optional(input.physical_city, 120),
    physical_state: optional(input.physical_state, 64),
    physical_postal_code: optional(input.physical_postal_code, 24),
    mailing_same_as_physical: normalizedBoolean(input.mailing_same_as_physical, true),
    mailing_address_line1: optional(input.mailing_address_line1, 240),
    mailing_address_line2: optional(input.mailing_address_line2, 240),
    mailing_city: optional(input.mailing_city, 120),
    mailing_state: optional(input.mailing_state, 64),
    mailing_postal_code: optional(input.mailing_postal_code, 24),
    phone,
    email,
    application_address_kind: normalizedKind(input.application_address_kind),
    updated_by_uid: actor.uid,
    updated_at: new Date().toISOString(),
  };
  const savedRows = await postgresRestRequest<CarrierApplicationProfileRow[]>('carrier_application_profiles?on_conflict=carrier_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: [next],
  });
  const saved = savedRows?.[0] || await profileRow(carrier.carrier_id);
  if (!saved) fail('Carrier application profile write did not return a record', 500, 'CARRIER_PROFILE_WRITE_FAILED');
  await postgresRestRequest('immutable_audit_log', {
    method: 'POST',
    prefer: 'return=minimal',
    body: [{
      tenant_id: carrier.tenant_id,
      carrier_id: carrier.carrier_id,
      actor_user_id: identity.userId,
      action: existing ? 'CARRIER_APPLICATION_PROFILE_UPDATED' : 'CARRIER_APPLICATION_PROFILE_CREATED',
      entity_type: 'CARRIER_APPLICATION_PROFILE',
      entity_id: carrier.carrier_id,
      before_value: existing,
      after_value: saved,
      request_id: requestId || null,
    }],
  });
  return view(carrier, saved);
}
