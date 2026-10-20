import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const h=read('src/phase4h.tsx');
const i=read('src/phase4i.tsx');
const api=read('src/applicationApi.ts');
const http=read('server/applicationHttp.ts');
const tx=read('server/applicationTransaction.ts');
const sql=read('sql/migrations/005_safe_step05_correction_c_canonical_hiring.sql');
const slice=(text,a,b)=>text.slice(text.indexOf(a),text.indexOf(b,text.indexOf(a)));
const lifecycle=slice(h,'export function DriverLifecycleProcessV2','function RecruitPart');
const recruiting=slice(h,'export function DriverRecruitingCommandV2','type PaperApplicationVersion');
const onboarding=slice(h,'function OnboardingPartV2','export function DriverDocumentIntake');
const portal=slice(h,'export function DriverApplicationPortalV2','function ApplicationSection');
const carrierApps=slice(i,'function CarrierApplications','function CarrierPermitBooks');
const lead=slice(h,'function LeadScreeningStudio','export function DriverRecruitingCommandV2');
const recruitPart=slice(h,'function RecruitPart','function QualificationPartV2');
const hiring=read('src/hiringWorkspace.tsx');
const checks=[
 ['A server-only Applicant Workspace hydrates authenticated envelope',/readStaffApplication\(|readCurrentStaffApplication\(/.test(lifecycle)&&!/Driver record not found/.test(lifecycle)],
 ['A canonical hiring workspace is server-authoritative and browser-local state is not existence authority',/readHiringWorkspace\(carrierId,driverId,applicationId\)/.test(hiring)&&/readStaffApplication\(applicationId,carrierId\)/.test(hiring)&&!/localStorage/.test(hiring)],
 ['B Recruiting queue is canonical server-only',/listHiringCommand\(id,page,100\)/.test(recruiting)&&!/useRecords\(/.test(recruiting)],
 ['B Recruiting row carries exact application cycle',/CanonicalHiringWorkspace carrierId=\{selected\.carrier_id\} driverId=\{selected\.driver_id\} applicationId=\{selected\.application_id\}/.test(recruiting)],
 ['C server identity candidate endpoint exists',/staff-identity-search/.test(http)&&/searchDriverIdentityCandidates/.test(tx)&&/searchDriverIdentityCandidates/.test(api)],
 ['C weak identity candidates require human disposition before create',/identityDisposition==='UNRESOLVED'/.test(lead)&&/Same Driver/.test(lead)&&/Different Person/.test(lead)],
 ['C existing Driver reuse is explicit',/existingDriverId/.test(tx)&&/resolve_existing_driver_application_atomic/.test(sql)],
 ['D canonical Hiring Workspace progress is canonical server readiness',/app\.assessment\.data\.percent/.test(hiring)&&/readStaffApplication\(applicationId,carrierId\)/.test(hiring)],
 ['E Carrier Applications uses authenticated canonical list',/listStaffApplications\(carrier\.id(?:,page,pageSize)?\)/.test(carrierApps)&&/SERVER AUTHORITY/.test(carrierApps)],
 ['E Carrier Applications never falls back to demo/local fixtures',!/carrierApplications\(carrier\.id\)/.test(carrierApps)&&!/demoApplications\(carrier\)/.test(carrierApps)&&/SOURCE_UNAVAILABLE/.test(carrierApps)],
 ['E Carrier Applications Process opens exact applicationId',/applicationId:r\.applicationId/.test(carrierApps)],
 ['F onboarding cannot produce hire readiness from browser-local gates',/updateHirePrerequisite\(/.test(hiring)&&!/onboardingGates/.test(hiring)&&!/localStorage/.test(hiring)],
 ['G every ApplicationSection mutation routes through dirty mutator',/const mutateApp:React\.Dispatch/.test(portal)&&(portal.match(/setApp=\{mutateApp\}/g)||[]).length>=2],
 ['G dirty state labels remain explicit',/SAVED.*UNSAVED.*SAVING.*CONFLICT.*ERROR/s.test(portal)],
 ['H shared readiness is the only portal business readiness engine',/currentReadiness=assessApplicationReadiness/.test(portal)&&!/validateAppSection/.test(portal)],
 ['I CDL file truth distinguishes current device and prior metadata',/CURRENT DEVICE FILE AVAILABLE/.test(h)&&/PRIOR LOCAL SELECTION RECORDED/.test(h)&&/FILE NOT PRESENT ON THIS DEVICE/.test(h)],
 ['I filename metadata cannot satisfy evidence readiness',/Only authoritative server evidence may satisfy Evidence Readiness/.test(h)],
 ['J stale Driver Portal account promise removed from lead flow',/does not create or promise a permanent Driver Portal account/.test(lead)],
 ['J Reissue / Resume visible in canonical Applicant Workspace',/Reissue \/ Resume Access/.test(hiring)&&/reissueStaffInvitation\(applicationId,carrierId\)/.test(hiring)],
 ['K open application trigger uses carrier+Driver advisory lock',/pg_advisory_xact_lock\(hashtextextended\('scv-open-app:'\|\|new\.carrier_id\|\|':'\|\|new\.driver_id/.test(sql)],
 ['K explicit human resolver uses same open-cycle advisory lock',/scv-open-app:'\|\|p_carrier_id\|\|':'\|\|v_driver/.test(sql)],
 ['L draft-save cannot submit and final submission uses dedicated server authority',/payload\.submitted = false/.test(tx)&&/submitApplicantApplication/.test(tx)&&/rpc\/submit_application_final_v1/.test(tx)],
];
let pass=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} | ${name}`);if(ok)pass++;}
console.log(`TOTAL | PASS=${pass} FAIL=${checks.length-pass}`);
if(pass!==checks.length)process.exit(1);
