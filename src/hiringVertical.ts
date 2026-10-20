export const HIRING_STAGES = [
  'LEAD','CONTACTED','PREQUALIFIED','APPLICATION_INVITED','APPLICATION_IN_PROGRESS',
  'APPLICATION_SUBMITTED','RECRUITER_REVIEW','SCREENING','SAFETY_REVIEW','OFFER_PENDING',
  'OFFER_ACCEPTED','PREEMPLOYMENT_PENDING','ORIENTATION','READY_TO_HIRE','HIRED',
  'WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED',
  'REHIRE_REVIEW',
] as const;
export type HiringStage = typeof HIRING_STAGES[number];

export const SAFETY_DECISIONS = [
  'NOT_REVIEWED','APPROVED','APPROVED_WITH_CONDITIONS','MORE_INFORMATION_REQUIRED',
  'RETURN_TO_RECRUITING','SAFETY_HOLD','NOT_APPROVED',
] as const;
export type SafetyDecisionCode = typeof SAFETY_DECISIONS[number];

export const OFFER_STATUSES = ['NONE','DRAFT','READY_TO_SEND','PENDING_SIGNATURE','SENT','ACCEPTED','DECLINED','EXPIRED','VOID'] as const;
export type OfferStatus = typeof OFFER_STATUSES[number];
export const APPLICANT_ACTIONABLE_OFFER_STATUSES = ['READY_TO_SEND','PENDING_SIGNATURE'] as const;
export const APPLICANT_VISIBLE_OFFER_STATUSES = [...APPLICANT_ACTIONABLE_OFFER_STATUSES,'ACCEPTED','DECLINED'] as const;
export function isApplicantOfferActionable(status: string) { return (APPLICANT_ACTIONABLE_OFFER_STATUSES as readonly string[]).includes(String(status || '').toUpperCase()); }
export const EMPLOYMENT_STATUSES = ['NOT_EMPLOYED','READY_TO_HIRE','HIRED','EMPLOYED','SEPARATED'] as const;
export type EmploymentStatus = typeof EMPLOYMENT_STATUSES[number];
export const DISPATCH_STATES = ['NOT_EVALUATED','BLOCKED','REVIEW','READY'] as const;
export type DispatchEligibility = typeof DISPATCH_STATES[number];
export const WORK_ITEM_STATUSES = ['REQUIRED','NOT_REQUIRED','PENDING','AWAITING_EXTERNAL','SOURCE_PENDING','COMPLETE','BLOCKED','WAIVED_BY_AUTHORIZED_POLICY'] as const;
export type WorkItemStatus = typeof WORK_ITEM_STATUSES[number];
export const PROVIDER_STATES = ['INTERNAL','CONNECTED','NOT_CONNECTED','MANUAL_PATH','AWAITING_EXTERNAL','SOURCE_PENDING'] as const;
export type ProviderState = typeof PROVIDER_STATES[number];

export const HARD_FEDERAL_DISPATCH_GATE_CODES = ['CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE'] as const;
export type HardFederalDispatchGateCode = typeof HARD_FEDERAL_DISPATCH_GATE_CODES[number];
export function isHardFederalDispatchGate(code: string): code is HardFederalDispatchGateCode {
  return (HARD_FEDERAL_DISPATCH_GATE_CODES as readonly string[]).includes(String(code || '').toUpperCase());
}

export type HardFederalGatePolicy = { active:boolean; requiredForHire:false; requiredForDispatch:true; waiverAllowed:false };
export function canonicalHardFederalGatePolicy(code:string): HardFederalGatePolicy | null {
  return isHardFederalDispatchGate(code) ? { active:true, requiredForHire:false, requiredForDispatch:true, waiverAllowed:false } : null;
}
export function hardFederalGatePolicyValid(code:string, input:{active:boolean;requiredForHire:boolean;requiredForDispatch:boolean;waiverAllowed:boolean}): boolean {
  if (!isHardFederalDispatchGate(code)) return true;
  return input.active === true && input.requiredForHire === false && input.requiredForDispatch === true && input.waiverAllowed === false;
}

