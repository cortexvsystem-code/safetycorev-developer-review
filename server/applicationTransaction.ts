import { createCipheriv, createHash, randomBytes } from 'crypto';
import { assertCarrierAccess, postgresRestConfigured, postgresRestRequest } from './postgresRest.js';
import {
  assessApplicationReadiness, sanitizeApplicationDraft,
  type ApplicationDraftPayload, type ApplicationReadiness,
} from '../src/applicationReadiness.js';
import { OPEN_APPLICATION_STATUSES, isOpenApplicationStatus } from '../src/applicationStatus.js';
import { normalizeCanonicalOptionalDob } from '../src/canonicalDob.js';
import { normalizeFirstCallCdlNumber, normalizeFirstCallCdlState, normalizeFirstCallPhone, validFirstCallEmail } from '../src/firstCallRecruiting.js';
import { APPLICANT_VISIBLE_OFFER_STATUSES } from '../src/hiringVertical.js';

export type ApplicationPayload = ApplicationDraftPayload;
type StaffActor = { uid: string; email?: string };

type DriverRow = {
  driver_id: string; tenant_id: string; home_carrier_id: string | null;
  legal_first_name: string | null; legal_middle_name: string | null; legal_last_name: string | null;
  preferred_name: string | null; phone: string | null; email: string | null;
  cdl_number: string | null; cdl_state: string | null; lifecycle_status: string;
};
type ApplicationRow = {
  application_id: string; tenant_id: string; carrier_id: string; driver_id: string;
  status: string; current_version: number; submitted_at: string | null; created_at: string; updated_at: string;
  readiness_state?: ApplicationReadiness | null;
};
type VersionRow = { application_version_id: string; application_id: string; version_number: number; payload: ApplicationPayload; created_at: string };
type CarrierRow = { carrier_id: string; tenant_id: string; legal_name: string; dba_name: string | null; timezone: string };
type ProtectedPiiRow = { driver_id: string; pii_type: 'SSN'; last4: string; captured_at: string; updated_at: string };
type AccessRow = {
  application_access_token_id: string; tenant_id: string; carrier_id: string; application_id: string; driver_id: string;
  invitation_token_hash: string; invitation_expires_at: string; session_token_hash: string | null; session_expires_at: string | null;
  exchanged_at: string | null; invitation_consumed_at: string | null; revoked_at: string | null; status: string;
};

const OPEN_STATUS_FILTER = `in.(${OPEN_APPLICATION_STATUSES.join(',')})`;

function fail(message: string, status = 400, code?: string): never {
  throw Object.assign(new Error(message), { status, code });
}
function hashToken(raw: string) { return createHash('sha256').update(raw).digest('hex'); }
function opaqueToken(bytes = 32) { return randomBytes(bytes).toString('base64url'); }
function piiEncryptionKey() {
  const raw = String(process.env.SCV_PII_ENCRYPTION_KEY || '').trim();
  if (!raw) fail('Protected PII vault is not configured', 503, 'PII_VAULT_NOT_CONFIGURED');
  let key: Buffer;
  if (/^[a-f0-9]{64}$/i.test(raw)) key = Buffer.from(raw, 'hex');
  else key = Buffer.from(raw, 'base64');
  if (key.length !== 32) fail('SCV_PII_ENCRYPTION_KEY must decode to exactly 32 bytes', 503, 'PII_VAULT_KEY_INVALID');
  return key;
}
function encryptProtectedValue(value: string) {
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', piiEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return { ciphertext: ciphertext.toString('base64'), iv: iv.toString('base64'), authTag: cipher.getAuthTag().toString('base64'), keyVersion: String(process.env.SCV_PII_KEY_VERSION || 'v1') };
}
async function protectedSsnState(driverId: string): Promise<{ready:boolean;last4:string|null;capturedAt:string|null}> {
  const rows = await postgresRestRequest<ProtectedPiiRow[]>(`driver_protected_pii?driver_id=eq.${encodeURIComponent(driverId)}&pii_type=eq.SSN&select=driver_id,pii_type,last4,captured_at,updated_at&limit=1`);
  const row = rows[0]; return { ready:Boolean(row), last4:row?.last4 || null, capturedAt:row?.captured_at || null };
}
function requireConfigured() { if (!postgresRestConfigured()) fail('PostgreSQL is not configured', 503, 'POSTGRES_NOT_CONFIGURED'); }
function requireRevision(value: number) {
  if (!Number.isSafeInteger(value) || value < 1) fail('expectedRevision must be a positive integer', 400, 'MALFORMED_REVISION');
}
function isOpen(row: ApplicationRow) { return isOpenApplicationStatus(row.status); }

function normalizedText(value: unknown) { return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''); }
function normalizedPhone(value: unknown) { return String(value || '').replace(/\D/g, '').slice(-10); }
function maskPhone(value: string | null) { const digits = normalizedPhone(value); return digits ? `***-***-${digits.slice(-4)}` : ''; }
function maskEmail(value: string | null) {
  const raw = String(value || '').trim(); const at = raw.indexOf('@');
  if (at < 1) return raw ? '***' : '';
  return `${raw.slice(0,1)}***@${raw.slice(at+1)}`;
}
function maskCdl(value: string | null) { const raw=String(value||'').replace(/\s/g,''); return raw ? `***${raw.slice(-4)}` : ''; }

