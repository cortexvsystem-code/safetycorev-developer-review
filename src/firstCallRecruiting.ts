import { normalizeCanonicalOptionalDob } from './canonicalDob.js';

export type IdentityClass = 'NEW' | 'EXISTING' | 'REHIRE';
export type FirstCallValidationInput = {
  carrierId?: string; firstName?: string; lastName?: string; dob?: string; phone?: string; email?: string;
  zip?: string; cdlState?: string; cdlNumber?: string; identitySearchCompleted?: boolean;
  candidateCount?: number; identityDisposition?: string;
};

export function normalizeFirstCallPhone(value: unknown) { return String(value ?? '').replace(/\D/g, '').slice(-10); }
export function normalizeFirstCallCdlState(value: unknown) { return String(value ?? '').trim().toUpperCase(); }
export function normalizeFirstCallCdlNumber(value: unknown) { return String(value ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); }
export function validFirstCallEmail(value: unknown) {
  const raw = String(value ?? '').trim();
  return !raw || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
}
export function validFirstCallZip(value: unknown) { const raw=String(value ?? '').trim(); return !raw || /^\d{5}$/.test(raw); }
export function validFirstCallPhone(value: unknown) { const raw=String(value ?? '').trim(); return !raw || normalizeFirstCallPhone(raw).length===10; }

export function validateFirstCallForResolution(input: FirstCallValidationInput): string[] {
  const errors:string[]=[];
  if (!String(input.carrierId||'').trim()) errors.push('Carrier is required.');
  if (!String(input.firstName||'').trim()) errors.push('Legal first name is required.');
  if (!String(input.lastName||'').trim()) errors.push('Legal last name is required.');
  if (!normalizeFirstCallPhone(input.phone) && !String(input.email||'').trim() && !normalizeFirstCallCdlNumber(input.cdlNumber)) errors.push('At least one useful contact/license identifier is required.');
  try { normalizeCanonicalOptionalDob(input.dob); } catch (error:any) { errors.push(error?.message || 'DOB is invalid.'); }
  if (!validFirstCallPhone(input.phone)) errors.push('Mobile phone must contain a valid 10-digit US number.');
  if (!validFirstCallEmail(input.email)) errors.push('Email address is invalid.');
  if (!validFirstCallZip(input.zip)) errors.push('ZIP must be exactly 5 numeric digits.');
  const cdl=normalizeFirstCallCdlNumber(input.cdlNumber), state=normalizeFirstCallCdlState(input.cdlState);
  if (cdl && !/^[A-Z]{2}$/.test(state)) errors.push('CDL state must be a two-letter state code when CDL number is provided.');
  if (!input.identitySearchCompleted) errors.push('Authoritative Driver Master search must complete before creation.');
  if ((input.candidateCount||0)>0 && (!input.identityDisposition || input.identityDisposition==='UNRESOLVED')) errors.push('Possible Driver Master matches require Same Driver or Different Person disposition.');
  return errors;
}

export function firstCallActionLabel(identityClass: IdentityClass | null, differentPerson=false) {
  if (identityClass==='REHIRE') return 'Continue Rehire with Existing Driver';
  if (identityClass==='EXISTING') return 'Use Existing Driver & Continue';
  if (differentPerson) return 'Create New Driver After Disposition';
  return 'Create Driver & Continue';
}

export function classifyResolvedIdentity(cycleType: unknown, createdDriver: unknown): IdentityClass {
  if (String(cycleType||'').toUpperCase()==='REHIRE') return 'REHIRE';
  return createdDriver ? 'NEW' : 'EXISTING';
}