export const WAVE_C_SCREENING_CODES = ['MVR','PSP','CDLIS','CLEARINGHOUSE','MEDICAL','DRUG_TEST','PRIOR_EMPLOYER','ROAD_TEST'] as const;
export function screeningCodeIsDispatchOnlyFederal(code:string): boolean {
  return ['CLEARINGHOUSE','DRUG_TEST'].includes(String(code || '').toUpperCase());
}

export function dispatchWorkItemSatisfied(item: Pick<HiringWorkItem,'code'|'status'|'requiredForDispatch'>): boolean {
  const hardGate = isHardFederalDispatchGate(item.code);
  if (!hardGate && !item.requiredForDispatch) return true;
  if (hardGate) return item.status === 'COMPLETE';
  return ['COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY'].includes(item.status);
}

export type HiringWorkItem = {
  code: string;
  label: string;
  status: WorkItemStatus;
  ownerRole: string;
  providerState: ProviderState;
  requiredForHire: boolean;
  requiredForDispatch: boolean;
  sourceReference?: string;
  evidenceReference?: string;
  note?: string;
};

export type HiringState = {
  stage: HiringStage;
  applicationStatus: string;
  screeningStatus: string;
  safetyStatus: SafetyDecisionCode;
  offerStatus: OfferStatus;
  preemploymentStatus: string;
  orientationStatus: string;
  employmentStatus: EmploymentStatus;
  dispatchEligibility: DispatchEligibility;
};

export type HireReadiness = {
  ready: boolean;
  blockers: string[];
  missingCodes: string[];
};

export type EligibilityReason = {
  code: string;
  label: string;
  regulation?: string;
  sourceState?: string;
};
export type DispatchEligibilityDecision = {
  state: 'READY' | 'BLOCKED' | 'REVIEW';
  reasons: EligibilityReason[];
  evaluatedAt: string;
  driverId?: string;
  carrierId?: string;
  sourceVersions?: Record<string,string>;
};

const ACTIVE_PREHIRE_STAGES: HiringStage[] = [
  'LEAD','CONTACTED','PREQUALIFIED','APPLICATION_INVITED','APPLICATION_IN_PROGRESS','APPLICATION_SUBMITTED',
  'RECRUITER_REVIEW','SCREENING','SAFETY_REVIEW','OFFER_PENDING','OFFER_ACCEPTED','PREEMPLOYMENT_PENDING',
  'ORIENTATION','READY_TO_HIRE','REHIRE_REVIEW',
];
const SIDE_EXITS: HiringStage[] = ['WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED'];

const TRANSITIONS: Record<HiringStage, HiringStage[]> = {
  LEAD: ['CONTACTED', ...SIDE_EXITS],
  CONTACTED: ['PREQUALIFIED', ...SIDE_EXITS],
  PREQUALIFIED: ['APPLICATION_INVITED', ...SIDE_EXITS],
  APPLICATION_INVITED: ['APPLICATION_IN_PROGRESS','APPLICATION_SUBMITTED', ...SIDE_EXITS],
  APPLICATION_IN_PROGRESS: ['APPLICATION_SUBMITTED', ...SIDE_EXITS],
  APPLICATION_SUBMITTED: ['RECRUITER_REVIEW', ...SIDE_EXITS],
  RECRUITER_REVIEW: ['APPLICATION_IN_PROGRESS','SCREENING', ...SIDE_EXITS],
  SCREENING: ['SAFETY_REVIEW', ...SIDE_EXITS],
  SAFETY_REVIEW: ['RECRUITER_REVIEW','OFFER_PENDING','NOT_APPROVED', ...SIDE_EXITS.filter(s=>s!=='NOT_APPROVED')],
  OFFER_PENDING: ['OFFER_ACCEPTED','DECLINED', ...SIDE_EXITS.filter(s=>s!=='DECLINED')],
  OFFER_ACCEPTED: ['PREEMPLOYMENT_PENDING', ...SIDE_EXITS],
  PREEMPLOYMENT_PENDING: ['ORIENTATION','READY_TO_HIRE', ...SIDE_EXITS],
  ORIENTATION: ['READY_TO_HIRE', ...SIDE_EXITS],
  READY_TO_HIRE: ['HIRED', ...SIDE_EXITS],
  HIRED: [],
  WITHDRAWN: [],
  NO_RESPONSE: [],
  DECLINED: [],
  NOT_APPROVED: [],
  DUPLICATE_RESOLVED: [],
  POSITION_CLOSED: [],
  REHIRE_REVIEW: ['APPLICATION_INVITED','APPLICATION_IN_PROGRESS','APPLICATION_SUBMITTED', ...SIDE_EXITS],
};

