import { auth } from './lib/firebase';
import type { ApplicationDraftPayload, ApplicationReadiness } from './applicationReadiness';



export type CarrierApplicationProfile = {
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
  application_address_kind: 'PHYSICAL' | 'MAILING';
  updated_by_uid: string;
  created_at: string;
  updated_at: string;
};
export type CarrierApplicationAddress = { kind:'PHYSICAL'|'MAILING'; line1:string; line2:string|null; city:string; state:string; postalCode:string };
export type CarrierApplicationProfileView = {
  carrier_id:string; legal_name:string; dba_name:string|null; usdot_number:string|null; mc_number:string|null;
  profile:CarrierApplicationProfile|null;
  applicationProfileComplete:boolean; applicationAddressComplete:boolean;
  missingApplicationProfileFields:string[]; effectiveApplicationAddress:CarrierApplicationAddress|null;
};

export type DriverIdentityCandidate = {
  driverId: string;
  firstName: string;
  lastName: string;
  phoneMasked: string;
  emailMasked: string;
  cdlState?: string;
  cdlMasked?: string;
  lifecycleStatus: string;
  openApplicationId?: string | null;
  openApplicationStatus?: string | null;
  score: number;
  reasons: string[];
  priorApplicationCount: number;
  priorEmploymentCount: number;
  lastEmploymentStartedAt?: string | null;
  lastEmploymentEndedAt?: string | null;
  lastSeparationSummary?: string | null;
  rehireCandidate: boolean;
  activeHiringCycleId?: string | null;
  activeHiringStage?: string | null;
};

export type RecruitingResolution = {
  carrierId: string; driverId: string; applicationId: string; hiringCycleId: string;
  identityClass: 'NEW'|'EXISTING'|'REHIRE'; applicationStatus: string; hiringStage: string; nextRequiredAction: string;
  createdDriver: boolean; createdApplication: boolean;
};

export type ApplicationEnvelope = {
  application: { application_id: string; carrier_id: string; driver_id: string; status: string; current_version: number; updated_at: string };
  driver: { driver_id: string; legal_first_name?: string; legal_last_name?: string; phone?: string; email?: string; cdl_number?: string; cdl_state?: string };
  carrier: { carrier_id: string; legal_name: string; dba_name?: string | null; timezone?: string; usdot_number?:string|null; mc_number?:string|null; applicationProfile?:CarrierApplicationProfile|null; applicationProfileComplete?:boolean; applicationAddressComplete?:boolean; missingApplicationProfileFields?:string[]; effectiveApplicationAddress?:CarrierApplicationAddress|null };
  payload: any;
  revision: number;
  updatedAt: string;
  assessment: ApplicationReadiness;
  protectedSsn?: { ready: boolean; last4: string | null; capturedAt: string | null };
  hiringCycle?: { hiring_cycle_id:string; stage:string; row_version:number; next_required_action?:string } | null;
  submissions?: Array<{ application_submission_id:string; application_version_id:string; submission_number:number; signer_name:string; signed_at:string; content_hash:string; submitted_at:string }>;
  latestSubmission?: { application_submission_id:string; application_version_id:string; submission_number:number; signer_name:string; signed_at:string; content_hash:string; submitted_at:string } | null;
  applicationHistory?: Array<{ application_submission_id:string; application_version_id:string; submission_number:number; version_number:number|null; signer_name:string; signed_at:string; content_hash:string; submitted_at:string; changedSections:string[]; changedFieldCount:number }>;
  reviewIssues?: Array<{ application_review_issue_id:string; hiring_cycle_id:string; application_id:string; issue_code:string; label:string; status:string; field_reference?:string|null; detail?:string|null; created_at:string; updated_at:string }>;
  recruitingResolution?: RecruitingResolution;
};