async function carrier(carrierId: string): Promise<CarrierRow> {
  const rows = await postgresRestRequest<CarrierRow[]>(`carriers?carrier_id=eq.${encodeURIComponent(carrierId)}&select=carrier_id,tenant_id,legal_name,dba_name,timezone&limit=1`);
  if (!rows[0]) fail('Carrier not found', 404, 'CARRIER_NOT_FOUND');
  return rows[0];
}
async function appRow(applicationId: string): Promise<ApplicationRow> {
  const rows = await postgresRestRequest<ApplicationRow[]>(`applications?application_id=eq.${encodeURIComponent(applicationId)}&select=*&limit=1`);
  if (!rows[0]) fail('Application not found', 404, 'APPLICATION_NOT_FOUND');
  return rows[0];
}
async function latestVersion(applicationId: string): Promise<VersionRow | null> {
  const rows = await postgresRestRequest<VersionRow[]>(`application_versions?application_id=eq.${encodeURIComponent(applicationId)}&select=application_version_id,application_id,version_number,payload,created_at&order=version_number.desc&limit=1`);
  return rows[0] || null;
}

function applicationChangeSummary(current: ApplicationPayload | undefined, previous: ApplicationPayload | undefined) {
  if (!previous) return { changedSections: ['Initial submission'], changedFieldCount: 1 };
  const groups: Array<[string, unknown, unknown]> = [
    ['Applicant / license information', current?.fields, previous?.fields],
    ['Residence history', current?.residences, previous?.residences],
    ['Prior employer / activity history', current?.employers, previous?.employers],
    ['Accident history', current?.accidents, previous?.accidents],
    ['Violation history', current?.violations, previous?.violations],
    ['Documents / evidence references', { documents: current?.documents, evidence: current?.evidence }, { documents: previous?.documents, evidence: previous?.evidence }],
    ['Certification / signature', { signedName: current?.signedName, signedAt: current?.signedAt }, { signedName: previous?.signedName, signedAt: previous?.signedAt }],
  ];
  const changedSections = groups.filter(([,a,b]) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)).map(([label]) => label);
  return { changedSections, changedFieldCount: changedSections.length };
}

function buildApplicationHistory(submissions: any[], versions: VersionRow[]) {
  const byVersion = new Map(versions.map(v => [v.application_version_id, v]));
  const ordered = [...submissions].sort((a,b) => Number(a.submission_number) - Number(b.submission_number));
  return ordered.map((submission, index) => {
    const currentVersion = byVersion.get(String(submission.application_version_id));
    const previousVersion = index > 0 ? byVersion.get(String(ordered[index - 1].application_version_id)) : undefined;
    const summary = applicationChangeSummary(currentVersion?.payload, previousVersion?.payload);
    return {
      application_submission_id: submission.application_submission_id,
      application_version_id: submission.application_version_id,
      submission_number: submission.submission_number,
      version_number: currentVersion?.version_number ?? null,
      signer_name: submission.signer_name,
      signed_at: submission.signed_at,
      submitted_at: submission.submitted_at,
      content_hash: submission.content_hash,
      changedSections: summary.changedSections,
      changedFieldCount: summary.changedFieldCount,
    };
  }).sort((a,b) => Number(b.submission_number) - Number(a.submission_number));
}
async function driver(driverId: string): Promise<DriverRow> {
  const rows = await postgresRestRequest<DriverRow[]>(`drivers?driver_id=eq.${encodeURIComponent(driverId)}&select=*&limit=1`);
  if (!rows[0]) fail('Driver not found', 404, 'DRIVER_NOT_FOUND');
  return rows[0];
}

async function applicationEnvelope(row: ApplicationRow) {
  const [d, version, c, cycles, submissions, reviewIssues, versions] = await Promise.all([driver(row.driver_id), latestVersion(row.application_id), carrier(row.carrier_id), postgresRestRequest<any[]>(`hiring_cycles?application_id=eq.${encodeURIComponent(row.application_id)}&select=hiring_cycle_id,stage,row_version,next_required_action&order=created_at.desc&limit=1`), postgresRestRequest<any[]>(`application_submissions?application_id=eq.${encodeURIComponent(row.application_id)}&select=application_submission_id,application_version_id,submission_number,signer_name,signed_at,content_hash,submitted_at&order=submission_number.desc`), postgresRestRequest<any[]>(`application_review_issues?application_id=eq.${encodeURIComponent(row.application_id)}&select=application_review_issue_id,hiring_cycle_id,application_id,issue_code,label,status,field_reference,detail,created_by,resolved_by,resolved_at,created_at,updated_at&order=created_at.asc`), postgresRestRequest<VersionRow[]>(`application_versions?application_id=eq.${encodeURIComponent(row.application_id)}&select=application_version_id,application_id,version_number,payload,created_at&order=version_number.asc`)]);
  const payload = sanitizeApplicationDraft(version?.payload || {
    driverId: d.driver_id, applicationId: row.application_id, lastSection: 'welcome', completed: [], submitted: false,
    signedName: '', signedAt: '', fields: {}, residences: [], employers: [], accidents: [], violations: [], documents: [], evidence: [],
  });
  payload.driverId = d.driver_id;
  payload.applicationId = row.application_id;
  payload.submitted = row.status === 'SUBMITTED';
  const protectedSsn = await protectedSsnState(d.driver_id);
  const assessment = assessApplicationReadiness(payload, { protectedSsnVerified: protectedSsn.ready, submissionAuthorized: true, alreadySubmitted: row.status === 'SUBMITTED' });
  return { application: row, driver: d, carrier: c, payload, revision: row.current_version, updatedAt: row.updated_at, assessment, protectedSsn, hiringCycle: cycles[0] || null, submissions, latestSubmission: submissions[0] || null, applicationHistory: buildApplicationHistory(submissions, versions), reviewIssues };
}

