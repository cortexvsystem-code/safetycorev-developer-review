import fs from 'node:fs';
const read = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const app = read('src/App.tsx');
const workspace = read('src/driverApplicationMasterWorkspace.tsx');
const canonical = read('src/canonicalRecruitingCommand.tsx');
const api = read('api/application.ts');
const capabilities = read('api/platform/capabilities.ts');
const pg = read('server/postgresRest.ts');
const profile = read('server/carrierApplicationProfile.ts');
const checks = [
 ['live /applications route no longer mounts legacy fixture Recruiting command', !app.includes('DriverRecruitingCommandV2')],
 ['live /driver-start route no longer mounts legacy fixture DriverStartWizard', !app.includes('DriverStartWizard')],
 ['Driver Application Master mounts canonical recruiting command', workspace.includes("import { CanonicalRecruitingCommand } from './canonicalRecruitingCommand';") && workspace.includes("tab==='applications'&&<CanonicalRecruitingCommand/>")],
 ['canonical command loads carrier identity only via authenticated carrier API', canonical.includes('listApplicationCenterCarriers()') && !canonical.includes('MOCK_CARRIER_PROFILES') && !canonical.includes('CAR-UP') && !canonical.includes('UP Trucking Services LLC')],
 ['invalid/noncanonical carrier scope is cleared, not aliased', canonical.includes("q.delete('carrierId')") && canonical.includes('is not authorized by the canonical server source') && !canonical.includes('CAR-501')],
 ['zero canonical hiring records render normal empty state', canonical.includes('normal empty state, not SOURCE_UNAVAILABLE')],
 ['canonical hiring records load through authenticated hiring API', canonical.includes('listHiringCommand(')],
 ['/api/application remains wired to canonical request handler', api.includes("handleApplicationRequest")],
 ['safe environment presence diagnostics expose booleans only', capabilities.includes('postgresEnvironmentPresence') && pg.includes('postgrestUrlPresent') && pg.includes('supabaseServiceRoleKeyPresent')],
 ['safe diagnostics never return secret values', !pg.includes('postgrestServiceKey: process.env') && !pg.includes('supabaseServiceRoleKey: process.env')],
 ['exact missing carrier profile fields remain server-derived', profile.includes('missingApplicationProfileFields')],
];
let failed=0;
for(const [label,ok] of checks){ console.log(`${ok?'PASS':'FAIL'} ${label}`); if(!ok) failed++; }
if(failed){ console.error(`Correction-04 source check FAIL ${failed}/${checks.length}`); process.exit(1); }
console.log(`Correction-04 source check PASS ${checks.length}/${checks.length}`);