// Work-queue RPC projection: no historical submissions, protected state or detail collections.
// ApplicationEnvelope is reserved for the hydrated staff/applicant detail endpoints.
export type ApplicationWorkQueueItem = {
  application: { application_id:string; tenant_id:string; carrier_id:string; driver_id:string; status:string; current_version:number; created_at:string; updated_at:string; readiness_state?:ApplicationReadiness|null };
  driver: { driver_id:string; tenant_id:string; legal_first_name:string|null; legal_last_name:string|null; phone:string|null; email:string|null; cdl_number:string|null; cdl_state:string|null };
  carrier: { carrier_id:string; tenant_id:string; legal_name:string; dba_name:string|null; timezone:string|null };
  payload: ApplicationDraftPayload;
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

async function json(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status, code: body.code, requestId: body.requestId || res.headers.get('X-Request-Id') || undefined });
  return body;
}
async function staffHeaders() {
  const user = auth?.currentUser;
  if (!user) throw new Error('Authenticated staff session required');
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` };
}
export async function resolveStaffApplication(input: Record<string, unknown>): Promise<ApplicationEnvelope> {
  return json(await fetch('/api/application?action=staff-resolve', { method: 'POST', headers: await staffHeaders(), body: JSON.stringify(input) }));
}
export async function searchDriverIdentityCandidates(input: Record<string, unknown>): Promise<DriverIdentityCandidate[]> {
  return json(await fetch('/api/application?action=staff-identity-search', { method: 'POST', headers: await staffHeaders(), body: JSON.stringify(input) }));
}
export async function listApplicationCenterCarriers(): Promise<CarrierApplicationProfileView[]> {
  return json(await fetch('/api/application?action=staff-application-center-carriers', { headers: await staffHeaders() }));
}
export async function readCarrierApplicationProfile(carrierId: string): Promise<CarrierApplicationProfileView> {
  return json(await fetch(`/api/application?action=staff-carrier-application-profile&carrierId=${encodeURIComponent(carrierId)}`, { headers: await staffHeaders() }));
}
export async function upsertCarrierApplicationProfile(carrierId: string, profile: Partial<CarrierApplicationProfile>): Promise<CarrierApplicationProfileView> {
  return json(await fetch('/api/application?action=staff-carrier-application-profile-upsert', { method:'POST', headers: await staffHeaders(), body: JSON.stringify({ carrierId, profile }) }));
}
export async function listStaffApplications(carrierId: string, page = 1, pageSize = 100): Promise<ApplicationWorkQueuePage> {
  return json(await fetch(`/api/application?action=staff-list&carrierId=${encodeURIComponent(carrierId)}&page=${encodeURIComponent(String(page))}&pageSize=${encodeURIComponent(String(pageSize))}`, { headers: await staffHeaders() }));
}
export async function listAllStaffApplications(carrierId: string, pageSize = 250): Promise<ApplicationWorkQueueItem[]> {
  const items: ApplicationWorkQueueItem[] = [];
  let page = 1;
  for (;;) {
    const result = await listStaffApplications(carrierId, page, pageSize);
    items.push(...result.items);
    if (!result.hasMore) return items;
    page += 1;
    if (page > 100) throw new Error('Application pagination exceeded 100 pages; aborting to avoid an unbounded queue request.');
  }
}
export async function readStaffApplication(applicationId: string, carrierId: string): Promise<ApplicationEnvelope> {
  return json(await fetch(`/api/application?action=staff-read&applicationId=${encodeURIComponent(applicationId)}&carrierId=${encodeURIComponent(carrierId)}`, { headers: await staffHeaders() }));
}
export async function readCurrentStaffApplication(driverId: string, carrierId: string): Promise<ApplicationEnvelope> {
  return json(await fetch(`/api/application?action=staff-read-current&driverId=${encodeURIComponent(driverId)}&carrierId=${encodeURIComponent(carrierId)}`, { headers: await staffHeaders() }));
}
export async function saveStaffApplication(applicationId: string, carrierId: string, expectedRevision: number, payload: unknown): Promise<ApplicationEnvelope> {
  return json(await fetch('/api/application?action=staff-save', { method: 'POST', headers: await staffHeaders(), body: JSON.stringify({ applicationId, carrierId, expectedRevision, payload }) }));
}
export async function createStaffInvitation(applicationId: string, carrierId: string) {
  return json(await fetch('/api/application?action=invite-create', { method: 'POST', headers: await staffHeaders(), body: JSON.stringify({ applicationId, carrierId }) }));
}
export async function reissueStaffInvitation(applicationId: string, carrierId: string) {
  return json(await fetch('/api/application?action=invite-reissue', { method: 'POST', headers: await staffHeaders(), body: JSON.stringify({ applicationId, carrierId }) }));
}
export async function exchangeApplicantToken(token: string) {
  return json(await fetch('/api/application?action=applicant-exchange', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }));
}
export async function readApplicantApplication(): Promise<ApplicationEnvelope> {
  return json(await fetch('/api/application?action=applicant-read', { credentials: 'same-origin' }));
}
export async function saveApplicantApplication(expectedRevision: number, payload: unknown): Promise<ApplicationEnvelope> {
  return json(await fetch('/api/application?action=applicant-save', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedRevision, payload }) }));
}

export async function captureApplicantProtectedSsn(ssn: string): Promise<{status:string;last4:string;applicationId:string;driverId:string}> {
  return json(await fetch('/api/application?action=applicant-protected-ssn', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ssn }) }));
}
export async function submitApplicantApplication(expectedRevision: number, payload: unknown): Promise<ApplicationEnvelope> {
  return json(await fetch('/api/application?action=applicant-submit', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedRevision, payload }) }));
}

export type ApplicantOfferEnvelope = {
  offer: null | { offer_id:string; status:string; current_version:number; expiration_at?:string|null; updated_at:string };
  version: null | { offer_version_id:string; version_number:number; terms:any; generated_at:string; signed_at?:string|null; signature_metadata?:any };
  driverId:string; applicationId:string;
};
export async function readApplicantConditionalOffer(): Promise<ApplicantOfferEnvelope> {
  return json(await fetch('/api/application?action=applicant-offer-read', { credentials: 'same-origin' }));
}
export async function respondApplicantConditionalOffer(offerId:string,response:'ACCEPTED'|'DECLINED',candidateName:string): Promise<ApplicantOfferEnvelope> {
  return json(await fetch('/api/application?action=applicant-offer-respond', { method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'}, body:JSON.stringify({offerId,response,candidateName}) }));
}

