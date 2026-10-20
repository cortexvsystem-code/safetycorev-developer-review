import { assertCarrierAccess, postgresRestConfigured, postgresRestRequest } from './postgresRest.js';
import type { VerifiedFirebaseUser } from './firebaseToken.js';
import { HIRING_STAGES, SAFETY_DECISIONS, evaluateDispatchEligibility, isHardFederalDispatchGate, type HiringStage, type HiringWorkItem, type SafetyDecisionCode } from '../src/hiringVertical.js';
import { expectedEvidenceTypes, isRestrictedDaEvidenceType, isRestrictedDaRequirement, requiresCanonicalEvidenceForCompletion, validateComplianceEvidenceBinding, type ComplianceEvidenceRecord } from '../src/complianceEvidence.js';
import { normalizeCanonicalOptionalDate } from '../src/canonicalDate.js';
import { regulatedActionAllowed, type RegulatedAction } from '../src/regulatedAuthority.js';
import { exactRoleAllowed, workflowActionAllowed, type WorkflowAction } from '../src/workflowAuthority.js';
import { canUpdatePrerequisite, classifyPrerequisiteMutation, prerequisiteAllowedRoles } from '../src/prerequisiteMutationBoundary.js';
import { validateSafetyHandoff } from '../src/waveCCorrection01.js';

function fail(message: string, status = 400, code?: string): never { throw Object.assign(new Error(message), { status, code }); }
function configured() { if (!postgresRestConfigured()) fail('PostgreSQL is not configured', 503, 'POSTGRES_NOT_CONFIGURED'); }
function text(value: unknown) { return String(value ?? '').trim(); }
function safeJson(value: unknown) { return value && typeof value === 'object' ? value : {}; }

type StaffContext = { userId: string; roles: string[]; uid: string };
async function staffContext(actor: VerifiedFirebaseUser, carrierId: string): Promise<StaffContext> {
  configured();
  if (!carrierId) fail('carrierId is required');
  await assertCarrierAccess(actor.uid, carrierId);
  const users = await postgresRestRequest<Array<{ user_id: string }>>(`platform_users?firebase_uid=eq.${encodeURIComponent(actor.uid)}&select=user_id&limit=1`);
  if (!users[0]) fail('Authenticated staff user is not provisioned', 403, 'STAFF_NOT_PROVISIONED');
  const memberships = await postgresRestRequest<Array<{ role_code: string }>>(`carrier_memberships?user_id=eq.${encodeURIComponent(users[0].user_id)}&active=is.true&or=(carrier_id.eq.${encodeURIComponent(carrierId)},carrier_id.is.null)&select=role_code`);
  return { userId: users[0].user_id, roles: memberships.map(m => String(m.role_code || '').toUpperCase()), uid: actor.uid };
}
function requireWorkflowAuthority(context: StaffContext, action: WorkflowAction, operation: string) {
  if (!workflowActionAllowed(context.roles, action)) fail(`${operation} requires explicit SAFE-STEP 06A workflow authority`, 403, 'WORKFLOW_AUTHORITY_REQUIRED');
}
function requireExactRole(context: StaffContext, allowed: readonly string[], operation: string) {
  if (!exactRoleAllowed(context.roles, allowed)) fail(`${operation} requires an explicitly authorized role`, 403, 'WORKFLOW_AUTHORITY_REQUIRED');
}
function requireRegulatedAuthority(context: StaffContext, action: RegulatedAction, operation: string) {
  if (!regulatedActionAllowed(context.roles, action)) fail(`${operation} requires explicit regulated authority`, 403, 'REGULATED_AUTHORITY_REQUIRED');
}
type HiringStaffAction = 'CREATE_CONDITIONAL_OFFER'|'COMMIT_HIRE';
const HIRING_STAFF_ACTION_ROLES: Record<HiringStaffAction,ReadonlySet<string>> = {
  CREATE_CONDITIONAL_OFFER:new Set(['PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER','RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER']),
  COMMIT_HIRE:new Set(['PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER','RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER']),
};
function hiringStaffActionAllowed(context:StaffContext,action:HiringStaffAction){const allowed=HIRING_STAFF_ACTION_ROLES[action];return context.roles.some(role=>allowed.has(String(role||'').trim().toUpperCase()));}
function requireHiringStaffAuthority(context:StaffContext,action:HiringStaffAction,operation:string){if(!hiringStaffActionAllowed(context,action))fail(`${operation} requires exact Recruiter/HR authority`,403,'HIRING_AUTHORITY_REQUIRED');}
async function cycleRow(cycleId: string) {
  const rows = await postgresRestRequest<any[]>(`hiring_cycles?hiring_cycle_id=eq.${encodeURIComponent(cycleId)}&select=*&limit=1`);
  if (!rows[0]) fail('Hiring cycle not found', 404, 'HIRING_CYCLE_NOT_FOUND');
  return rows[0];
}
async function applicationRow(applicationId: string) {
  const rows = await postgresRestRequest<any[]>(`applications?application_id=eq.${encodeURIComponent(applicationId)}&select=*&limit=1`);
  if (!rows[0]) fail('Application not found', 404, 'APPLICATION_NOT_FOUND');
  return rows[0];
}
async function screeningRow(itemId: string) {
  const rows = await postgresRestRequest<any[]>(`screening_work_items?screening_work_item_id=eq.${encodeURIComponent(itemId)}&select=*&limit=1`);
  if (!rows[0]) fail('Screening item not found', 404, 'SCREENING_ITEM_NOT_FOUND');
  return rows[0];
}
async function offerRow(offerId: string) {
  const rows = await postgresRestRequest<any[]>(`conditional_offers?offer_id=eq.${encodeURIComponent(offerId)}&select=*&limit=1`);
  if (!rows[0]) fail('Conditional offer not found', 404, 'OFFER_NOT_FOUND');
  return rows[0];
}
async function prerequisiteRow(itemId: string) {
  const rows = await postgresRestRequest<any[]>(`hire_prerequisites?hire_prerequisite_id=eq.${encodeURIComponent(itemId)}&select=*&limit=1`);
  if (!rows[0]) fail('Hire prerequisite not found', 404, 'HIRE_PREREQUISITE_NOT_FOUND');
  return rows[0];
}

