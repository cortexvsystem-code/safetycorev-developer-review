export const RESTRICTED_DA_REQUIREMENT_CODES = [
  'CLEARINGHOUSE', 'CLEARINGHOUSE_ELIGIBLE', 'DRUG_TEST', 'DRUG_TEST_NEGATIVE',
] as const;

export type ComplianceEvidenceRecord = {
  evidenceId: string;
  tenantId: string;
  carrierId: string;
  driverId: string;
  applicationId?: string | null;
  hiringCycleId?: string | null;
  evidenceType: string;
  sourceKind: 'DOCUMENT' | 'MANUAL_AUTHORITY' | 'PROVIDER';
  sourceReference: string;
  observedAt: string;
  status: 'VERIFIED' | 'REJECTED' | 'REVOKED' | 'SUPERSEDED';
  recordedBy: string;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  metadata?: Record<string, unknown>;
};

const EVIDENCE_TYPES: Record<string, string[]> = {
  MVR: ['MVR'],
  MVR_REVIEW: ['MVR'],
  PSP: ['PSP'],
  CDLIS: ['CDLIS', 'CDL'],
  CDL_CURRENT: ['CDLIS', 'CDL'],
  CLEARINGHOUSE: ['CLEARINGHOUSE_QUERY'],
  CLEARINGHOUSE_ELIGIBLE: ['CLEARINGHOUSE_QUERY'],
  MEDICAL: ['MEDICAL_CERTIFICATE', 'MED_CARD'],
  MEDICAL_CURRENT: ['MEDICAL_CERTIFICATE', 'MED_CARD'],
  DRUG_TEST: ['PREEMPLOYMENT_DRUG_TEST', 'PREEMPLOYMENT_DRUG_TEST_EXCEPTION'],
  DRUG_TEST_NEGATIVE: ['PREEMPLOYMENT_DRUG_TEST', 'PREEMPLOYMENT_DRUG_TEST_EXCEPTION'],
  PRIOR_EMPLOYER: ['PRIOR_EMPLOYER_INVESTIGATION', 'VOE'],
  ROAD_TEST: ['ROAD_TEST'],
};

const DOCUMENT_TYPES_BY_EVIDENCE_TYPE: Record<string, readonly string[]> = {
  MVR: ['MVR'],
  PSP: ['PSP'],
  CDL: ['CDL','CDLIS'],
  CDLIS: ['CDL','CDLIS'],
  MEDICAL_CERTIFICATE: ['MEDICAL_CERTIFICATE','MED_CARD'],
  MED_CARD: ['MEDICAL_CERTIFICATE','MED_CARD'],
  CLEARINGHOUSE_QUERY: ['CLEARINGHOUSE_QUERY'],
  PREEMPLOYMENT_DRUG_TEST: ['PREEMPLOYMENT_DRUG_TEST'],
  PREEMPLOYMENT_DRUG_TEST_EXCEPTION: ['PREEMPLOYMENT_DRUG_TEST_EXCEPTION'],
  PRIOR_EMPLOYER_INVESTIGATION: ['PRIOR_EMPLOYER_INVESTIGATION','VOE'],
  VOE: ['PRIOR_EMPLOYER_INVESTIGATION','VOE'],
  ROAD_TEST: ['ROAD_TEST'],
};

export function expectedDocumentTypesForEvidenceType(evidenceType: string): readonly string[] {
  return DOCUMENT_TYPES_BY_EVIDENCE_TYPE[String(evidenceType || '').toUpperCase()] || [];
}

export type CanonicalDocumentEvidenceDescriptor = {
  documentType?: string | null;
  driverBound: boolean;
  applicationBound?: boolean;
  cycleBound?: boolean;
  verifiedVersion?: { version?: number | string | null; verifiedBy?: string | null; verifiedAt?: string | null } | null;
};

export function validateDocumentEvidenceDescriptor(evidenceType: string, document: CanonicalDocumentEvidenceDescriptor | null | undefined) {
  if (!document) return { ok:false as const, code:'EVIDENCE_DOCUMENT_NOT_FOUND', message:'Canonical document evidence is missing.' };
  const expectedTypes = expectedDocumentTypesForEvidenceType(evidenceType);
  const actualType = String(document.documentType || '').toUpperCase();
  if (!expectedTypes.length || !expectedTypes.includes(actualType)) return { ok:false as const, code:'EVIDENCE_DOCUMENT_TYPE_MISMATCH', message:`Document type ${actualType || 'UNKNOWN'} cannot prove ${evidenceType}.` };
  if (!document.driverBound || (!document.applicationBound && !document.cycleBound)) return { ok:false as const, code:'EVIDENCE_DOCUMENT_BINDING_MISMATCH', message:'Document is not bound to the same Driver and Application/Hiring Cycle.' };
  const version = document.verifiedVersion;
  if (!version || !String(version.verifiedBy || '').trim() || !String(version.verifiedAt || '').trim()) return { ok:false as const, code:'EVIDENCE_DOCUMENT_NOT_VERIFIED', message:'The relied-on canonical document version is not verified.' };
  return { ok:true as const, documentVersion:String(version.version ?? '') };
}