export async function resolveApplication(actor: StaffActor, input: any) {
  requireConfigured();
  const carrierId = String(input?.carrierId || '').trim();
  const idempotencyKey = String(input?.idempotencyKey || '').trim();
  const existingDriverId = String(input?.existingDriverId || '').trim();
  if (!carrierId) fail('carrierId is required');
  if (!idempotencyKey || idempotencyKey.length < 12) fail('A stable idempotencyKey is required for Driver/Application resolution', 400, 'IDEMPOTENCY_KEY_REQUIRED');
  await assertCarrierAccess(actor.uid, carrierId);

  const firstName = String(input?.firstName || '').trim();
  const lastName = String(input?.lastName || '').trim();
  const phone = String(input?.phone || '').trim();
  const email = String(input?.email || '').trim();
  const cdlNumber = normalizeFirstCallCdlNumber(input?.cdlNumber);
  const cdlState = normalizeFirstCallCdlState(input?.cdlState);
  if (phone && normalizeFirstCallPhone(phone).length !== 10) fail('Mobile phone must contain a valid 10-digit US number', 400, 'INVALID_PHONE');
  if (!validFirstCallEmail(email)) fail('Email address is invalid', 400, 'INVALID_EMAIL');
  const zip = String(input?.zip || '').trim();
  if (zip && !/^\d{5}$/.test(zip)) fail('ZIP must be exactly 5 numeric digits', 400, 'INVALID_ZIP');
  if (cdlNumber && !/^[A-Z]{2}$/.test(cdlState)) fail('CDL state must be a two-letter state code when CDL number is provided', 400, 'INVALID_CDL_STATE');
  const dob = normalizeCanonicalOptionalDob(input?.dob);
  if (!firstName || !lastName || (!phone && !email && !cdlNumber)) fail('Legal name and at least one contact/license identifier are required');

  const shared = {
    p_carrier_id: carrierId,
    p_idempotency_key: idempotencyKey,
    p_position: String(input?.position || ''),
    p_terminal: String(input?.terminal || ''),
    p_source: String(input?.source || 'RECRUITING'),
    p_actor_id: actor.uid,
    p_first_name: firstName,
    p_last_name: lastName,
    p_phone: phone,
    p_email: email,
    p_cdl_state: cdlState,
    p_cdl_number: cdlNumber,
    p_dob: dob,
    p_address: String(input?.address || ''),
    p_city: String(input?.city || ''),
    p_state: String(input?.state || ''),
    p_zip: zip,
    p_recruiter: String(input?.recruiter || ''),
    p_campaign: String(input?.campaign || ''),
    p_referral_by: String(input?.referralBy || ''),
    p_referral_code: String(input?.referralCode || ''),
    p_screening: input?.screening && typeof input.screening === 'object' ? input.screening : {},
  };
  const result = await postgresRestRequest<any[]>('rpc/resolve_recruiting_identity_wave_a2', {
    method: 'POST',
    body: {
      ...shared,
      p_existing_driver_id: existingDriverId,
      p_identity_disposition: String(input?.identityDisposition || 'CLEAR').toUpperCase(),
    },
  });
  const resolved = Array.isArray(result) ? result[0] : result;
  if (!resolved?.driver_id || !resolved?.application_id || !resolved?.hiring_cycle_id)
    fail('Atomic Wave-A2 resolver did not return Driver/Application/Hiring Cycle', 500, 'RESOLVER_EMPTY');
  const envelope = await applicationEnvelope(await appRow(resolved.application_id));
  return {
    ...envelope,
    recruitingResolution: {
      carrierId, driverId: String(resolved.driver_id), applicationId: String(resolved.application_id), hiringCycleId: String(resolved.hiring_cycle_id),
      identityClass: String(resolved.identity_class || 'EXISTING') as 'NEW'|'EXISTING'|'REHIRE',
      applicationStatus: String(resolved.application_status || envelope.application.status),
      hiringStage: String(resolved.hiring_stage || ''), nextRequiredAction: String(resolved.next_required_action || ''),
      createdDriver: Boolean(resolved.created_driver), createdApplication: Boolean(resolved.created_application),
    },
  };
}