type EvidenceRow = {
  evidence_id: string; tenant_id: string; carrier_id: string; driver_id: string; application_id: string | null; hiring_cycle_id: string | null;
  evidence_type: string; source_kind: 'DOCUMENT'|'MANUAL_AUTHORITY'|'PROVIDER'; source_reference: string; observed_at: string;
  status: 'VERIFIED'|'REJECTED'|'REVOKED'|'SUPERSEDED'; recorded_by: string; verified_by: string | null; verified_at: string | null; metadata: Record<string,unknown> | null;
};
function canonicalEvidence(row: EvidenceRow): ComplianceEvidenceRecord {
  return { evidenceId:row.evidence_id, tenantId:row.tenant_id, carrierId:row.carrier_id, driverId:row.driver_id, applicationId:row.application_id,
    hiringCycleId:row.hiring_cycle_id, evidenceType:row.evidence_type, sourceKind:row.source_kind, sourceReference:row.source_reference,
    observedAt:row.observed_at, status:row.status, recordedBy:row.recorded_by, verifiedBy:row.verified_by, verifiedAt:row.verified_at, metadata:row.metadata || {} };
}
function validUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
async function evidenceRow(evidenceId: string) {
  if (!validUuid(evidenceId)) fail('Evidence reference must identify a canonical evidence record', 422, 'INVALID_EVIDENCE_REFERENCE');
  const rows = await postgresRestRequest<EvidenceRow[]>(`hiring_compliance_evidence_records?evidence_id=eq.${encodeURIComponent(evidenceId)}&select=*&limit=1`);
  if (!rows[0]) fail('Evidence reference does not resolve to a canonical evidence record', 422, 'INVALID_EVIDENCE_REFERENCE');
  return rows[0];
}
async function requireBoundEvidence(evidenceId: string, cycle: any, requirementCode: string) {
  const record = canonicalEvidence(await evidenceRow(evidenceId));
  const checked = validateComplianceEvidenceBinding(record, { carrierId:cycle.carrier_id, driverId:cycle.driver_id, applicationId:cycle.application_id, hiringCycleId:cycle.hiring_cycle_id, requirementCode });
  if (!checked.ok) fail(checked.message, checked.code === 'EVIDENCE_CARRIER_MISMATCH' ? 403 : 422, checked.code);
  return record;
}

export async function ensureHiringCycle(actor: VerifiedFirebaseUser, carrierId: string, applicationId: string) {
  const context = await staffContext(actor, carrierId);
  const app = await applicationRow(applicationId);
  if (app.carrier_id !== carrierId) fail('Application is outside authorized carrier', 403, 'WRONG_CARRIER');
  const result = await postgresRestRequest<any>('rpc/ensure_hiring_cycle_v1', { method: 'POST', body: { p_application_id: applicationId, p_actor_id: context.userId } });
  return Array.isArray(result) ? result[0] : result;
}

