import { canonicalApplicationRecoveryPath, clearRejectedCarrierSearch, isCanonicalApplicationShellPath, resolveCanonicalCarrierScope } from '../../src/applicationFinishGate';

function assert(ok: unknown, message: string) { if (!ok) throw new Error(message); }

const authorized = ['CAR-501'];
const rejected = resolveCanonicalCarrierScope('CAR-UP', null, authorized, true);
assert(rejected.status === 'REJECTED' && rejected.canonicalCarrierId === '', 'invalid path carrier must never become canonical');

const authorizedScope = resolveCanonicalCarrierScope('CAR-501', null, authorized, true);
assert(authorizedScope.status === 'AUTHORIZED' && authorizedScope.canonicalCarrierId === 'CAR-501', 'authorized route carrier must resolve');

const loading = resolveCanonicalCarrierScope('CAR-UP', null, authorized, false);
assert(loading.canonicalCarrierId === '', 'carrier must remain provisional while canonical source is unresolved');

const safe = clearRejectedCarrierSearch('?carrierId=CAR-UP&driverId=D1&applicationId=A1&hiringCycleId=H1&tab=applications&search=smith');
assert(!safe.includes('CAR-UP') && !safe.includes('driverId=') && safe.includes('tab=applications') && safe.includes('search=smith'), 'recovery must clear carrier-owned identifiers while preserving safe workspace intent');

const recovery = canonicalApplicationRecoveryPath('/carriers/CAR-UP/recruiting', '?carrierId=CAR-UP&driverId=D1&tab=applications');
assert(recovery === '/recruiting?tab=applications', 'invalid carrier path must be actually replaced with global recruiting');

for (const path of ['/recruiting','/applications','/driver-start','/carriers/CAR-501/recruiting','/carrier/CAR-501','/carrier-portal/CAR-501','/driver-application/D1','/carriers/CAR-501/applicants/D1/application']) {
  assert(isCanonicalApplicationShellPath(path), `canonical Application route missing from shell containment: ${path}`);
}
assert(!isCanonicalApplicationShellPath('/maintenance'), 'unrelated modules must not be captured by Application shell containment');

console.log('SAFE-STEP 06 UX-01 Correction-04C domain gate PASS (7/7)');