export async function searchDriverIdentityCandidates(actor: StaffActor, input: any) {
  requireConfigured();
  const carrierId = String(input?.carrierId || '').trim();
  if (!carrierId) fail('carrierId is required');
  await assertCarrierAccess(actor.uid, carrierId);
  const firstName=String(input?.firstName||'').trim(); const lastName=String(input?.lastName||'').trim();
  const phone=String(input?.phone||'').trim(); const email=String(input?.email||'').trim();
  const dob=normalizeCanonicalOptionalDob(input?.dob); const cdlState=normalizeFirstCallCdlState(input?.cdlState); const cdlNumber=normalizeFirstCallCdlNumber(input?.cdlNumber);
  if (phone && normalizeFirstCallPhone(phone).length!==10) fail('Mobile phone must contain a valid 10-digit US number',400,'INVALID_PHONE');
  if (!validFirstCallEmail(email)) fail('Email address is invalid',400,'INVALID_EMAIL');
  if (cdlNumber && !/^[A-Z]{2}$/.test(cdlState)) fail('CDL state must be a two-letter state code when CDL number is provided',400,'INVALID_CDL_STATE');
  if (!firstName && !lastName && !phone && !email && !cdlNumber && !dob) fail('At least one identity search field is required');

  const rows = await postgresRestRequest<any[]>('rpc/search_driver_identity_candidates_scale_safe', {
    method: 'POST',
    body: {
      p_carrier_id: carrierId,
      p_first_name: firstName,
      p_last_name: lastName,
      p_phone: phone,
      p_email: email,
      p_dob: dob,
      p_city: String(input?.city || ''),
      p_state: String(input?.state || ''),
      p_cdl_state: cdlState,
      p_cdl_number: cdlNumber,
      p_limit: Math.max(1, Math.min(50, Number(input?.limit || 20))),
    },
  });
  if (!rows.length) return [];
  const ids = rows.map((row:any)=>String(row.driver_id));
  const inFilter = `in.(${ids.map(id=>encodeURIComponent(id)).join(',')})`;
  const [apps, episodes, cycles] = await Promise.all([
    postgresRestRequest<any[]>(`applications?carrier_id=eq.${encodeURIComponent(carrierId)}&driver_id=${inFilter}&select=driver_id,application_id,status,created_at&order=created_at.desc`),
    postgresRestRequest<any[]>(`driver_employment_episodes?carrier_id=eq.${encodeURIComponent(carrierId)}&driver_id=${inFilter}&select=driver_id,episode_number,start_date,end_date,status,separation_reason&order=episode_number.desc`),
    postgresRestRequest<any[]>(`hiring_cycles?carrier_id=eq.${encodeURIComponent(carrierId)}&driver_id=${inFilter}&select=driver_id,hiring_cycle_id,application_id,cycle_type,stage,closed_at,created_at&order=created_at.desc`),
  ]);
  return rows.map((row:any)=>{
    const driverId=String(row.driver_id);
    const driverApps=apps.filter((a:any)=>String(a.driver_id)===driverId);
    const driverEpisodes=episodes.filter((e:any)=>String(e.driver_id)===driverId);
    const lastEpisode=driverEpisodes[0] || null;
    const activeCycle=cycles.find((c:any)=>String(c.driver_id)===driverId && !c.closed_at) || null;
    const rehireCandidate=driverEpisodes.length>0 && Boolean(lastEpisode?.end_date || /SEPARATED|INACTIVE|TERMINATED/i.test(String(lastEpisode?.status||'')));
    return {
      driverId, firstName:String(row.legal_first_name||''), lastName:String(row.legal_last_name||''),
      phoneMasked:String(row.phone_masked||''), emailMasked:String(row.email_masked||''), cdlState:row.cdl_state||undefined, cdlMasked:row.cdl_masked||undefined,
      lifecycleStatus:String(row.lifecycle_status||''), openApplicationId:row.open_application_id||null, openApplicationStatus:row.open_application_status||null,
      score:Number(row.score||0), reasons:Array.isArray(row.reasons)?row.reasons:[],
      priorApplicationCount:driverApps.length, priorEmploymentCount:driverEpisodes.length,
      lastEmploymentStartedAt:lastEpisode?.start_date||null, lastEmploymentEndedAt:lastEpisode?.end_date||null,
      lastSeparationSummary:lastEpisode?.separation_reason||null, rehireCandidate,
      activeHiringCycleId:activeCycle?.hiring_cycle_id||null, activeHiringStage:activeCycle?.stage||null,
    };
  });
}

// A paginated queue row is deliberately NOT a hydrated applicationEnvelope().
// Only columns returned by rpc/list_application_work_queue are authoritative here.
export type ApplicationWorkQueueItem = {
  application: Pick<ApplicationRow, 'application_id' | 'tenant_id' | 'carrier_id' | 'driver_id' | 'status' | 'current_version' | 'created_at' | 'updated_at' | 'readiness_state'>;
  driver: Pick<DriverRow, 'driver_id' | 'tenant_id' | 'legal_first_name' | 'legal_last_name' | 'phone' | 'email' | 'cdl_number' | 'cdl_state'>;
  carrier: Pick<CarrierRow, 'carrier_id' | 'tenant_id' | 'legal_name' | 'dba_name'> & { timezone: string | null };
  payload: ApplicationPayload;
  revision: number;
  updatedAt: string;
  assessment: ApplicationReadiness;
};