export async function readHiringWorkspace(actor: VerifiedFirebaseUser, carrierId: string, driverId: string, applicationId: string) {
  const context = await staffContext(actor, carrierId);
  const app = await applicationRow(applicationId);
  if (app.carrier_id !== carrierId || app.driver_id !== driverId) fail('Hiring workspace identity binding mismatch', 403, 'HIRING_BINDING_MISMATCH');
  await postgresRestRequest('rpc/ensure_hiring_cycle_v1', { method: 'POST', body: { p_application_id: applicationId, p_actor_id: context.userId } });
  const cycles = await postgresRestRequest<any[]>(`hiring_cycles?application_id=eq.${encodeURIComponent(applicationId)}&carrier_id=eq.${encodeURIComponent(carrierId)}&driver_id=eq.${encodeURIComponent(driverId)}&select=*&limit=1`);
  const cycle = cycles[0]; if (!cycle) fail('Hiring cycle not found', 404, 'HIRING_CYCLE_NOT_FOUND');
  const [driver, lead, screenings, decisions, offers, prerequisites, issues, timeline, communications, episodes, applicationHistory, submissions, offerConfig, evidenceRows, dispatchReleases] = await Promise.all([
    postgresRestRequest<any[]>(`drivers?driver_id=eq.${encodeURIComponent(driverId)}&select=driver_id,legal_first_name,legal_last_name,phone,email,cdl_number,cdl_state,lifecycle_status,date_of_birth,residence_city,residence_state&limit=1`).then(r => r[0] || null),
    postgresRestRequest<any[]>(`recruiting_leads?application_id=eq.${encodeURIComponent(applicationId)}&select=*&order=updated_at.desc&limit=1`).then(r => r[0] || null),
    postgresRestRequest<any[]>(`screening_work_items?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&select=*&order=item_code.asc`),
    postgresRestRequest<any[]>(`safety_decisions?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&select=*&order=decided_at.desc&limit=10`),
    postgresRestRequest<any[]>(`conditional_offers?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&select=*&order=updated_at.desc&limit=5`),
    postgresRestRequest<any[]>(`hire_prerequisites?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&select=*&order=item_code.asc`),
    postgresRestRequest<any[]>(`application_review_issues?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&select=*&order=created_at.desc&limit=100`),
    postgresRestRequest<any[]>(`workflow_events?carrier_id=eq.${encodeURIComponent(carrierId)}&or=(and(entity_type.eq.HIRING_CYCLE,entity_id.eq.${encodeURIComponent(cycle.hiring_cycle_id)}),and(entity_type.eq.APPLICATION,entity_id.eq.${encodeURIComponent(applicationId)}),and(entity_type.eq.DRIVER,entity_id.eq.${encodeURIComponent(driverId)}))&select=*&order=created_at.desc&limit=150`),
    postgresRestRequest<any[]>(`communication_requests?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&select=*&order=requested_at.desc&limit=50`),
    postgresRestRequest<any[]>(`driver_employment_episodes?carrier_id=eq.${encodeURIComponent(carrierId)}&driver_id=eq.${encodeURIComponent(driverId)}&select=*&order=episode_number.desc`),
    postgresRestRequest<any[]>(`applications?carrier_id=eq.${encodeURIComponent(carrierId)}&driver_id=eq.${encodeURIComponent(driverId)}&select=application_id,status,current_version,submitted_at,created_at,updated_at&order=created_at.desc`),
    postgresRestRequest<any[]>(`application_submissions?application_id=eq.${encodeURIComponent(applicationId)}&select=application_submission_id,application_version_id,submission_number,signer_name,signed_at,signature_method,certification_version,content_hash,submitted_at&order=submission_number.desc`),
    postgresRestRequest<any[]>(`carrier_hiring_offer_configs?carrier_id=eq.${encodeURIComponent(carrierId)}&select=worker_classifications,pay_plan_summaries,version&limit=1`).then(r => r[0] || null),
    postgresRestRequest<EvidenceRow[]>(`hiring_compliance_evidence_records?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&status=eq.VERIFIED&select=*&order=observed_at.desc&limit=200`),
    postgresRestRequest<any[]>(`hiring_dispatch_releases?hiring_cycle_id=eq.${encodeURIComponent(cycle.hiring_cycle_id)}&status=eq.AUTHORIZED&select=dispatch_release_id,authorized_by,authorized_at&order=authorized_at.desc&limit=1`),
  ]);
  const mayReadRestrictedDa = regulatedActionAllowed(context.roles, 'RECORD_RESTRICTED_EVIDENCE');
  const screeningsWithAuthority = screenings.map((item:any)=>isRestrictedDaRequirement(item.item_code)&&!mayReadRestrictedDa?{...item,source_reference:null,evidence_reference:null,restricted_detail:true}:item);
  const prerequisitesWithAuthority = prerequisites.map((item: any) => ({ ...item, source_reference: isRestrictedDaRequirement(item.item_code) && !mayReadRestrictedDa ? null : item.source_reference, evidence_reference: isRestrictedDaRequirement(item.item_code) && !mayReadRestrictedDa ? null : item.evidence_reference, restricted_detail: isRestrictedDaRequirement(item.item_code) && !mayReadRestrictedDa, can_update: canUpdatePrerequisite(context.roles, item.item_code), required_roles: prerequisiteAllowedRoles(item.item_code) }));
  const evidenceRecords = evidenceRows.map(canonicalEvidence).map(record => isRestrictedDaEvidenceType(record.evidenceType) && !mayReadRestrictedDa ? { ...record, sourceReference:'RESTRICTED', metadata:{} } : record);
  const dispatchItems: HiringWorkItem[] = prerequisites.map((item:any)=>({ code:item.item_code, label:item.label, status:item.status, ownerRole:item.owner_role, providerState:item.provider_state, requiredForHire:Boolean(item.required_for_hire), requiredForDispatch:Boolean(item.required_for_dispatch), sourceReference:item.source_reference, evidenceReference:item.evidence_reference }));
  const latestRelease = dispatchReleases[0];
  const dispatchDecision = evaluateDispatchEligibility({ workItems:dispatchItems, driverId, carrierId, sourceVersions:Object.fromEntries(prerequisites.map((item:any)=>[item.item_code,String(item.updated_at||'')])), authorizedRelease:latestRelease?{authorized:true,actorId:String(latestRelease.authorized_by||''),transactionId:String(latestRelease.dispatch_release_id||''),releasedAt:String(latestRelease.authorized_at||'')}:undefined });
  let offerVersions: any[] = [];
  if (offers[0]) offerVersions = await postgresRestRequest<any[]>(`conditional_offer_versions?offer_id=eq.${encodeURIComponent(offers[0].offer_id)}&select=*&order=version_number.desc`);
  const capabilities = {
    canRecruiterReview: workflowActionAllowed(context.roles, 'BEGIN_RECRUITER_REVIEW'),
    canInitializeScreening: workflowActionAllowed(context.roles, 'INITIALIZE_SCREENING'),
    canUpdateScreening: workflowActionAllowed(context.roles, 'UPDATE_GENERAL_SCREENING') || regulatedActionAllowed(context.roles, 'UPDATE_RESTRICTED_PREREQUISITE'),
    canSendToSafety: workflowActionAllowed(context.roles, 'SEND_TO_SAFETY'),
    canRecordSafetyDecision: regulatedActionAllowed(context.roles, 'RECORD_SAFETY_DECISION'),
    canCreateOffer: hiringStaffActionAllowed(context,'CREATE_CONDITIONAL_OFFER'),
    canUpdateGeneralPrerequisite: workflowActionAllowed(context.roles, 'UPDATE_GENERAL_HIRE_PREREQUISITE'),
    canUpdateRestrictedPrerequisite: regulatedActionAllowed(context.roles, 'UPDATE_RESTRICTED_PREREQUISITE'),
    canCommitHire: hiringStaffActionAllowed(context,'COMMIT_HIRE'),
    canAuthorizeDispatchRelease: regulatedActionAllowed(context.roles, 'AUTHORIZE_DISPATCH_RELEASE'),
    canRecordGeneralEvidence: workflowActionAllowed(context.roles, 'RECORD_GENERAL_EVIDENCE'),
    canRecordRestrictedEvidence: regulatedActionAllowed(context.roles, 'RECORD_RESTRICTED_EVIDENCE'),
  };
  return { cycle, application: app, driver, lead, screenings:screeningsWithAuthority, safetyDecisions: decisions, offers, offerVersions, prerequisites: prerequisitesWithAuthority, evidenceRecords, dispatchDecision, dispatchReleases, reviewIssues: issues, timeline, communications, employmentEpisodes: episodes, applicationHistory, submissions, offerConfig, capabilities };
}

