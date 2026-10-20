export type ApplicationEvidenceRef = {
  documentId?: string;
  kind: string;
  displayName?: string;
  authority: 'SERVER' | 'BROWSER_LOCAL' | 'UNKNOWN';
  status: 'UPLOADED' | 'VERIFIED' | 'SELECTED_LOCAL' | 'PENDING' | 'MISSING';
};

export type ApplicationDraftPayload = {
  driverId: string;
  applicationId: string;
  lastSection: string;
  completed: string[];
  submitted: boolean;
  signedName: string;
  signedAt: string;
  fields: Record<string, string>;
  residences: Array<Record<string, unknown>>;
  employers: Array<Record<string, unknown>>;
  accidents: Array<Record<string, unknown>>;
  violations: Array<Record<string, unknown>>;
  documents: string[];
  evidence: ApplicationEvidenceRef[];
};

export type ReadinessRequirement = {
  code: string;
  label: string;
  satisfied: boolean;
  critical: boolean;
  family: 'DATA' | 'EVIDENCE' | 'PROTECTED_SSN' | 'SUBMISSION';
  missing?: string;
  weight?: number;
};

export type ApplicationReadiness = {
  scope: 'APPLICATION_READINESS_V1';
  percent: number;
  complete: boolean;
  broadComplete: false;
  requirements: ReadinessRequirement[];
  missing: ReadinessRequirement[];
  criticalBlockers: ReadinessRequirement[];
  data: { percent: number; complete: boolean; missing: ReadinessRequirement[] };
  evidence: { percent: number; ready: boolean; status: 'READY' | 'STORAGE_PENDING' | 'MISSING'; missing: ReadinessRequirement[] };
  protectedSsn: { ready: boolean; status: 'READY' | 'PROTECTED_CAPTURE_PENDING' };
  submission: { ready: boolean; status: 'H1_LOCKED' | 'READY' | 'BLOCKED' | 'SUBMITTED'; certificationReady: boolean; missing: ReadinessRequirement[] };
};

export const APPLICATION_READINESS_REQUIREMENT_CODES = ['IDENTITY_NAME','IDENTITY_DOB','CDL_IDENTITY','CONTACT','PHYSICAL_ADDRESS','RESIDENCE_ROWS','RESIDENCE_36_MONTH_COVERAGE','EMPLOYMENT_ROWS','EMPLOYMENT_36_MONTH_COVERAGE','CMV_LOOKBACK_ATTEST','DRIVING_EXPERIENCE','ACCIDENT_HISTORY','VIOLATION_HISTORY','LICENSE_ACTIONS','DRUG_ALCOHOL_DISCLOSURE','DUE_PROCESS_NOTICE','SCREENING_AUTH','PSP_AUTH','CLEARINGHOUSE_ACK','CONTACT_CONSENT','ESIGN_CONSENT','EVIDENCE_CDL_FRONT','EVIDENCE_CDL_BACK','PROTECTED_SSN','CERTIFICATION_SIGNATURE_READINESS','H1_SUBMISSION_AUTHORIZATION'] as const;

const SSN_KEY_PATTERN = /(ssn|socialsecurity|social_security|social-security)/i;
const OPEN_OBJECT = Object.prototype.toString;

function fail(message: string, status = 400): never {
  throw Object.assign(new Error(message), { status });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && OPEN_OBJECT.call(value) === '[object Object]';
}

export function stripProtectedSsnDeep<T = unknown>(value: T): T {
  if (Array.isArray(value)) return value.map(item => stripProtectedSsnDeep(item)) as T;
  if (!isPlainObject(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (SSN_KEY_PATTERN.test(key.replace(/\s+/g, ''))) continue;
    out[key] = stripProtectedSsnDeep(nested);
  }
  return out as T;
}

function asStringRecord(value: unknown): Record<string, string> {
  if (!isPlainObject(value)) return {};
  const clean = stripProtectedSsnDeep(value);
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(clean)) {
    if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') out[key] = String(item);
  }
  return out;
}

function asObjectArray(value: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return [];
  return value.filter(isPlainObject).map(item => stripProtectedSsnDeep(item));
}

