import { regulatedActionAllowed } from './regulatedAuthority.js';
import {
  ADMINISTRATIVE_WORKFLOW_ROLES,
  DQ_WORKFLOW_ROLES,
  HR_WORKFLOW_ROLES,
  OPERATIONS_WORKFLOW_ROLES,
  ORIENTATION_WORKFLOW_ROLES,
  RECRUITING_WORKFLOW_ROLES,
  SAFETY_WORKFLOW_ROLES,
  exactRoleAllowed,
  workflowActionAllowed,
} from './workflowAuthority.js';

export const PREREQUISITE_MUTATION_LANES = ['SOURCE_DERIVED','RESTRICTED_REGULATED','GENERAL'] as const;
export type PrerequisiteMutationLane = typeof PREREQUISITE_MUTATION_LANES[number];

export const SOURCE_DERIVED_PREREQUISITES = ['APPLICATION_FINAL','SAFETY_APPROVED'] as const;
export const RESTRICTED_REGULATED_PREREQUISITES = ['CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE'] as const;

const SOURCE_DERIVED = new Set<string>(SOURCE_DERIVED_PREREQUISITES);
const RESTRICTED_REGULATED = new Set<string>(RESTRICTED_REGULATED_PREREQUISITES);

export function normalizePrerequisiteCode(value: unknown): string {
  return String(value ?? '').trim().toUpperCase();
}

export function classifyPrerequisiteMutation(itemCode: unknown): PrerequisiteMutationLane {
  const code = normalizePrerequisiteCode(itemCode);
  if (SOURCE_DERIVED.has(code)) return 'SOURCE_DERIVED';
  if (RESTRICTED_REGULATED.has(code)) return 'RESTRICTED_REGULATED';
  return 'GENERAL';
}

export function prerequisiteAllowedRoles(itemCode: unknown): string[] {
  const code = normalizePrerequisiteCode(itemCode);
  const admin=[...ADMINISTRATIVE_WORKFLOW_ROLES];
  const safety=[...SAFETY_WORKFLOW_ROLES];
  const dq=[...DQ_WORKFLOW_ROLES];
  const hr=[...HR_WORKFLOW_ROLES];
  const recruit=[...RECRUITING_WORKFLOW_ROLES];
  const operations=[...OPERATIONS_WORKFLOW_ROLES];
  if (SOURCE_DERIVED.has(code)) return [];
  if (RESTRICTED_REGULATED.has(code)) return [...admin,...safety,...dq,'DER','DER_RESTRICTED'];
  if (['MEDICAL_CURRENT','MVR_REVIEW','CDL_CURRENT','ROAD_TEST','SAFETY_CONDITIONS','HOS_ELD_TRAINING','DVIR_TRAINING','ACCIDENT_TRAINING','DA_POLICY_ACK','FINAL_SAFETY_INTERVIEW'].includes(code)) return [...admin,...safety,...dq];
  if (code === 'PAYROLL_HR_HANDOFF') return [...admin,...hr];
  if (['DRIVER_APP_LOGIN','EQUIPMENT_PLANNING'].includes(code)) return [...admin,...operations];
  if (code === 'CARRIER_POLICIES') return [...admin,...safety,...hr];
  if (code === 'ORIENTATION_CHECKIN') return [...admin,...ORIENTATION_WORKFLOW_ROLES,...hr,...recruit,...safety];
  return [...admin,...safety,...hr,...recruit,...operations];
}

export function canUpdatePrerequisite(roles: readonly string[] | null | undefined, itemCode: unknown): boolean {
  const lane = classifyPrerequisiteMutation(itemCode);
  if (lane === 'SOURCE_DERIVED') return false;
  if (lane === 'RESTRICTED_REGULATED') return regulatedActionAllowed(roles, 'UPDATE_RESTRICTED_PREREQUISITE');
  return workflowActionAllowed(roles, 'UPDATE_GENERAL_HIRE_PREREQUISITE') && exactRoleAllowed(roles, prerequisiteAllowedRoles(itemCode));
}
