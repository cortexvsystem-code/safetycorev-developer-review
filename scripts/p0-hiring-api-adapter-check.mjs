import fs from 'node:fs';

const adapter = fs.readFileSync('api/hiring.ts', 'utf8').trim();
const http = fs.readFileSync('server/hiringHttp.ts', 'utf8');
const server = fs.readFileSync('server.ts', 'utf8');
let failures = 0;
let checks = 0;
const check = (ok, label) => { checks++; if (ok) console.log(`PASS ${checks}: ${label}`); else { failures++; console.error(`FAIL ${checks}: ${label}`); } };
check(adapter.includes("import { handleHiringRequest } from '../server/hiringHttp.js';"), 'adapter imports accepted Node-safe ESM handleHiringRequest');
check(adapter.includes('export default handleHiringRequest;'), 'adapter default-exports accepted handler');
check(adapter.split(/\r?\n/).filter(Boolean).length === 2, 'adapter remains two-line delegation-only entry point');
check(!/hiringTransaction|ensureHiringCycle|commitHire|recordSafetyDecision/.test(adapter), 'adapter duplicates no hiring business logic');
check(/export async function handleHiringRequest/.test(http), 'accepted hiring HTTP handler remains implementation owner');
check(server.includes('app.all("/api/hiring"'), 'Express runtime continues using the same accepted handler path');
console.log(`P0_HIRING_API_ADAPTER total=${checks} failures=${failures}`);
if (failures) process.exit(1);