function asEvidence(value: unknown): ApplicationEvidenceRef[] {
  if (!Array.isArray(value)) return [];
  const allowedAuthority = new Set(['SERVER', 'BROWSER_LOCAL', 'UNKNOWN']);
  const allowedStatus = new Set(['UPLOADED', 'VERIFIED', 'SELECTED_LOCAL', 'PENDING', 'MISSING']);
  return value.filter(isPlainObject).map(item => ({
    documentId: typeof item.documentId === 'string' ? item.documentId : undefined,
    kind: String(item.kind || '').trim().toUpperCase(),
    displayName: typeof item.displayName === 'string' ? item.displayName : undefined,
    authority: allowedAuthority.has(String(item.authority)) ? item.authority as ApplicationEvidenceRef['authority'] : 'UNKNOWN',
    status: allowedStatus.has(String(item.status)) ? item.status as ApplicationEvidenceRef['status'] : 'PENDING',
  })).filter(item => Boolean(item.kind));
}

export function sanitizeApplicationDraft(input: unknown): ApplicationDraftPayload {
  if (!isPlainObject(input)) fail('Application payload must be a JSON object');
  const fields = asStringRecord(input.fields);
  const lastSection = typeof input.lastSection === 'string' ? input.lastSection : 'welcome';
  const completed = Array.isArray(input.completed) ? input.completed.filter(v => typeof v === 'string').map(String).slice(0, 100) : [];
  const documents = Array.isArray(input.documents) ? input.documents.filter(v => typeof v === 'string').map(String).slice(0, 100) : [];
  return {
    driverId: typeof input.driverId === 'string' ? input.driverId : '',
    applicationId: typeof input.applicationId === 'string' ? input.applicationId : '',
    lastSection,
    completed,
    // H0 draft save is never a submission command. Client input cannot change this.
    submitted: false,
    signedName: typeof input.signedName === 'string' ? input.signedName.slice(0, 200) : '',
    signedAt: typeof input.signedAt === 'string' ? input.signedAt.slice(0, 80) : '',
    fields,
    residences: asObjectArray(input.residences).slice(0, 50),
    employers: asObjectArray(input.employers).slice(0, 100),
    accidents: asObjectArray(input.accidents).slice(0, 50),
    violations: asObjectArray(input.violations).slice(0, 100),
    documents,
    evidence: asEvidence(input.evidence).slice(0, 100),
  };
}

function nonBlank(value: unknown) { return Boolean(String(value ?? '').trim()); }
function yes(value: unknown) { return String(value ?? '').trim().toLowerCase() === 'yes'; }

function monthOrdinal(value: unknown, asOf: Date, blankMeansPresent = false): number | null {
  const raw = String(value ?? '').trim();
  const current = asOf.getUTCFullYear() * 12 + asOf.getUTCMonth();
  if (!raw || /^present$/i.test(raw)) return blankMeansPresent ? current : null;
  const match = raw.match(/^(\d{4})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || month < 1 || month > 12) return null;
  return year * 12 + (month - 1);
}

export function historyCoverage(rows: Array<Record<string, unknown>>, months: number, kind: 'employment' | 'residence', asOf = new Date()) {
  const current = asOf.getUTCFullYear() * 12 + asOf.getUTCMonth();
  const first = current - (months - 1);
  const covered = new Set<number>();
  for (const row of rows) {
    const start = monthOrdinal(kind === 'employment' ? row.start : row.from, asOf);
    const finish = monthOrdinal(kind === 'employment' ? row.end : row.to, asOf, true);
    if (start === null || finish === null) continue;
    const lo = Math.min(start, finish);
    const hi = Math.max(start, finish);
    for (let month = Math.max(lo, first); month <= Math.min(hi, current); month++) covered.add(month);
  }
  const missing: number[] = [];
  for (let month = first; month <= current; month++) if (!covered.has(month)) missing.push(month);
  return { covered: months - missing.length, total: months, missing };
}

function authoritativeEvidence(payload: ApplicationDraftPayload, kind: string) {
  return payload.evidence.some(item => item.kind === kind && item.authority === 'SERVER' && (item.status === 'UPLOADED' || item.status === 'VERIFIED') && Boolean(item.documentId));
}