export type ApplicationWorkQueuePage = {
  items: ApplicationWorkQueueItem[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
};

export async function listStaffApplications(actor: StaffActor, carrierId: string, page = 1, pageSize = 100): Promise<ApplicationWorkQueuePage> {
  requireConfigured();
  if (!carrierId) fail('carrierId is required');
  await assertCarrierAccess(actor.uid, carrierId);
  const safePage = Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1);
  const safePageSize = Math.max(1, Math.min(250, Number.isFinite(pageSize) ? Math.floor(pageSize) : 100));
  const rows = await postgresRestRequest<any[]>('rpc/list_application_work_queue', {
    method: 'POST',
    body: { p_carrier_id: carrierId, p_page: safePage, p_page_size: safePageSize },
  });
  const total = Number(rows[0]?.total_count || 0);
  const items: ApplicationWorkQueueItem[] = rows.map((row:any): ApplicationWorkQueueItem => {
    const application: ApplicationWorkQueueItem['application'] = {
      application_id:String(row.application_id), tenant_id:String(row.tenant_id), carrier_id:String(row.carrier_id), driver_id:String(row.driver_id),
      status:String(row.status), current_version:Number(row.current_version||1), created_at:String(row.created_at), updated_at:String(row.updated_at),
      readiness_state:row.readiness_state && typeof row.readiness_state === 'object' ? row.readiness_state as ApplicationReadiness : null,
    };
    const d: ApplicationWorkQueueItem['driver'] = {
      driver_id:String(row.driver_id), tenant_id:String(row.tenant_id),
      legal_first_name:row.legal_first_name??null, legal_last_name:row.legal_last_name??null,
      phone:row.phone??null, email:row.email??null, cdl_number:row.cdl_number??null, cdl_state:row.cdl_state??null,
    };
    const c: ApplicationWorkQueueItem['carrier'] = {
      carrier_id:String(row.carrier_id), tenant_id:String(row.tenant_id), legal_name:String(row.carrier_legal_name||''),
      dba_name:row.carrier_dba_name??null, timezone:row.carrier_timezone??null,
    };
    const payload = sanitizeApplicationDraft(row.payload || {
      driverId:d.driver_id, applicationId:application.application_id, lastSection:'welcome', completed:[], submitted:false, signedName:'', signedAt:'',
      fields:{}, residences:[], employers:[], accidents:[], violations:[], documents:[], evidence:[],
    });
    payload.driverId=d.driver_id; payload.applicationId=application.application_id; payload.submitted=false;
    const stored = row.readiness_state && typeof row.readiness_state === 'object' && row.readiness_state.data ? row.readiness_state as ApplicationReadiness : null;
    const assessment = stored || assessApplicationReadiness(payload,{protectedSsnVerified:false});
    return { application, driver:d, carrier:c, payload, revision:application.current_version, updatedAt:application.updated_at, assessment };
  });
  return { items, page:safePage, pageSize:safePageSize, total, hasMore:safePage*safePageSize < total };
}

export async function readStaffApplication(actor: StaffActor, applicationId: string, carrierId: string) {
  requireConfigured();
  if (!applicationId || !carrierId) fail('applicationId and carrierId are required');
  await assertCarrierAccess(actor.uid, carrierId);
  const row = await appRow(applicationId);
  if (row.carrier_id !== carrierId) fail('Application is outside the authorized carrier', 403, 'WRONG_CARRIER');
  return applicationEnvelope(row);
}

export async function readCurrentStaffApplication(actor: StaffActor, driverId: string, carrierId: string) {
  requireConfigured();
  if (!driverId || !carrierId) fail('driverId and carrierId are required');
  await assertCarrierAccess(actor.uid, carrierId);
  const rows = await postgresRestRequest<ApplicationRow[]>(`applications?carrier_id=eq.${encodeURIComponent(carrierId)}&driver_id=eq.${encodeURIComponent(driverId)}&status=${OPEN_STATUS_FILTER}&select=*&order=created_at.desc&limit=2`);
  if (!rows.length) fail('No current open application exists for this Driver/carrier', 404, 'CURRENT_APPLICATION_NOT_FOUND');
  if (rows.length > 1) fail('Multiple current application cycles require data repair before opening', 409, 'AMBIGUOUS_CURRENT_APPLICATION');
  return applicationEnvelope(rows[0]);
}

async function saveRevision(row: ApplicationRow, expectedRevision: number, inputPayload: unknown, actorType: string, actorId: string, source: string) {
  requireRevision(expectedRevision);
  if (!isOpen(row)) fail('Historical/closed application is read-only', 409, 'HISTORICAL_APPLICATION_READ_ONLY');
  const payload = sanitizeApplicationDraft(inputPayload);
  payload.driverId = row.driver_id;
  payload.applicationId = row.application_id;
  payload.submitted = false;
  const protectedSsn = await protectedSsnState(row.driver_id);
  const assessment = assessApplicationReadiness(payload, { protectedSsnVerified: protectedSsn.ready, submissionAuthorized: true });
  const result = await postgresRestRequest<any[]>('rpc/save_application_draft', {
    method: 'POST', body: {
      p_application_id: row.application_id,
      p_expected_version: expectedRevision,
      p_payload: payload,
      p_actor_type: actorType,
      p_actor_id: actorId,
      p_source: source,
      p_progress: assessment.data.percent,
      p_complete: assessment.data.complete,
      p_missing: assessment.missing.map(item => ({ code: item.code, label: item.label, critical: item.critical, family: item.family })),
      p_requirements: assessment.requirements.map(item => ({ code: item.code, label: item.label, satisfied: item.satisfied, critical: item.critical, family: item.family })),
      p_readiness: assessment,
    },
  });
  const saved = Array.isArray(result) ? result[0] : result;
  if (saved?.conflict) fail(`Another session saved a newer revision (${saved.current_version}). Your unsaved edits were not saved.`, 409, 'STALE_REVISION');
  return saved;
}

export async function saveStaffApplication(actor: StaffActor, applicationId: string, carrierId: string, expectedRevision: number, inputPayload: unknown, source = 'STAFF_REVIEW') {
  requireConfigured();
  await assertCarrierAccess(actor.uid, carrierId);
  const row = await appRow(applicationId);
  if (row.carrier_id !== carrierId) fail('Application is outside the authorized carrier', 403, 'WRONG_CARRIER');
  await saveRevision(row, expectedRevision, inputPayload, 'STAFF', actor.uid, source);
  return applicationEnvelope(await appRow(applicationId));
}