export function expectedEvidenceTypes(requirementCode: string): string[] {
  return EVIDENCE_TYPES[String(requirementCode || '').toUpperCase()] || [];
}

export function isRestrictedDaRequirement(requirementCode: string): boolean {
  return (RESTRICTED_DA_REQUIREMENT_CODES as readonly string[]).includes(String(requirementCode || '').toUpperCase());
}
export function isRestrictedDaEvidenceType(evidenceType: string): boolean {
  return ['CLEARINGHOUSE_QUERY','PREEMPLOYMENT_DRUG_TEST','PREEMPLOYMENT_DRUG_TEST_EXCEPTION'].includes(String(evidenceType || '').toUpperCase());
}

export function requiresCanonicalEvidenceForCompletion(input: { providerState?: string; requirementCode?: string }): boolean {
  const provider = String(input.providerState || '').toUpperCase();
  return isRestrictedDaRequirement(input.requirementCode || '') || !['', 'INTERNAL'].includes(provider);
}

export type EvidenceBindingCheck = {
  carrierId: string;
  driverId: string;
  applicationId?: string | null;
  hiringCycleId?: string | null;
  requirementCode: string;
};

export function validateComplianceEvidenceBinding(record: ComplianceEvidenceRecord | null | undefined, expected: EvidenceBindingCheck) {
  if (!record) return { ok: false as const, code: 'INVALID_EVIDENCE_REFERENCE', message: 'Evidence reference does not resolve to a canonical evidence record.' };
  if (record.status !== 'VERIFIED') return { ok: false as const, code: 'EVIDENCE_NOT_VERIFIED', message: `Evidence is ${record.status}, not VERIFIED.` };
  if (record.carrierId !== expected.carrierId) return { ok: false as const, code: 'EVIDENCE_CARRIER_MISMATCH', message: 'Evidence belongs to a different carrier.' };
  if (record.driverId !== expected.driverId) return { ok: false as const, code: 'EVIDENCE_DRIVER_MISMATCH', message: 'Evidence belongs to a different Driver.' };
  if (expected.applicationId && record.applicationId !== expected.applicationId) return { ok: false as const, code: 'EVIDENCE_APPLICATION_MISMATCH', message: 'Evidence belongs to a different Application.' };
  if (expected.hiringCycleId && record.hiringCycleId !== expected.hiringCycleId) return { ok: false as const, code: 'EVIDENCE_CYCLE_MISMATCH', message: 'Evidence belongs to a different Hiring Cycle.' };
  const allowed = expectedEvidenceTypes(expected.requirementCode);
  if (allowed.length && !allowed.includes(String(record.evidenceType || '').toUpperCase())) return { ok: false as const, code: 'EVIDENCE_TYPE_MISMATCH', message: `Evidence type ${record.evidenceType} cannot satisfy ${expected.requirementCode}.` };

  const metadata = record.metadata || {};
  const code = String(expected.requirementCode || '').toUpperCase();
  if (code === 'CLEARINGHOUSE' || code === 'CLEARINGHOUSE_ELIGIBLE') {
    const result = String(metadata.resultState || metadata.result_state || '').toUpperCase();
    const queryType = String(metadata.queryType || metadata.query_type || '').toUpperCase();
    const consent = String(metadata.consentState || metadata.consent_state || '').toUpperCase();
    if (!['NOT_PROHIBITED', 'DRIVER_NOT_PROHIBITED'].includes(result)) return { ok: false as const, code: 'CLEARINGHOUSE_RESULT_NOT_PERMISSIVE', message: 'Clearinghouse evidence does not establish NOT PROHIBITED.' };
    if (queryType !== 'FULL') return { ok: false as const, code: 'CLEARINGHOUSE_FULL_QUERY_REQUIRED', message: 'Pre-employment Clearinghouse evidence must document a full query.' };
    if (consent !== 'OBTAINED') return { ok: false as const, code: 'CLEARINGHOUSE_CONSENT_REQUIRED', message: 'Clearinghouse evidence must document required consent.' };
  }
  if (code === 'DRUG_TEST' || code === 'DRUG_TEST_NEGATIVE') {
    if (String(record.evidenceType).toUpperCase() === 'PREEMPLOYMENT_DRUG_TEST') {
      const result = String(metadata.resultState || metadata.result_state || '').toUpperCase();
      if (result !== 'VERIFIED_NEGATIVE') return { ok: false as const, code: 'PREEMPLOYMENT_DRUG_TEST_NEGATIVE_REQUIRED', message: 'Drug-test evidence must be VERIFIED_NEGATIVE.' };
    } else {
      const state = String(metadata.verificationState || metadata.verification_state || '').toUpperCase();
      const basis = String(metadata.regulatoryBasis || metadata.regulatory_basis || '').toUpperCase();
      const ref = String(metadata.verificationReference || metadata.verification_reference || '').trim();
      if (state !== 'VERIFIED' || !basis.includes('382.301') || !ref) return { ok: false as const, code: 'DRUG_TEST_EXCEPTION_NOT_VERIFIED', message: '382.301(b) exception evidence is incomplete or unverified.' };
    }
  }
  return { ok: true as const };
}