export function canTransitionHiringStage(from: HiringStage, to: HiringStage) {
  return from === to || TRANSITIONS[from]?.includes(to) === true;
}

export function assertHiringStageTransition(from: HiringStage, to: HiringStage) {
  if (!HIRING_STAGES.includes(from) || !HIRING_STAGES.includes(to)) throw new Error('Unknown hiring stage');
  if (!canTransitionHiringStage(from, to)) throw Object.assign(new Error(`Hiring stage transition ${from} -> ${to} is not authorized`), { code: 'INVALID_HIRING_TRANSITION' });
}

export function isTerminalHiringStage(stage: HiringStage) {
  return stage === 'HIRED' || SIDE_EXITS.includes(stage);
}

export function isActiveHiringStage(stage: HiringStage) {
  return ACTIVE_PREHIRE_STAGES.includes(stage);
}

export function safetyDecisionAllowsHire(decision: SafetyDecisionCode) {
  return decision === 'APPROVED' || decision === 'APPROVED_WITH_CONDITIONS';
}

export function evaluateHireReadiness(input: {
  safetyDecision: SafetyDecisionCode;
  offerStatus: OfferStatus;
  workItems: HiringWorkItem[];
}): HireReadiness {
  const blockers: string[] = [];
  const missingCodes: string[] = [];
  if (!safetyDecisionAllowsHire(input.safetyDecision)) blockers.push(`Safety decision is ${input.safetyDecision}`);
  if (input.offerStatus !== 'ACCEPTED') blockers.push(`Offer is ${input.offerStatus}`);
  for (const item of input.workItems) {
    if (!item.requiredForHire) continue;
    if (item.status === 'COMPLETE' || item.status === 'NOT_REQUIRED' || item.status === 'WAIVED_BY_AUTHORIZED_POLICY') continue;
    blockers.push(`${item.label}: ${item.status}`);
    missingCodes.push(item.code);
  }
  return { ready: blockers.length === 0, blockers, missingCodes };
}

function eligibilityReasonFor(item: HiringWorkItem): EligibilityReason {
  if (item.code === 'CLEARINGHOUSE_ELIGIBLE') return { code:'CLEARINGHOUSE_QUERY_REQUIRED', label:'Clearinghouse pre-employment full query not complete', regulation:'49 CFR 382.701', sourceState:item.status };
  if (item.code === 'DRUG_TEST_NEGATIVE') return { code:'PREEMPLOYMENT_DRUG_TEST_REQUIRED', label:'Pre-employment drug test required', regulation:'49 CFR 382.301', sourceState:item.status };
  return { code:`REQUIREMENT_${item.code}`, label:item.label, sourceState:item.status };
}

export type AuthorizedDispatchRelease = {
  authorized: true;
  actorId: string;
  transactionId: string;
  releasedAt?: string;
};

export function evaluateDispatchEligibility(input: { workItems: HiringWorkItem[]; activeHoldCount?: number; driverId?: string; carrierId?: string; sourceVersions?: Record<string,string>; evaluatedAt?: string; authorizedRelease?: AuthorizedDispatchRelease }): DispatchEligibilityDecision {
  const reasons: EligibilityReason[] = [];
  if ((input.activeHoldCount || 0) > 0) reasons.push({ code:'ACTIVE_SAFETY_HOLD', label:`${input.activeHoldCount} active safety hold(s)` });
  for (const item of input.workItems) {
    if (!item.requiredForDispatch && !isHardFederalDispatchGate(item.code)) continue;
    if (!dispatchWorkItemSatisfied(item)) reasons.push(eligibilityReasonFor(item));
  }
  const release = input.authorizedRelease;
  const hasAuditableRelease = Boolean(release?.authorized && String(release.actorId || '').trim() && String(release.transactionId || '').trim());
  return {
    state: reasons.length ? 'BLOCKED' : hasAuditableRelease ? 'READY' : 'REVIEW',
    reasons: reasons.length ? reasons : hasAuditableRelease ? [] : [{ code:'FINAL_AUTHORIZED_RELEASE_REQUIRED', label:'All tracked dispatch prerequisites are satisfied; final authorized dispatch release is still required.' }],
    evaluatedAt: input.evaluatedAt || new Date().toISOString(),
    driverId: input.driverId, carrierId: input.carrierId, sourceVersions: input.sourceVersions,
  };
}