export async function listHiringCommand(actor: VerifiedFirebaseUser, carrierId: string, page = 1, pageSize = 100) {
  const context = await staffContext(actor, carrierId);
  await postgresRestRequest('rpc/refresh_hiring_automation_tasks_v1', { method: 'POST', body: { p_carrier_id: carrierId, p_actor_id: context.userId } });
  const rows = await postgresRestRequest<any[]>('rpc/list_hiring_command_v1', { method: 'POST', body: { p_carrier_id: carrierId, p_page: Math.max(1, Math.floor(page)), p_page_size: Math.max(1, Math.min(250, Math.floor(pageSize))) } });
  return { items: rows, page, pageSize, total: Number(rows[0]?.total_count || 0), hasMore: page * pageSize < Number(rows[0]?.total_count || 0) };
}

export async function transitionHiringStage(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, expectedVersion: number, toStage: string, reason = '') {
  const context = await staffContext(actor, carrierId);
  if (!HIRING_STAGES.includes(toStage as HiringStage)) fail('Invalid hiring stage', 400, 'INVALID_HIRING_STAGE');
  const manualTargets = new Set(['CONTACTED','PREQUALIFIED','WITHDRAWN','NO_RESPONSE','DECLINED','DUPLICATE_RESOLVED','POSITION_CLOSED']);
  if (!manualTargets.has(toStage)) fail('Consequential hiring stages require their dedicated server transaction', 403, 'DEDICATED_TRANSACTION_REQUIRED');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Hiring cycle is outside authorized carrier', 403, 'WRONG_CARRIER');
  const result = await postgresRestRequest<any[]>('rpc/transition_hiring_cycle_v1', { method: 'POST', body: { p_hiring_cycle_id: cycleId, p_expected_version: expectedVersion, p_to_stage: toStage, p_actor_id: context.userId, p_reason: reason } });
  return result[0];
}