async function advanceHiringStageIfCurrent(row: ApplicationRow, allowedFrom: string[], toStage: string, actorId: string, reason: string) {
  try {
    await postgresRestRequest('rpc/ensure_hiring_cycle_v1', { method: 'POST', body: { p_application_id: row.application_id, p_actor_id: actorId } });
    const cycles = await postgresRestRequest<any[]>(`hiring_cycles?application_id=eq.${encodeURIComponent(row.application_id)}&select=hiring_cycle_id,stage,row_version&limit=1`);
    const cycle = cycles[0];
    if (!cycle || !allowedFrom.includes(String(cycle.stage))) return;
    await postgresRestRequest('rpc/transition_hiring_cycle_v1', { method: 'POST', body: { p_hiring_cycle_id: cycle.hiring_cycle_id, p_expected_version: Number(cycle.row_version), p_to_stage: toStage, p_actor_id: actorId, p_reason: reason } });
  } catch (error: any) {
    if (Number(error?.status || 500) >= 500) throw error;
  }
}

async function createInvitationRecord(actor: StaffActor, applicationId: string, carrierId: string, expiresHours: number, eventType: 'APPLICANT_INVITATION_CREATED' | 'APPLICANT_ACCESS_REISSUED') {
  requireConfigured();
  await assertCarrierAccess(actor.uid, carrierId);
  const row = await appRow(applicationId);
  if (row.carrier_id !== carrierId) fail('Application is outside the authorized carrier', 403, 'WRONG_CARRIER');
  await postgresRestRequest('rpc/ensure_hiring_cycle_v1', { method: 'POST', body: { p_application_id: row.application_id, p_actor_id: actor.uid } });
  const cycles = await postgresRestRequest<any[]>(`hiring_cycles?application_id=eq.${encodeURIComponent(row.application_id)}&carrier_id=eq.${encodeURIComponent(row.carrier_id)}&driver_id=eq.${encodeURIComponent(row.driver_id)}&select=hiring_cycle_id,stage,closed_at&limit=1`);
  const cycle = cycles[0];
  if (!cycle) fail('Hiring cycle is unavailable for applicant access', 409, 'HIRING_CYCLE_REQUIRED');
  if (eventType === 'APPLICANT_INVITATION_CREATED') {
    if (!isOpen(row)) fail('Initial application access cannot be issued for a historical/closed application', 409, 'HISTORICAL_APPLICATION_READ_ONLY');
    if (!['PREQUALIFIED','REHIRE_REVIEW'].includes(String(cycle.stage))) fail('Initial application access requires PREQUALIFIED or REHIRE_REVIEW stage', 409, 'APPLICATION_ACCESS_STAGE_BLOCKED');
  } else {
    const terminal = new Set(['HIRED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED']);
    if (terminal.has(String(cycle.stage)) || cycle.closed_at) fail('Applicant access cannot be reissued for a closed hiring cycle', 409, 'HIRING_CYCLE_CLOSED');
  }
  const raw = opaqueToken();
  const expiresAt = new Date(Date.now() + Math.max(1, Math.min(168, expiresHours)) * 3600000).toISOString();
  const issued = await postgresRestRequest<AccessRow[]>('rpc/issue_application_invitation_atomic', {
    method: 'POST', body: {
      p_application_id: row.application_id,
      p_tenant_id: row.tenant_id,
      p_carrier_id: row.carrier_id,
      p_driver_id: row.driver_id,
      p_invitation_token_hash: hashToken(raw),
      p_invitation_expires_at: expiresAt,
      p_created_by: actor.uid,
      p_revoke_existing_sessions: eventType === 'APPLICANT_ACCESS_REISSUED',
    },
  });
  if (!(Array.isArray(issued) ? issued[0] : issued)) fail('Controlled applicant access issuance failed', 500, 'INVITATION_ISSUE_FAILED');
  await postgresRestRequest('workflow_events', {
    method: 'POST', prefer: 'return=minimal', body: [{
      tenant_id: row.tenant_id, carrier_id: row.carrier_id, entity_type: 'APPLICATION', entity_id: row.application_id,
      event_type: eventType, event_status: 'READY_TO_SEND', details: { expires_at: expiresAt, delivery_state: 'MANUAL_PATH', driver_id: row.driver_id },
    }],
  });
  if (eventType === 'APPLICANT_INVITATION_CREATED') await advanceHiringStageIfCurrent(row, ['PREQUALIFIED','REHIRE_REVIEW'], 'APPLICATION_INVITED', actor.uid, 'Secure application access created');
  return { token: raw, expiresAt, status: 'READY_TO_SEND', deliveryState: 'MANUAL_PATH', driverId: row.driver_id, applicationId: row.application_id };
}

export async function createApplicantInvitation(actor: StaffActor, applicationId: string, carrierId: string, expiresHours = 72) {
  return createInvitationRecord(actor, applicationId, carrierId, expiresHours, 'APPLICANT_INVITATION_CREATED');
}

export async function reissueApplicantAccess(actor: StaffActor, applicationId: string, carrierId: string, expiresHours = 72) {
  return createInvitationRecord(actor, applicationId, carrierId, expiresHours, 'APPLICANT_ACCESS_REISSUED');
}

