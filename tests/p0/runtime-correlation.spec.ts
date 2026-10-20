import { classifyRuntimeError, resolveRequestId, sanitizeRuntimeAction, toPublicRuntimeError } from '../../server/runtimeCorrelation';

let failures = 0;
let checks = 0;
function check(ok: boolean, label: string) {
  checks++;
  if (ok) console.log(`PASS ${checks}: ${label}`);
  else { failures++; console.error(`FAIL ${checks}: ${label}`); }
}

const supplied = 'owner-req-12345';
check(resolveRequestId(supplied) === supplied, 'safe supplied correlation ID is preserved');
const replaced = resolveRequestId('Bearer secret token with spaces');
check(replaced !== 'Bearer secret token with spaces' && /^scv-/.test(replaced), 'unsafe correlation header is replaced');
check(sanitizeRuntimeAction('staff-identity-search') === 'staff-identity-search', 'safe action is preserved');
check(sanitizeRuntimeAction('token=secret value').indexOf(' ') < 0, 'unsafe action characters are sanitized');
check(classifyRuntimeError(Object.assign(new Error('PostgreSQL/PostgREST is not configured'), { status: 503 })) === 'DATABASE_CONFIGURATION', 'missing database config is classified safely');
check(classifyRuntimeError(Object.assign(new Error('PostgreSQL request failed (500): raw sql detail'), { status: 500 })) === 'DATABASE_UPSTREAM', 'upstream database failure is classified safely');

const original = console.error;
const logs: string[] = [];
console.error = (...args: any[]) => logs.push(args.join(' '));
const publicDb = toPublicRuntimeError('Application', { requestId: supplied, action: 'staff-identity-search' }, Object.assign(new Error('PostgreSQL request failed (400): password=secret table=drivers'), { status: 400 }), 'Application transaction failed');
const publicServer = toPublicRuntimeError('Hiring', { requestId: supplied, action: 'workspace' }, new Error('serviceKey=super-secret'), 'Hiring transaction failed');
console.error = original;
check(publicDb.body.requestId === supplied, 'controlled error response includes requestId');
check(!JSON.stringify(publicDb.body).includes('password=secret') && !JSON.stringify(publicDb.body).includes('drivers'), 'database details are not exposed to client');
check(publicDb.body.error === 'Required service is temporarily unavailable', 'database failure uses controlled public message');
check(publicServer.status === 500 && publicServer.body.error === 'Hiring transaction failed', 'unknown server error uses fallback message');
check(!logs.join('\n').includes('password=secret') && !logs.join('\n').includes('super-secret'), 'server correlation logs contain no raw error payload');
check(logs.every(line => line.includes(`requestId=${supplied}`) && line.includes('classification=')), 'server logs carry requestId and sanitized classification');
console.log(`P0_ERROR_CORRELATION total=${checks} failures=${failures}`);
if (failures) throw new Error(`P0_ERROR_CORRELATION failures=${failures}`);