export function evaluateDispatchReadiness(input: { workItems: HiringWorkItem[]; activeHoldCount?: number }) {
  const decision = evaluateDispatchEligibility(input);
  return { state: decision.state as DispatchEligibility, reasons: decision.reasons.map(reason => reason.label), reasonCodes: decision.reasons.map(reason => reason.code) };
}

export function nextRequiredAction(state: HiringState, workItems: HiringWorkItem[] = []): string {
  if (state.stage === 'HIRED') return state.dispatchEligibility === 'READY' ? 'Employment active — dispatch eligible' : 'Hired — complete separate dispatch eligibility/release review';
  if (state.stage === 'LEAD') return 'Contact Driver and complete first-call screening';
  if (state.stage === 'CONTACTED') return 'Complete recruiter prequalification';
  if (state.stage === 'PREQUALIFIED') return 'Issue secure Driver Application access';
  if (state.stage === 'APPLICATION_INVITED') return 'Driver must open and begin the Application';
  if (state.stage === 'APPLICATION_IN_PROGRESS') return 'Driver must complete and submit the Application';
  if (state.stage === 'APPLICATION_SUBMITTED') return 'Recruiter review required';
  if (state.stage === 'RECRUITER_REVIEW') return 'Resolve recruiter review issues or launch screening';
  if (state.stage === 'SCREENING') {
    const item = workItems.find(x => !['COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY'].includes(x.status));
    return item ? `${item.label}: ${item.status}` : 'Send complete screening packet to Safety';
  }
  if (state.stage === 'SAFETY_REVIEW') return 'Safety decision required';
  if (state.stage === 'OFFER_PENDING') return 'Conditional offer requires candidate response';
  if (state.stage === 'OFFER_ACCEPTED') return 'Create pre-employment/orientation prerequisite set';
  if (state.stage === 'PREEMPLOYMENT_PENDING' || state.stage === 'ORIENTATION') {
    const item = workItems.find(x => x.requiredForHire && !['COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY'].includes(x.status));
    return item ? `${item.label}: ${item.status}` : 'All hire prerequisites complete — Ready to Hire';
  }
  if (state.stage === 'READY_TO_HIRE') return 'Authorized recruiter/HR must Commit Hire';
  if (state.stage === 'REHIRE_REVIEW') return 'Review historical Driver record and open the intended rehire Application cycle';
  if (isTerminalHiringStage(state.stage)) return `Hiring cycle closed: ${state.stage}`;
  return 'Review current hiring state';
}

export function defaultHiringState(stage: HiringStage = 'LEAD'): HiringState {
  return {
    stage,
    applicationStatus: stage === 'LEAD' ? 'DRAFT' : 'IN_PROGRESS',
    screeningStatus: 'NOT_STARTED',
    safetyStatus: 'NOT_REVIEWED',
    offerStatus: 'NONE',
    preemploymentStatus: 'NOT_STARTED',
    orientationStatus: 'NOT_STARTED',
    employmentStatus: 'NOT_EMPLOYED',
    dispatchEligibility: 'NOT_EVALUATED',
  };
}