export async function beginRecruiterReview(actor: VerifiedFirebaseUser, carrierId: string, applicationId: string) {
  const context = await staffContext(actor, carrierId); requireWorkflowAuthority(context, 'BEGIN_RECRUITER_REVIEW', 'Recruiter review');
  const app = await applicationRow(applicationId); if (app.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  return postgresRestRequest<any>('rpc/begin_recruiter_review_v1', { method: 'POST', body: { p_application_id: applicationId, p_actor_id: context.userId } });
}

export async function returnApplicationForCorrection(actor: VerifiedFirebaseUser, carrierId: string, applicationId: string, issues: unknown) {
  const context = await staffContext(actor, carrierId); requireWorkflowAuthority(context, 'RETURN_APPLICATION_FOR_CORRECTION', 'Return for correction');
  const app = await applicationRow(applicationId); if (app.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  if (!Array.isArray(issues) || !issues.length) fail('At least one specific correction issue is required', 400, 'CORRECTION_ISSUE_REQUIRED');
  await postgresRestRequest<any>('rpc/return_application_for_correction_v1', { method: 'POST', body: { p_application_id: applicationId, p_actor_id: context.userId, p_issues: issues } });
  return readHiringWorkspace(actor, carrierId, app.driver_id, applicationId);
}

export async function updateApplicationReviewIssue(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, applicationId: string, issueId: string, reviewedRevision: number, status: string, detail = '') {
  const context = await staffContext(actor, carrierId); requireWorkflowAuthority(context, 'UPDATE_APPLICATION_REVIEW_ISSUE', 'Application review issue update');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId || cycle.application_id !== applicationId) fail('Application review issue binding mismatch', 403, 'HIRING_BINDING_MISMATCH');
  try {
    await postgresRestRequest('rpc/update_application_review_issue_v2', { method: 'POST', body: {
      p_carrier_id: carrierId,
      p_hiring_cycle_id: cycleId,
      p_application_id: applicationId,
      p_application_review_issue_id: issueId,
      p_reviewed_version: reviewedRevision,
      p_status: text(status).toUpperCase(),
      p_actor_id: context.userId,
      p_detail: text(detail) || 'Reviewed current canonical Application version',
    } });
  } catch (error: any) {
    if (String(error?.message || '').includes('current canonical Application revision')) fail('Recruiter must review the current canonical Application revision before resolving this issue',409,'STALE_REVIEW_REVISION');
    throw error;
  }
  return readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id);
}

export async function initializeScreening(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string) {
  const context = await staffContext(actor, carrierId); requireWorkflowAuthority(context, 'INITIALIZE_SCREENING', 'Screening initialization');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  await postgresRestRequest('rpc/initialize_screening_work_v1', { method: 'POST', body: { p_hiring_cycle_id: cycleId, p_actor_id: context.userId } });
  return readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id);
}

export async function updateScreeningItem(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, itemId: string, status: string, sourceReference?: string, evidenceReference?: string) {
  const context = await staffContext(actor, carrierId);
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  const item = await screeningRow(itemId);
  if (isRestrictedDaRequirement(item.item_code)) requireRegulatedAuthority(context, 'UPDATE_RESTRICTED_PREREQUISITE', 'Restricted screening work update');
  else requireWorkflowAuthority(context, 'UPDATE_GENERAL_SCREENING', 'Screening work update');
  if (item.hiring_cycle_id !== cycleId || item.carrier_id !== carrierId || item.application_id !== cycle.application_id || item.driver_id !== cycle.driver_id) fail('Screening item binding mismatch', 403, 'HIRING_BINDING_MISMATCH');
  const normalizedStatus = text(status).toUpperCase();
  if (isRestrictedDaRequirement(item.item_code) && normalizedStatus === 'NOT_REQUIRED') fail('Federal Dispatch screening gate cannot be made not-required by carrier policy', 422, 'FEDERAL_DISPATCH_GATE_NOT_WAIVABLE');
  if (!['PENDING','SOURCE_PENDING','AWAITING_EXTERNAL','COMPLETE','BLOCKED','NOT_REQUIRED'].includes(normalizedStatus)) fail('Invalid screening status', 400, 'INVALID_SCREENING_STATUS');
  let authoritativeSource = text(sourceReference);
  if (normalizedStatus === 'COMPLETE' && requiresCanonicalEvidenceForCompletion({ providerState:item.provider_state, requirementCode:item.item_code })) {
    const evidence = await requireBoundEvidence(text(evidenceReference), cycle, item.item_code); authoritativeSource = evidence.sourceReference;
  }
  await postgresRestRequest('rpc/update_screening_work_item_v1', { method: 'POST', body: { p_screening_work_item_id: itemId, p_status: normalizedStatus, p_actor_id: context.userId, p_source_reference: authoritativeSource || null, p_evidence_reference: text(evidenceReference) || null } });
  return readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id);
}

