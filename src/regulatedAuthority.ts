export const REGULATED_ACTIONS = [
  'RECORD_RESTRICTED_EVIDENCE',
  'UPDATE_RESTRICTED_PREREQUISITE',
  'AUTHORIZE_DISPATCH_RELEASE',
  'RECORD_SAFETY_DECISION',
] as const;
export type RegulatedAction = typeof REGULATED_ACTIONS[number];

const ADMINISTRATIVE_EXACT_ROLES = [
  'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
] as const;

const SAFETY_DQ_DER_EXACT_ROLES = [
  'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR','DER','DER_RESTRICTED',
] as const;

const REGULATED_ROLE_MAP: Record<RegulatedAction, ReadonlySet<string>> = {
  RECORD_RESTRICTED_EVIDENCE: new Set([...ADMINISTRATIVE_EXACT_ROLES, ...SAFETY_DQ_DER_EXACT_ROLES]),
  UPDATE_RESTRICTED_PREREQUISITE: new Set([...ADMINISTRATIVE_EXACT_ROLES, ...SAFETY_DQ_DER_EXACT_ROLES]),
  AUTHORIZE_DISPATCH_RELEASE: new Set([...ADMINISTRATIVE_EXACT_ROLES, ...SAFETY_DQ_DER_EXACT_ROLES]),
  RECORD_SAFETY_DECISION: new Set([...ADMINISTRATIVE_EXACT_ROLES, 'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER']),
};

export function regulatedActionAllowed(roles: readonly string[] | null | undefined, action: RegulatedAction): boolean {
  const allowed = REGULATED_ROLE_MAP[action];
  if (!allowed) return false;
  return (roles || []).some(role => allowed.has(String(role || '').trim().toUpperCase()));
}

export function exactRegulatedRoles(action: RegulatedAction): readonly string[] {
  return [...REGULATED_ROLE_MAP[action]].sort();
}
