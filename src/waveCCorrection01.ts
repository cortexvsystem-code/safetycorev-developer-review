export const CANONICAL_SCREENING_CODES = [
  'MVR','PSP','CDLIS','CLEARINGHOUSE','MEDICAL','DRUG_TEST','PRIOR_EMPLOYER','ROAD_TEST',
] as const;

export type CanonicalScreeningCode = typeof CANONICAL_SCREENING_CODES[number];
export type ScreeningLedgerRow = { item_code?: unknown };

export type SafetyHandoffValidation =
  | { ok: true; missingCodes: [] }
  | { ok: false; errorCode: 'SCREENING_STAGE_REQUIRED'|'SCREENING_LEDGER_INCOMPLETE'; missingCodes: string[] };

export function validateSafetyHandoff(stage: unknown, rows: readonly ScreeningLedgerRow[] | null | undefined): SafetyHandoffValidation {
  if (String(stage ?? '').trim().toUpperCase() !== 'SCREENING') {
    return { ok: false, errorCode: 'SCREENING_STAGE_REQUIRED', missingCodes: [] };
  }
  const present = new Set((rows || []).map(row => String(row.item_code ?? '').trim().toUpperCase()).filter(Boolean));
  const missingCodes = CANONICAL_SCREENING_CODES.filter(code => !present.has(code));
  return missingCodes.length
    ? { ok: false, errorCode: 'SCREENING_LEDGER_INCOMPLETE', missingCodes: [...missingCodes] }
    : { ok: true, missingCodes: [] };
}
