import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const files={
  progress:read('src/complianceProgress.ts'),r3:read('src/r3core.tsx'),drivers:read('src/phase4f.tsx'),r8:read('src/r8OperatingSystems.tsx'),portal:read('src/carrierPortal.tsx'),layout:read('src/Layout.tsx'),css:read('src/index.css'),sql:read('sql/migrations/002_r8_managed_safety.sql'),app:read('src/phase4h.tsx'),routes:read('src/App.tsx'),readiness:read('src/applicationReadiness.ts')
};
const checks=[
 ['Solid green only at exact 100',/if\(percent===100\)return \{percent,tone:'complete'/.test(files.progress)],
 ['Near-complete 95-99 is not complete',/if\(percent>=95\)return \{percent,tone:'near'/.test(files.progress)],
 ['Carrier numeric OK requires exactly 100',/value===100\?'OK'/.test(files.portal)],
 ['Portfolio filters to assigned carriers',/accessibleCarriers\(platformProfile\)/.test(files.r3)],
 ['DQ command is multi-carrier managed safety',/DQ Portfolio Command/.test(files.r3)&&/ALL ASSIGNED CARRIERS/.test(files.r3)],
 ['DQ percentage drills to components',/dqBreakdownForScore/.test(files.r3)&&/Displayed DQ score/.test(files.r3)],
 ['VOE percentage drills to employer-level cases',/voeEmployersFor/.test(files.r3)&&/Applicable employers/.test(files.r3)],
 ['HOS command is multi-carrier managed safety',/HOS Portfolio Command/.test(files.r3)&&/hosBreakdownForScore/.test(files.r3)],
 ['Driver roster is a multi-carrier service desk',/MULTI-CARRIER DRIVER SERVICE DESK/.test(files.drivers)],
 ['Driver normal click focuses in place',/setSelectedId\(d\.id\)/.test(files.drivers)&&/double click opens full Driver OS/.test(files.drivers)],
 ['Driver service history persists through R8 state API',/scv\.r8\.driverService/.test(files.drivers)&&/\/api\/r8\/state/.test(files.drivers)],
 ['Remote actions include call, notices, documents, training, follow-up and hold',/Log Call/.test(files.drivers)&&/Queue Driver Notice/.test(files.drivers)&&/Queue Carrier Notice/.test(files.drivers)&&/Request Document/.test(files.drivers)&&/Assign Training/.test(files.drivers)&&/Safety Hold/.test(files.drivers)],
 ['Driver DQ/HOS summary uses shared drilldown logic',/dqBreakdownForScore/.test(files.drivers)&&/hosBreakdownForScore/.test(files.drivers)],
 ['Training activation requires 100 percent',/selected\.progress===100\?'READY FOR ACTIVATION'/.test(files.r8)&&/disabled=\{selected\.progress!==100/.test(files.r8)],
 ['Carrier OS has assigned-carrier switcher',/SWITCH ASSIGNED CARRIER/.test(files.r8)],
 ['Carrier OS scrolls internally at viewport height',/\.r8-os-main\{height:100vh;min-height:0;overflow-y:auto/.test(files.css)],
 ['SQL has consultant/carrier service assignments',/create table if not exists carrier_service_assignments/.test(files.sql)],
 ['SQL has managed service cases and communication evidence',/create table if not exists managed_service_cases/.test(files.sql)&&/create table if not exists communication_events/.test(files.sql)],
 ['SQL has application and DQ requirement instances',/application_requirement_instances/.test(files.sql)&&/dq_requirement_instances/.test(files.sql)],
 ['SQL has paper application provenance and VOE attempts',/paper_application_sources/.test(files.sql)&&/voe_attempts/.test(files.sql)],
 ['SQL READY decision forbids zero DQ expected set',/decision='READY' and expected_dq_count=0/.test(files.sql)],
 ['SQL has integration outbox idempotency',/create table if not exists integration_outbox/.test(files.sql)&&/idempotency_key text not null unique/.test(files.sql)],
 ['Global carrier selector says selection is scope-only',/Selection changes data scope only/.test(files.layout)],
 ['Application progress uses the shared canonical readiness engine',/const currentReadiness=assessApplicationReadiness/.test(files.app)&&/progress=currentReadiness\.data\.percent/.test(files.app)],
 ['Application review exposes exact shared readiness missing requirements',/One shared readiness engine separates data completeness/.test(files.app)&&/readiness\.missing\.map/.test(files.app)],
 ['Residence and employment coverage checks exist in canonical readiness',/historyCoverage\(payload\.residences, 36, 'residence'/.test(files.readiness)&&/historyCoverage\(payload\.employers, 36, 'employment'/.test(files.readiness)],
 ['10-year CMV history requires explicit attestation',/cmvHistory10Attest/.test(files.app)&&/10-year CMV-driving employer history attestation/.test(files.app)],
 ['Paper/manual application is first-class route and workflow',/PaperApplicationWorkspace/.test(files.app)&&/paper-application\/:driverId/.test(files.routes)&&/Verify Transcription & Create Version/.test(files.app)],
 ['Paper workflow keeps wet-signature source separate from staff verification',/WET-SIGNED ORIGINAL \+ STAFF-VERIFIED TRANSCRIPTION/.test(files.app)&&/Staff verification never impersonates the Driver/.test(files.app)],
];
let pass=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'}  ${name}`);if(ok)pass++;}
console.log(`\n${pass}/${checks.length} R8.1 managed-safety implementation contract checks passed.`);
console.log('NOTE: These are implementation/source contracts. They complement, but do not replace, executable domain tests or browser E2E.');
if(pass!==checks.length)process.exit(1);