export async function sendToSafety(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string) {
  const context = await staffContext(actor, carrierId); requireWorkflowAuthority(context, 'SEND_TO_SAFETY', 'Safety handoff');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  if (String(cycle.stage || '').toUpperCase() !== 'SCREENING') fail('Launch and complete Screening before sending this Hiring Cycle to Safety', 409, 'SCREENING_STAGE_REQUIRED');
  const screening = await postgresRestRequest<Array<{item_code:string}>>(`screening_work_items?hiring_cycle_id=eq.${encodeURIComponent(cycleId)}&select=item_code`);
  const handoff = validateSafetyHandoff(cycle.stage, screening);
  if (handoff.ok === false) fail(`Canonical Screening ledger is incomplete. Missing: ${handoff.missingCodes.join(', ')}`, 422, handoff.errorCode);
  await postgresRestRequest('rpc/send_to_safety_v1', { method: 'POST', body: { p_hiring_cycle_id: cycleId, p_actor_id: context.userId } });
  return readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id);
}

export async function recordSafetyDecision(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, input: any) {
  const context = await staffContext(actor, carrierId); requireRegulatedAuthority(context, 'RECORD_SAFETY_DECISION', 'Safety decision');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  const decision = text(input?.decision).toUpperCase() as SafetyDecisionCode;
  if (!SAFETY_DECISIONS.includes(decision) || decision === 'NOT_REVIEWED') fail('Invalid Safety decision', 400, 'INVALID_SAFETY_DECISION');
  if (!text(input?.reason)) fail('Safety decision reason is required');
  if (decision === 'APPROVED_WITH_CONDITIONS' && !text(input?.conditions)) fail('APPROVED_WITH_CONDITIONS requires explicit tracked conditions',422,'SAFETY_CONDITIONS_REQUIRED');
  await postgresRestRequest('rpc/record_safety_decision_v1', { method: 'POST', body: { p_hiring_cycle_id: cycleId, p_decision: decision, p_reason: text(input.reason), p_conditions: text(input.conditions), p_evidence_refs: Array.isArray(input.evidenceRefs) ? input.evidenceRefs : [], p_actor_id: context.userId } });
  return readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id);
}

export async function createConditionalOffer(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, input: any) {
  const context = await staffContext(actor, carrierId); requireHiringStaffAuthority(context,'CREATE_CONDITIONAL_OFFER','Conditional offer');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  if (cycle.stage !== 'OFFER_PENDING') fail('Offer versions can only be created while the hiring cycle is OFFER_PENDING. Accepted/declined offers are immutable in this vertical.', 409, 'OFFER_CYCLE_NOT_PENDING');
  const terms = safeJson(input?.terms);
  const required = ['position','terminal','targetStartDate','workerClassification','payPlanSummary','teamSolo','routeRegion','homeTimeSummary','contingencies','signerName'];
  const missing = required.filter(k => !text((terms as any)[k])); if (missing.length) fail(`Offer terms missing: ${missing.join(', ')}`, 400, 'OFFER_TERMS_INCOMPLETE');
  const configRows = await postgresRestRequest<any[]>(`carrier_hiring_offer_configs?carrier_id=eq.${encodeURIComponent(carrierId)}&select=worker_classifications,pay_plan_summaries,version&limit=1`);
  const config = configRows[0]; if (!config) fail('Carrier-approved hiring offer configuration is not available', 409, 'OFFER_CONFIG_REQUIRED');
  const classifications = Array.isArray(config.worker_classifications) ? config.worker_classifications.map(String) : [];
  const payPlans = Array.isArray(config.pay_plan_summaries) ? config.pay_plan_summaries.map(String) : [];
  if (!classifications.includes(text((terms as any).workerClassification))) fail('Worker classification is not carrier-approved', 422, 'CLASSIFICATION_NOT_APPROVED');
  if (!payPlans.includes(text((terms as any).payPlanSummary))) fail('Pay plan summary is not carrier-approved', 422, 'PAY_PLAN_NOT_APPROVED');
  const result = await postgresRestRequest<any[]>('rpc/create_conditional_offer_version_v1', { method: 'POST', body: { p_hiring_cycle_id: cycleId, p_terms: terms, p_expiration_at: input?.expirationAt || null, p_actor_id: context.userId } });
  return { offer: result[0], workspace: await readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id) };
}


