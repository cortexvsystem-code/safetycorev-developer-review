import fs from 'node:fs';

const read = p => fs.readFileSync(p, 'utf8');
const portal = read('src/phase4h.tsx');
const api = read('src/applicationApi.ts');
const transaction = read('server/applicationTransaction.ts');
const http = read('server/applicationHttp.ts');
const migration = read('sql/migrations/003_driver_application_transaction_spine.sql')+'\n'+read('sql/migrations/004_safe_step05_correction_b_integrity.sql');
const readiness = read('src/applicationReadiness.ts');
const start = portal.indexOf('export function DriverApplicationPortalV2(){');
const end = portal.indexOf('\nfunction ApplicationSection(', start);
const portalSlice = portal.slice(start, end);
const checks = [
  ['portal has no localStorage authority', !/localStorage|sessionStorage|getApp\(|setApp\(/.test(portalSlice)],
  ['portal uses server applicant read/save', /readApplicantApplication/.test(portalSlice) && /saveApplicantApplication/.test(portalSlice)],
  ['staff path uses authenticated server read/save', /readStaffApplication/.test(portalSlice) && /saveStaffApplication/.test(portalSlice)],
  ['raw invite is exchanged and removed from URL', /exchangeApplicantToken/.test(portalSlice) && /searchParams\.delete\('token'\)/.test(portalSlice)],
  ['signed submit remains locked in this correction', /submitted:false/.test(portalSlice) && /H1_SUBMISSION_AUTHORIZATION/.test(readiness) && /H1_LOCKED/.test(readiness)],
  ['frontend staff calls carry Firebase bearer token', /getIdToken/.test(api) && /Authorization/.test(api)],
  ['full SSN keys removed from ordinary payload', /stripProtectedSsnDeep/.test(readiness) && /SSN_KEY_PATTERN/.test(readiness)],
  ['stale revision maps to conflict', /STALE_REVISION/.test(transaction) && /expectedRevision/.test(api) && /CONFLICT/.test(portalSlice)],
  ['invitation/session stored as hashes', /hashToken/.test(transaction) && /invitation_token_hash/.test(transaction) && /session_token_hash/.test(transaction)],
  ['applicant session cookie is HttpOnly', /HttpOnly/.test(http)],
  ['normalized requirement instances are persisted', /application_requirement_instances/.test(migration)],
  ['atomic revision RPC uses row lock', /for update/.test(migration) && /save_application_draft/.test(migration)],
  ['exact 100 rule enforced by SQL', /p_complete and p_progress = 100/.test(migration)],
  ['audit workflow event emitted on save', /APPLICATION_DRAFT_REVISION_SAVED/.test(migration)],
  ['draft cannot submit', /submitted_forced_false/.test(migration) && /submitted: false/.test(readiness)],
  ['atomic resolve and invitation exchange exist', /resolve_driver_application_atomic/.test(migration) && /exchange_application_invitation_atomic/.test(migration)],
  ['controlled reissue atomically revokes prior access', /issue_application_invitation_atomic/.test(migration) && /p_revoke_existing_sessions/.test(migration) && /APPLICANT_ACCESS_REISSUED/.test(transaction)],
];
let failures = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failures++; }
if (failures) process.exit(1);
console.log(`SAFE_STEP_05_CONTRACT_PASS ${checks.length}/${checks.length}`);