export const DEFAULT_HIRE_PREREQUISITES: ReadonlyArray<Omit<HiringWorkItem,'status'>> = [
  { code:'APPLICATION_FINAL', label:'Final signed Driver Application', ownerRole:'Recruiting', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'SAFETY_APPROVED', label:'Safety approval permits hire', ownerRole:'Safety', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'CLEARINGHOUSE_ELIGIBLE', label:'Clearinghouse pre-employment result permits safety-sensitive use', ownerRole:'D&A / Safety', providerState:'NOT_CONNECTED', requiredForHire:false, requiredForDispatch:true },
  { code:'DRUG_TEST_NEGATIVE', label:'Pre-employment drug-test requirement satisfied', ownerRole:'D&A / Safety', providerState:'NOT_CONNECTED', requiredForHire:false, requiredForDispatch:true },
  { code:'MEDICAL_CURRENT', label:'Medical qualification current/source verified', ownerRole:'Safety', providerState:'SOURCE_PENDING', requiredForHire:true, requiredForDispatch:true },
  { code:'CDL_CURRENT', label:'CDL/license identity current/source verified', ownerRole:'Safety', providerState:'SOURCE_PENDING', requiredForHire:true, requiredForDispatch:true },
  { code:'MVR_REVIEW', label:'Required MVR reviewed', ownerRole:'Safety', providerState:'SOURCE_PENDING', requiredForHire:true, requiredForDispatch:true },
  { code:'PRIOR_EMPLOYER', label:'Prior-employer investigation state documented', ownerRole:'DQ Processor', providerState:'MANUAL_PATH', requiredForHire:false, requiredForDispatch:true },
  { code:'ROAD_TEST', label:'Road test/equivalent decision documented', ownerRole:'Safety', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'ORIENTATION_CHECKIN', label:'Orientation check-in completed', ownerRole:'Orientation', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'HOS_ELD_TRAINING', label:'HOS / ELD / PC training completed', ownerRole:'Safety / ELD', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'DVIR_TRAINING', label:'DVIR / inspection training completed', ownerRole:'Safety / Shop', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'ACCIDENT_TRAINING', label:'Accident/incident reporting training completed', ownerRole:'Safety', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'DA_POLICY_ACK', label:'D&A policy acknowledgement completed', ownerRole:'D&A / Safety', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'CARRIER_POLICIES', label:'Carrier policies acknowledged', ownerRole:'Safety / HR', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'FINAL_SAFETY_INTERVIEW', label:'Final Safety interview completed', ownerRole:'Safety Director', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:true },
  { code:'DRIVER_APP_LOGIN', label:'Driver app/login setup', ownerRole:'Operations', providerState:'INTERNAL', requiredForHire:false, requiredForDispatch:true },
  { code:'EQUIPMENT_PLANNING', label:'Equipment planning/assignment prepared', ownerRole:'Operations / Shop', providerState:'INTERNAL', requiredForHire:false, requiredForDispatch:true },
  { code:'PAYROLL_HR_HANDOFF', label:'Payroll/HR handoff created', ownerRole:'HR', providerState:'INTERNAL', requiredForHire:true, requiredForDispatch:false },
];

export function makeDefaultHireWorkItems(): HiringWorkItem[] {
  return DEFAULT_HIRE_PREREQUISITES.map(item => ({ ...item, status: item.providerState === 'NOT_CONNECTED' ? 'SOURCE_PENDING' : 'PENDING' }));
}

export function markHiredWithoutDispatchReady(state: HiringState): HiringState {
  if (state.stage !== 'READY_TO_HIRE') throw Object.assign(new Error('Commit Hire requires READY_TO_HIRE stage'), { code:'NOT_READY_TO_HIRE' });
  return { ...state, stage:'HIRED', employmentStatus:'HIRED', dispatchEligibility:'REVIEW' };
}

export function commitHireOutcome(input:{state:HiringState;workItems:HiringWorkItem[]}): HiringState {
  const readiness=evaluateHireReadiness({safetyDecision:input.state.safetyStatus,offerStatus:input.state.offerStatus,workItems:input.workItems});
  if (!readiness.ready || input.state.stage!=='READY_TO_HIRE') throw Object.assign(new Error('Commit Hire requires READY_TO_HIRE with all Hire gates satisfied'),{code:'NOT_READY_TO_HIRE'});
  const dispatch=evaluateDispatchEligibility({workItems:input.workItems});
  return {...input.state,stage:'HIRED',employmentStatus:'HIRED',dispatchEligibility:dispatch.state};
}