export async function updateHirePrerequisite(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, itemId: string, input: any) {
  const context = await staffContext(actor, carrierId);
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  const item = await prerequisiteRow(itemId);
  if (item.hiring_cycle_id !== cycleId || item.carrier_id !== carrierId) fail('Hire prerequisite binding mismatch', 403, 'HIRING_BINDING_MISMATCH');
  const mutationLane = classifyPrerequisiteMutation(item.item_code);
  if (mutationLane === 'SOURCE_DERIVED') fail(`${item.item_code} is source-derived and cannot be changed through the generic prerequisite mutation path`, 409, 'SOURCE_DERIVED_PREREQUISITE_READ_ONLY');
  if (mutationLane === 'RESTRICTED_REGULATED') {
    requireRegulatedAuthority(context, 'UPDATE_RESTRICTED_PREREQUISITE', `${item.item_code} authoritative completion`);
  } else {
    requireWorkflowAuthority(context, 'UPDATE_GENERAL_HIRE_PREREQUISITE', 'Hire prerequisite update');
    requireExactRole(context, prerequisiteAllowedRoles(item.item_code), `${item.item_code} authoritative completion`);
  }
  const normalizedStatus = text(input.status).toUpperCase();
  if (isHardFederalDispatchGate(item.item_code) && ['WAIVED_BY_AUTHORIZED_POLICY','NOT_REQUIRED'].includes(normalizedStatus)) fail('Federal Dispatch gate cannot be waived or made not-required by carrier policy', 422, 'FEDERAL_DISPATCH_GATE_NOT_WAIVABLE');
  const sourceReference = text(input.sourceReference);
  const waiverReason = text(input.waiverReason);
  if (!['PENDING','SOURCE_PENDING','AWAITING_EXTERNAL','COMPLETE','BLOCKED','WAIVED_BY_AUTHORIZED_POLICY'].includes(normalizedStatus)) fail('Prerequisite status cannot override carrier configuration', 400, 'PREREQUISITE_POLICY_OVERRIDE_BLOCKED');
  let authoritativeSource = sourceReference;
  if (normalizedStatus === 'COMPLETE' && requiresCanonicalEvidenceForCompletion({ providerState:item.provider_state, requirementCode:item.item_code })) {
    const evidence = await requireBoundEvidence(text(input.evidenceReference), cycle, item.item_code); authoritativeSource = evidence.sourceReference;
  }
  if (normalizedStatus === 'WAIVED_BY_AUTHORIZED_POLICY') {
    if (!waiverReason) fail('Authorized policy waiver requires a reason', 422, 'WAIVER_REASON_REQUIRED');
    const configs = await postgresRestRequest<any[]>(`carrier_hiring_prerequisite_configs?carrier_id=eq.${encodeURIComponent(carrierId)}&item_code=eq.${encodeURIComponent(item.item_code)}&select=waiver_allowed&limit=1`);
    if (!configs[0]?.waiver_allowed) fail('Carrier policy does not authorize a waiver for this prerequisite', 422, 'PREREQUISITE_WAIVER_NOT_ALLOWED');
  }
  await postgresRestRequest('rpc/update_hire_prerequisite_v1', { method: 'POST', body: { p_hire_prerequisite_id: itemId, p_status: normalizedStatus, p_actor_id: context.userId, p_source_reference: authoritativeSource || null, p_evidence_reference: text(input.evidenceReference) || null, p_waiver_reason: waiverReason || null } });
  return readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id);
}