function dataRequirements(payload: ApplicationDraftPayload, asOf: Date): ReadinessRequirement[] {
  const f = payload.fields;
  const residenceCoverage = historyCoverage(payload.residences, 36, 'residence', asOf);
  const employmentCoverage = historyCoverage(payload.employers, 36, 'employment', asOf);
  const residenceRowsComplete = payload.residences.length > 0 && payload.residences.every(row => nonBlank(row.address) && nonBlank(row.city) && nonBlank(row.state) && nonBlank(row.from));
  const employerRowsComplete = payload.employers.length > 0 && payload.employers.every(row => nonBlank(row.company) && nonBlank(row.start) && nonBlank(row.end) && nonBlank(row.position) && nonBlank(row.reason));
  const req = (code: string, label: string, satisfied: boolean, critical = false, weight = 1): ReadinessRequirement => ({ code, label, satisfied, critical, family: 'DATA', missing: satisfied ? undefined : label, weight });
  return [
    req('IDENTITY_NAME', 'Legal first and last name', nonBlank(f.firstName) && nonBlank(f.lastName), true, 5),
    req('IDENTITY_DOB', 'Date of birth', nonBlank(f.dob), true, 4),
    req('CDL_IDENTITY', 'CDL state, number, class and expiration', nonBlank(f.cdlState) && nonBlank(f.cdlNumber) && nonBlank(f.licenseClass) && nonBlank(f.cdlExpiration), true, 9),
    req('CONTACT', 'Phone and email', nonBlank(f.phone) && nonBlank(f.email), false, 4),
    req('PHYSICAL_ADDRESS', 'Physical address, city, state and ZIP', nonBlank(f.address) && nonBlank(f.city) && nonBlank(f.state) && nonBlank(f.zip), false, 4),
    req('RESIDENCE_ROWS', 'Residence entries include address/city/state/from', residenceRowsComplete, true, 5),
    req('RESIDENCE_36_MONTH_COVERAGE', 'Residence history covers the preceding 36 months without gaps', residenceCoverage.missing.length === 0, true, 6),
    req('EMPLOYMENT_ROWS', 'Employment/activity entries include company/activity, dates, position/type and reason/status', employerRowsComplete, true, 8),
    req('EMPLOYMENT_36_MONTH_COVERAGE', 'Employment/activity history covers the preceding 36 months without unexplained gaps', employmentCoverage.missing.length === 0, true, 8),
    req('CMV_LOOKBACK_ATTEST', 'CMV-driving employer lookback attestation', yes(f.cmvHistory10Attest), false, 4),
    req('DRIVING_EXPERIENCE', 'Driving experience, equipment and team preference', nonBlank(f.yearsTractor) && nonBlank(f.equipmentExperience) && nonBlank(f.teamWilling), false, 5),
    req('ACCIDENT_HISTORY', 'Accident history or none certification', payload.accidents.length > 0 || yes(f.noAccidents), false, 4),
    req('VIOLATION_HISTORY', 'Violation history or none certification', payload.violations.length > 0 || yes(f.noViolations), false, 4),
    req('LICENSE_ACTIONS', 'License suspension/revocation disclosure', f.licenseAction === 'No' || (f.licenseAction === 'Yes' && nonBlank(f.licenseActionDetail)), false, 3),
    req('DRUG_ALCOHOL_DISCLOSURE', 'Drug & alcohol disclosure response', nonBlank(f.daDisclosure) && nonBlank(f.sapDisclosure), true, 5),
    req('DUE_PROCESS_NOTICE', 'Previous-employer investigation / due-process acknowledgement', yes(f.authPrevEmployer), true, 6),
    req('SCREENING_AUTH', 'MVR/background authorization', yes(f.authMvr), false, 4),
    req('PSP_AUTH', 'PSP disclosure/authorization', yes(f.authPsp), false, 4),
    req('CLEARINGHOUSE_ACK', 'Clearinghouse consent-process acknowledgement', yes(f.clearinghouseAck), false, 4),
    req('CONTACT_CONSENT', 'Communication consent', yes(f.authContact), false, 1),
    req('ESIGN_CONSENT', 'Electronic records / e-sign consent', yes(f.eSignConsent), false, 3),
  ];
}

