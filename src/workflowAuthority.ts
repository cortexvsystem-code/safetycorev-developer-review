export const ADMINISTRATIVE_WORKFLOW_ROLES = [
  'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
] as const;
export const RECRUITING_WORKFLOW_ROLES = ['RECRUIT','RECRUITER','RECRUITING_MANAGER'] as const;
export const HR_WORKFLOW_ROLES = ['HR','HR_MANAGER'] as const;
export const SAFETY_WORKFLOW_ROLES = ['SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'] as const;
export const DQ_WORKFLOW_ROLES = ['DQ','DQ_PROCESSOR'] as const;
export const OPERATIONS_WORKFLOW_ROLES = ['OPERATIONS','OPERATIONS_MANAGER'] as const;
export const ORIENTATION_WORKFLOW_ROLES = ['ORIENTATION','ORIENTATION_COORDINATOR'] as const;

export const WORKFLOW_ACTIONS = [
  'BEGIN_RECRUITER_REVIEW',
  'RETURN_APPLICATION_FOR_CORRECTION',
  'UPDATE_APPLICATION_REVIEW_ISSUE',
  'INITIALIZE_SCREENING',
  'SEND_TO_SAFETY',
  'UPDATE_GENERAL_SCREENING',
  'UPDATE_GENERAL_HIRE_PREREQUISITE',
  'RECORD_GENERAL_EVIDENCE',
] as const;
export type WorkflowAction = typeof WORKFLOW_ACTIONS[number];

const RECRUIT_HR_SAFETY = [
  ...ADMINISTRATIVE_WORKFLOW_ROLES,
  ...RECRUITING_WORKFLOW_ROLES,
  ...HR_WORKFLOW_ROLES,
  ...SAFETY_WORKFLOW_ROLES,
] as const;
const GENERAL_SCREENING = [
  ...ADMINISTRATIVE_WORKFLOW_ROLES,
  ...SAFETY_WORKFLOW_ROLES,
  ...DQ_WORKFLOW_ROLES,
] as const;
const GENERAL_PREREQUISITE = [
  ...ADMINISTRATIVE_WORKFLOW_ROLES,
  ...SAFETY_WORKFLOW_ROLES,
  ...HR_WORKFLOW_ROLES,
  ...RECRUITING_WORKFLOW_ROLES,
  ...OPERATIONS_WORKFLOW_ROLES,
  ...ORIENTATION_WORKFLOW_ROLES,
  ...DQ_WORKFLOW_ROLES,
] as const;

const WORKFLOW_ROLE_MAP: Record<WorkflowAction, ReadonlySet<string>> = {
  BEGIN_RECRUITER_REVIEW: new Set(RECRUIT_HR_SAFETY),
  RETURN_APPLICATION_FOR_CORRECTION: new Set(RECRUIT_HR_SAFETY),
  UPDATE_APPLICATION_REVIEW_ISSUE: new Set(RECRUIT_HR_SAFETY),
  INITIALIZE_SCREENING: new Set(RECRUIT_HR_SAFETY),
  SEND_TO_SAFETY: new Set(RECRUIT_HR_SAFETY),
  UPDATE_GENERAL_SCREENING: new Set(GENERAL_SCREENING),
  UPDATE_GENERAL_HIRE_PREREQUISITE: new Set(GENERAL_PREREQUISITE),
  RECORD_GENERAL_EVIDENCE: new Set(GENERAL_SCREENING),
};

export function normalizeWorkflowRole(role: unknown): string {
  return String(role ?? '').trim().toUpperCase();
}

export function exactRoleAllowed(roles: readonly string[] | null | undefined, allowed: readonly string[]): boolean {
  const allowedSet = new Set(allowed.map(normalizeWorkflowRole));
  return (roles || []).some(role => allowedSet.has(normalizeWorkflowRole(role)));
}

export function workflowActionAllowed(roles: readonly string[] | null | undefined, action: WorkflowAction): boolean {
  const allowed = WORKFLOW_ROLE_MAP[action];
  if (!allowed) return false;
  return (roles || []).some(role => allowed.has(normalizeWorkflowRole(role)));
}

export function exactWorkflowRoles(action: WorkflowAction): readonly string[] {
  return [...WORKFLOW_ROLE_MAP[action]].sort();
}