export async function exchangeApplicantInvitation(rawToken: string) {
  requireConfigured();
  if (!rawToken || rawToken.length < 20) fail('Invalid applicant invitation', 401, 'INVITATION_INVALID');
  const tokenHash = hashToken(rawToken);
  const known = await postgresRestRequest<AccessRow[]>(`application_access_tokens?invitation_token_hash=eq.${encodeURIComponent(tokenHash)}&select=*&limit=1`);
  const prior = known[0];
  if (!prior) fail('Applicant invitation is invalid', 401, 'INVITATION_INVALID');
  if (prior.revoked_at || prior.status === 'REVOKED') fail('This application link was revoked. Recruiting can issue new resume access to the same application.', 401, 'INVITATION_REVOKED');
  if (new Date(prior.invitation_expires_at).getTime() <= Date.now()) fail('This application link expired. Recruiting can issue new resume access to the same application.', 401, 'INVITATION_EXPIRED');
  if (prior.invitation_consumed_at) fail('This one-time link was already used. If this browser no longer has the application session, recruiting can reissue access without creating a new Driver or application.', 409, 'INVITATION_CONSUMED');

  const session = opaqueToken();
  const sessionExpiresAt = new Date(Math.min(new Date(prior.invitation_expires_at).getTime(), Date.now() + 24 * 3600000)).toISOString();
  const result = await postgresRestRequest<AccessRow[]>('rpc/exchange_application_invitation_atomic', {
    method: 'POST', body: { p_invitation_token_hash: tokenHash, p_session_token_hash: hashToken(session), p_session_expires_at: sessionExpiresAt },
  });
  const access = Array.isArray(result) ? result[0] : result;
  if (!access) fail('This one-time application link was consumed by another request. Recruiting can reissue access to the same application.', 409, 'INVITATION_RACE_LOST');

  await postgresRestRequest('workflow_events', {
    method: 'POST', prefer: 'return=minimal', body: [{
      tenant_id: access.tenant_id, carrier_id: access.carrier_id, entity_type: 'APPLICATION', entity_id: access.application_id,
      event_type: 'APPLICANT_SESSION_ESTABLISHED', event_status: 'OPENED', details: { source: 'ATOMIC_SECURE_INVITATION_EXCHANGE', driver_id: access.driver_id },
    }],
  });
  return { session, sessionExpiresAt, applicationId: access.application_id, driverId: access.driver_id };
}

async function applicantAccess(sessionToken: string) {
  requireConfigured();
  if (!sessionToken || sessionToken.length < 20) fail('Applicant session required. If access was lost, recruiting can reissue a resume link to the same application.', 401, 'APPLICANT_SESSION_REQUIRED');
  const rows = await postgresRestRequest<AccessRow[]>(`application_access_tokens?session_token_hash=eq.${encodeURIComponent(hashToken(sessionToken))}&select=*&limit=1`);
  const access = rows[0];
  if (!access || access.status === 'REVOKED' || access.revoked_at || !access.session_expires_at || new Date(access.session_expires_at).getTime() <= Date.now()) {
    fail('Applicant session is invalid or expired. Recruiting can reissue access to the same application.', 401, 'APPLICANT_SESSION_EXPIRED');
  }
  const row = await appRow(access.application_id);
  if (row.tenant_id !== access.tenant_id || row.carrier_id !== access.carrier_id || row.driver_id !== access.driver_id) {
    fail('Applicant access binding does not match the application record', 403, 'APPLICANT_BINDING_MISMATCH');
  }
  return { access, row };
}

export async function readApplicantApplication(sessionToken: string) {
  const { row } = await applicantAccess(sessionToken);
  return applicationEnvelope(row);
}

export async function saveApplicantApplication(sessionToken: string, expectedRevision: number, inputPayload: unknown) {
  const { access, row } = await applicantAccess(sessionToken);
  await saveRevision(row, expectedRevision, inputPayload, 'APPLICANT', access.driver_id, 'APPLICANT_PORTAL');
  await advanceHiringStageIfCurrent(row, ['APPLICATION_INVITED'], 'APPLICATION_IN_PROGRESS', access.driver_id, 'Applicant saved first authoritative draft revision');
  return applicationEnvelope(await appRow(row.application_id));
}

export async function captureApplicantProtectedSsn(sessionToken: string, rawSsn: unknown) {
  const { access, row } = await applicantAccess(sessionToken);
  const digits = String(rawSsn || '').replace(/[^0-9]/g, '');
  if (!/^\d{9}$/.test(digits)) fail('SSN must contain exactly 9 digits', 400, 'INVALID_SSN_FORMAT');
  const encrypted = encryptProtectedValue(digits);
  await postgresRestRequest('driver_protected_pii?on_conflict=driver_id,pii_type', {
    method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: [{
      tenant_id: row.tenant_id, driver_id: row.driver_id, pii_type: 'SSN', ciphertext: encrypted.ciphertext,
      iv: encrypted.iv, auth_tag: encrypted.authTag, last4: digits.slice(-4), key_version: encrypted.keyVersion,
      captured_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }],
  });
  await postgresRestRequest('workflow_events', { method: 'POST', prefer: 'return=minimal', body: [{
    tenant_id: row.tenant_id, carrier_id: row.carrier_id, entity_type: 'APPLICATION', entity_id: row.application_id,
    event_type: 'PROTECTED_SSN_CAPTURED', event_status: 'CAPTURED_RESTRICTED', details: { driver_id: row.driver_id, pii_type: 'SSN', source: 'APPLICANT_RESTRICTED_PII_ENDPOINT' },
  }] });
  return { status: 'CAPTURED_RESTRICTED', last4: digits.slice(-4), applicationId: access.application_id, driverId: access.driver_id };
}