export function assessApplicationReadiness(input: ApplicationDraftPayload, options: { asOf?: Date; protectedSsnVerified?: boolean; submissionAuthorized?: boolean; alreadySubmitted?: boolean } = {}): ApplicationReadiness {
  const payload = sanitizeApplicationDraft(input);
  const asOf = options.asOf || new Date();
  const data = dataRequirements(payload, asOf);
  const totalWeight = data.reduce((sum, item) => sum + (item.weight || 0), 0);
  const satisfiedWeight = data.filter(item => item.satisfied).reduce((sum, item) => sum + (item.weight || 0), 0);
  const dataPercent = totalWeight ? Math.round((satisfiedWeight / totalWeight) * 100) : 0;
  const dataMissing = data.filter(item => !item.satisfied);
  const dataCritical = dataMissing.filter(item => item.critical);
  const dataComplete = dataPercent === 100 && dataCritical.length === 0;

  const evidence: ReadinessRequirement[] = [
    { code: 'EVIDENCE_CDL_FRONT', label: 'Authoritative CDL front evidence uploaded to server storage', satisfied: authoritativeEvidence(payload, 'CDL_FRONT'), critical: true, family: 'EVIDENCE' as const },
    { code: 'EVIDENCE_CDL_BACK', label: 'Authoritative CDL back evidence uploaded to server storage', satisfied: authoritativeEvidence(payload, 'CDL_BACK'), critical: true, family: 'EVIDENCE' as const },
  ].map(item => ({ ...item, missing: item.satisfied ? undefined : item.label }));
  const evidenceMissing = evidence.filter(item => !item.satisfied);
  const evidencePercent = evidence.length ? Math.round(((evidence.length - evidenceMissing.length) / evidence.length) * 100) : 0;
  const evidenceReady = evidenceMissing.length === 0;
  const hasLocalEvidence = payload.evidence.some(item => item.authority === 'BROWSER_LOCAL' || item.status === 'SELECTED_LOCAL') || payload.documents.length > 0 || nonBlank(payload.fields.cdlFrontName) || nonBlank(payload.fields.cdlBackName);

  const ssnReady = options.protectedSsnVerified === true;
  const ssnReq: ReadinessRequirement = {
    code: 'PROTECTED_SSN',
    label: 'Protected SSN capture through the restricted server-side PII path',
    satisfied: ssnReady,
    critical: true,
    family: 'PROTECTED_SSN',
    missing: ssnReady ? undefined : 'Protected SSN capture pending; final submission remains unavailable',
  };

  const certificationReady = yes(payload.fields.certifyTruth) && nonBlank(payload.signedName);
  const certificationReq: ReadinessRequirement = {
    code: 'CERTIFICATION_SIGNATURE_READINESS',
    label: 'Certification acknowledgement and typed legal signature are present for the future authorized submit transaction',
    satisfied: certificationReady,
    critical: true,
    family: 'SUBMISSION',
    missing: certificationReady ? undefined : 'Certification/signature readiness pending',
  };
  const submissionAuthorized = options.submissionAuthorized === true;
  const h1Req: ReadinessRequirement = {
    code: 'H1_SUBMISSION_AUTHORIZATION',
    label: 'Final signed submission transaction is Architect-authorized and implemented',
    satisfied: submissionAuthorized || options.alreadySubmitted === true,
    critical: true,
    family: 'SUBMISSION',
    missing: submissionAuthorized || options.alreadySubmitted === true ? undefined : 'H1 final signed submission is locked in SAFE-STEP 05',
  };

  const submissionReady = dataComplete && ssnReady && certificationReady && submissionAuthorized;
  const requirements = [...data, ...evidence, ssnReq, certificationReq, h1Req];
  const missing = requirements.filter(item => !item.satisfied);
  const criticalBlockers = missing.filter(item => item.critical);

  return {
    scope: 'APPLICATION_READINESS_V1',
    // Backward-compatible percent/complete are explicitly DATA DRAFT completeness only.
    percent: dataPercent,
    complete: dataComplete,
    broadComplete: false,
    requirements,
    missing,
    criticalBlockers,
    data: { percent: dataPercent, complete: dataComplete, missing: dataMissing },
    evidence: {
      percent: evidencePercent,
      ready: evidenceReady,
      status: evidenceReady ? 'READY' : hasLocalEvidence ? 'STORAGE_PENDING' : 'MISSING',
      missing: evidenceMissing,
    },
    protectedSsn: { ready: ssnReady, status: ssnReady ? 'READY' : 'PROTECTED_CAPTURE_PENDING' },
    submission: {
      ready: options.alreadySubmitted === true || submissionReady,
      status: options.alreadySubmitted === true ? 'SUBMITTED' : !submissionAuthorized ? 'H1_LOCKED' : submissionReady ? 'READY' : 'BLOCKED',
      certificationReady,
      missing: [
        ...(!dataComplete ? dataMissing : []),
        ...(!ssnReady ? [ssnReq] : []),
        ...(!certificationReady ? [certificationReq] : []),
        ...(!submissionAuthorized ? [h1Req] : []),
      ],
    },
  };
}