export async function recordHiringComplianceEvidence(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, input: any) {
  const context = await staffContext(actor, carrierId);
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  const requirementCode = text(input.requirementCode).toUpperCase();
  const evidenceType = text(input.evidenceType).toUpperCase();
  const allowedTypes = expectedEvidenceTypes(requirementCode);
  if (!requirementCode || !allowedTypes.includes(evidenceType)) fail('Evidence type does not match this compliance requirement', 422, 'EVIDENCE_TYPE_MISMATCH');
  if (isRestrictedDaRequirement(requirementCode)) requireRegulatedAuthority(context, 'RECORD_RESTRICTED_EVIDENCE', `${requirementCode} evidence verification`);
  else requireWorkflowAuthority(context, 'RECORD_GENERAL_EVIDENCE', `${requirementCode} evidence verification`);
  const sourceKind = text(input.sourceKind).toUpperCase();
  if (!['DOCUMENT','MANUAL_AUTHORITY','PROVIDER'].includes(sourceKind)) fail('Evidence source kind is invalid', 400, 'INVALID_EVIDENCE_SOURCE_KIND');
  if (sourceKind === 'PROVIDER' && process.env.SCV_COMPLIANCE_PROVIDER_CONNECTOR_ENABLED !== 'true') fail('Direct provider evidence is not connected. Use a documented manual-authority or canonical document path.', 409, 'PROVIDER_NOT_CONNECTED');
  const sourceReference = text(input.sourceReference);
  if (!sourceReference) fail('Evidence source reference is required', 422, 'EVIDENCE_SOURCE_REQUIRED');
  const observedAt = text(input.observedAt); if (!observedAt || Number.isNaN(Date.parse(observedAt))) fail('Evidence observed/received date is required', 422, 'EVIDENCE_OBSERVED_AT_REQUIRED');
  const result = await postgresRestRequest<EvidenceRow[]>('rpc/record_hiring_compliance_evidence_v1', { method:'POST', body:{
    p_hiring_cycle_id:cycleId, p_requirement_code:requirementCode, p_evidence_type:evidenceType, p_source_kind:sourceKind,
    p_source_reference:sourceReference, p_observed_at:new Date(observedAt).toISOString(), p_document_id:text(input.documentId)||null,
    p_provider_name:text(input.providerName)||null, p_metadata:safeJson(input.metadata), p_actor_id:context.userId,
  }});
  const record = canonicalEvidence(result[0]);
  const checked = validateComplianceEvidenceBinding(record, { carrierId, driverId:cycle.driver_id, applicationId:cycle.application_id, hiringCycleId:cycleId, requirementCode });
  if (!checked.ok) fail(checked.message, 422, checked.code);
  return { evidence:record, workspace:await readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id) };
}

export async function authorizeDispatchRelease(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string) {
  const context = await staffContext(actor, carrierId); requireRegulatedAuthority(context, 'AUTHORIZE_DISPATCH_RELEASE', 'Dispatch eligibility release');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  const result = await postgresRestRequest<any[]>('rpc/authorize_dispatch_release_v1', { method:'POST', body:{ p_hiring_cycle_id:cycleId, p_actor_id:context.userId } });
  return { release:result[0], workspace:await readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id) };
}

export async function commitHire(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, input: any) {
  const context = await staffContext(actor, carrierId); requireHiringStaffAuthority(context,'COMMIT_HIRE','Commit Hire');
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  const idempotencyKey = text(input.idempotencyKey); if (idempotencyKey.length < 12) fail('Stable Commit Hire idempotency key is required', 400, 'IDEMPOTENCY_KEY_REQUIRED');
  let hireDate = ''; let startDate = '';
  try { hireDate = normalizeCanonicalOptionalDate(input.hireDate, 'Hire date'); startDate = normalizeCanonicalOptionalDate(input.employmentStartDate || hireDate, 'Employment start date'); }
  catch (error: any) { fail(error?.message || 'Hire/start dates must be real YYYY-MM-DD calendar dates', 400, 'INVALID_HIRE_DATE'); }
  if (!hireDate || !startDate) fail('Hire date and employment start date are required', 400, 'INVALID_HIRE_DATE');
  const result = await postgresRestRequest<any[]>('rpc/commit_hire_v1', { method: 'POST', body: { p_hiring_cycle_id: cycleId, p_idempotency_key: idempotencyKey, p_actor_id: context.userId, p_hire_date: hireDate, p_employment_start_date: startDate } });
  return { result: result[0], workspace: await readHiringWorkspace(actor, carrierId, cycle.driver_id, cycle.application_id) };
}

export async function createCommunicationRequest(actor: VerifiedFirebaseUser, carrierId: string, cycleId: string, input: any) {
  const context = await staffContext(actor, carrierId);
  const cycle = await cycleRow(cycleId); if (cycle.carrier_id !== carrierId) fail('Wrong carrier', 403, 'WRONG_CARRIER');
  // No live messaging provider adapter is connected in this vertical. Never trust a client-provided provider state.
  // A future provider integration must establish CONNECTED/QUEUED from verified server connector state, not request JSON.
  const providerState = 'NOT_CONNECTED';
  const deliveryStatus = 'MANUAL_COMMUNICATION_REQUIRED';
  const rows = await postgresRestRequest<any[]>('communication_requests', { method: 'POST', prefer: 'return=representation', body: [{ tenant_id: cycle.tenant_id, carrier_id: carrierId, hiring_cycle_id: cycleId, driver_id: cycle.driver_id, event_code: text(input.eventCode || 'RECRUITER_MESSAGE'), channel: text(input.channel || 'SMS'), provider_state: providerState, delivery_status: deliveryStatus, recipient_masked: text(input.recipientMasked), message_summary: text(input.messageSummary).slice(0, 500), requested_by: context.userId }] });
  return rows[0];
}