export async function submitApplicantApplication(sessionToken: string, expectedRevision: number, inputPayload: unknown) {
  requireRevision(expectedRevision);
  const { access, row } = await applicantAccess(sessionToken);
  if (!isOpen(row)) fail(row.status === 'SUBMITTED' ? 'This Application is already submitted. Refresh to view the immutable submission.' : 'Application is not open for submission', 409, row.status === 'SUBMITTED' ? 'APPLICATION_ALREADY_SUBMITTED' : 'APPLICATION_NOT_OPEN');
  const payload = sanitizeApplicationDraft(inputPayload); payload.driverId = row.driver_id; payload.applicationId = row.application_id;
  const protectedSsn = await protectedSsnState(row.driver_id);
  const assessment = assessApplicationReadiness(payload, { protectedSsnVerified: protectedSsn.ready, submissionAuthorized: true });
  if (!assessment.submission.ready) {
    const missing = assessment.submission.missing.map(item => item.label);
    fail(`Application cannot be submitted: ${missing.join('; ')}`, 422, 'APPLICATION_NOT_READY_TO_SUBMIT');
  }
  const signedName = String(payload.signedName || '').trim();
  // The authoritative signature timestamp is server-generated. Client-provided signedAt is display/input metadata only.
  const signedAt = new Date().toISOString();
  // Hash the exact final payload persisted by submit_application_final_v1, including submitted=true.
  const submittedPayload = { ...payload, submitted: true, signedAt };
  const contentHash = createHash('sha256').update(JSON.stringify(submittedPayload)).digest('hex');
  try {
    await postgresRestRequest('rpc/submit_application_final_v1', { method: 'POST', body: {
      p_application_id: row.application_id, p_expected_version: expectedRevision, p_payload: submittedPayload,
      p_actor_type: 'APPLICANT', p_actor_id: access.driver_id, p_signature_name: signedName, p_signed_at: signedAt, p_content_hash: contentHash,
    } });
  } catch (error: any) {
    if (/Stale application revision/i.test(String(error?.message || ''))) fail('Another session saved a newer revision. Reload before submitting.', 409, 'STALE_REVISION');
    throw error;
  }
  return applicationEnvelope(await appRow(row.application_id));
}

export async function readApplicantConditionalOffer(sessionToken: string) {
  const { access, row } = await applicantAccess(sessionToken);
  const offers = await postgresRestRequest<any[]>(`conditional_offers?application_id=eq.${encodeURIComponent(row.application_id)}&carrier_id=eq.${encodeURIComponent(row.carrier_id)}&driver_id=eq.${encodeURIComponent(row.driver_id)}&status=in.(${APPLICANT_VISIBLE_OFFER_STATUSES.join(',')})&select=offer_id,status,current_version,expiration_at,updated_at&order=updated_at.desc&limit=1`);
  const offer = offers[0];
  if (!offer) return { offer: null, version: null, driverId: access.driver_id, applicationId: access.application_id };
  const versions = await postgresRestRequest<any[]>(`conditional_offer_versions?offer_id=eq.${encodeURIComponent(offer.offer_id)}&version_number=eq.${encodeURIComponent(String(offer.current_version))}&select=offer_version_id,version_number,terms,generated_at,signed_at,signature_metadata&limit=1`);
  const version = versions[0] || null;
  return { offer, version, driverId: access.driver_id, applicationId: access.application_id };
}

export async function respondApplicantConditionalOffer(sessionToken: string, offerId: string, response: unknown, candidateName: unknown) {
  const { access, row } = await applicantAccess(sessionToken);
  const normalizedResponse = String(response || '').trim().toUpperCase();
  if (!['ACCEPTED','DECLINED'].includes(normalizedResponse)) fail('Offer response must be ACCEPTED or DECLINED', 400, 'INVALID_OFFER_RESPONSE');
  const typedName = String(candidateName || '').trim();
  if (!typedName) fail('Typed candidate name is required for electronic offer response', 400, 'OFFER_SIGNATURE_REQUIRED');
  const offers = await postgresRestRequest<any[]>(`conditional_offers?offer_id=eq.${encodeURIComponent(offerId)}&application_id=eq.${encodeURIComponent(row.application_id)}&carrier_id=eq.${encodeURIComponent(row.carrier_id)}&driver_id=eq.${encodeURIComponent(row.driver_id)}&select=offer_id,hiring_cycle_id,status,current_version,expiration_at&limit=1`);
  const offer = offers[0];
  if (!offer) fail('Offer does not belong to this applicant session', 403, 'OFFER_BINDING_MISMATCH');
  await postgresRestRequest('rpc/respond_conditional_offer_v1', { method: 'POST', body: {
    p_offer_id: offer.offer_id, p_response: normalizedResponse, p_candidate_name: typedName,
    p_response_at: new Date().toISOString(), p_actor_id: access.driver_id, p_response_method: 'APPLICANT_SESSION', p_source_reference: null,
  } });
  if (normalizedResponse === 'ACCEPTED') {
    await postgresRestRequest('rpc/initialize_hire_prerequisites_v1', { method: 'POST', body: { p_hiring_cycle_id: offer.hiring_cycle_id, p_actor_id: access.driver_id } });
  }
  return readApplicantConditionalOffer(sessionToken);
}

