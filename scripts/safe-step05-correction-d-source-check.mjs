import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const h=read('src/phase4h.tsx');
const i=read('src/phase4i.tsx');
const f=read('src/phase4f.tsx');
const api=read('src/applicationApi.ts');
const http=read('server/applicationHttp.ts');
const tx=read('server/applicationTransaction.ts');
const sql=read('sql/migrations/006_safe_step05_correction_d_scale_safe_hiring.sql');
const status=read('src/applicationStatus.ts');
const hiring=read('src/hiringWorkspace.tsx');
const slice=(text,a,b)=>text.slice(text.indexOf(a),text.indexOf(b,text.indexOf(a)));
const recruiting=slice(h,'export function DriverRecruitingCommandV2','export function DriverStartWizard');
const lifecycle=slice(h,'export function DriverLifecycleProcessV2','function RecruitPart');
const docs=slice(h,'export function GlobalDriverDocumentIntake','export function DriverLifecycleProcessV2');
const carrierApps=slice(i,'function CarrierApplications','function CarrierPermitBooks');
const lead=slice(h,'function LeadScreeningStudio','export function DriverRecruitingCommandV2');
const normalResolver=sql.slice(sql.indexOf('create or replace function resolve_driver_application_atomic_v2'),sql.indexOf('create or replace function resolve_existing_driver_application_atomic_v2'));
const existingResolver=sql.slice(sql.indexOf('create or replace function resolve_existing_driver_application_atomic_v2'));
const checks=[
 ['baseline identity scan limit=500 removed from server path',!/limit=500/.test(tx)&&/search_driver_identity_candidates_scale_safe/.test(tx)],
 ['identity matching executes inside PostgreSQL RPC',/rpc\/search_driver_identity_candidates_scale_safe/.test(tx)&&/create or replace function search_driver_identity_candidates_scale_safe/.test(sql)],
 ['identity RPC searches carrier population and returns top masked candidates',/d\.home_carrier_id=p_carrier_id/.test(sql)&&/phone_masked/.test(sql)&&/email_masked/.test(sql)&&/limit greatest\(1,least\(coalesce\(p_limit,20\),50\)\)/.test(sql)],
 ['identity RPC has no implicit 500-Driver boundary',!/limit\s+500/i.test(sql)],
 ['identity RPC uses set-based latest application/version joins',/open_apps as \(/.test(sql)&&/latest_apps as \(/.test(sql)&&/latest_payloads as \(/.test(sql)&&!/left join lateral[\s\S]{0,300}application_versions/.test(sql.slice(sql.indexOf('search_driver_identity_candidates_scale_safe'),sql.indexOf('-- Joined, paginated canonical application queue')))],
 ['identity RPC has normalized phone search index',/drivers_carrier_phone_search_idx/.test(sql)],
 ['server resolver independently rechecks weak candidates',/search_driver_identity_candidates_scale_safe\(p_carrier_id/.test(normalResolver)&&/requires human Same Driver \/ Different Person resolution/.test(normalResolver)],
 ['strong CDL + DIFFERENT_PERSON fails as data conflict',/Strong CDL identity conflicts with Different Person disposition/.test(normalResolver)],
 ['application list uses joined work-queue RPC',/rpc\/list_application_work_queue/.test(tx)&&/create or replace function list_application_work_queue/.test(sql)],
 ['application queue joins exact current version without per-row lateral lookup',/v\.version_number=a\.current_version/.test(sql)&&!/left join lateral[\s\S]{0,180}application_versions/.test(sql.slice(sql.indexOf('create or replace function list_application_work_queue'),sql.indexOf('-- Helper keeps recruiting context')))],
 ['application list has explicit page/pageSize/total/hasMore',/page = 1, pageSize = 100/.test(tx)&&/total_count/.test(sql)&&/hasMore/.test(tx)],
 ['application client exposes paginated queue contract',/ApplicationWorkQueuePage/.test(api)&&/pageSize/.test(api)&&/total/.test(api)&&/hasMore/.test(api)],
 ['Recruiting drains canonical paginated Hiring Command pages instead of silent truncation',/listHiringCommand\(id,page,100\)/.test(recruiting)&&/if\(!result\.hasMore\)break/.test(recruiting)],
 ['Carrier Applications has Previous/Next paging controls',/Previous/.test(carrierApps)&&/Next/.test(carrierApps)&&/OF \{total\}/.test(carrierApps)],
 ['Carrier Applications does not use per-row applicationEnvelope hydration',!/applicationEnvelope\(/.test(carrierApps)&&/listStaffApplications\(carrier\.id,page,pageSize\)/.test(carrierApps)],
 ['Paper Manual cannot strand the canonical Hiring Workspace in legacy browser authority',!/Paper \/ Manual/.test(hiring)&&/PAPER \/ MANUAL SOURCE NOT CONNECTED/.test(h)],
 ['Driver service Paper Manual legacy entry is also truthfully disabled',/Paper \/ Manual · SOURCE NOT CONNECTED/.test(f)&&/disabled title="Paper \/ Manual is disabled in H0/.test(f)],
 ['direct legacy Paper path no longer says Driver record not found',!/Paper application record not found/.test(h)&&/PAPER \/ MANUAL SOURCE NOT CONNECTED/.test(h)],
 ['Documents route carries exact canonical driver/carrier/application identity',/driver-intake\?driverId=\$\{encodeURIComponent\(driverId\)\}&carrierId=\$\{encodeURIComponent\(carrierId\)\}&applicationId=\$\{encodeURIComponent\(applicationId\)\}/.test(hiring)],
 ['Documents canonical target loads exact staff application',/readStaffApplication\(requestedApplicationId,requestedCarrierId\)/.test(docs)&&/readCurrentStaffApplication\(requestedDriverId,requestedCarrierId\)/.test(docs)],
 ['Documents has no records[0] target fallback',!/records\[0\]/.test(docs)&&/No first-local-record fallback is permitted/.test(docs)],
 ['lead resolver sends DOB/address/city/state/ZIP canonically',/dob:f\.dob,address:f\.address,city:f\.city,state:f\.state,zip:f\.zip/.test(lead)],
 ['lead resolver sends recruiting metadata and screening context',/referralBy:f\.referralBy/.test(lead)&&/screening:\{currentStatus:f\.currentStatus/.test(lead)],
 ['migration persists lead prefill into application version',/'dob',coalesce\(p_dob/.test(sql)&&/'address',coalesce\(p_address/.test(sql)&&/'city',coalesce\(p_city/.test(sql)],
 ['migration persists recruiting metadata canonically',/recruiting_leads/.test(sql)&&/metadata jsonb/.test(sql)&&/campaign/.test(sql)&&/referralBy/.test(sql)],
 ['human identity disposition creates workflow audit event',/DRIVER_IDENTITY_DISPOSITION/.test(sql)&&/p_identity_disposition/.test(sql)&&/'actor_id'/.test(sql)&&/'candidates'/.test(sql)],
 ['Same Driver path is auditable',/,'SAME_DRIVER',v_candidate_summary\)/.test(existingResolver)],
 ['Same Driver is revalidated from lead-provided identity signals',/p_cdl_state text default/.test(existingResolver)&&/p_cdl_number text default/.test(existingResolver)&&/v_selected_candidate/.test(existingResolver)&&/Selected Same Driver is not among current authoritative identity candidates/.test(existingResolver)],
 ['shared application status classifier contains every canonical open status',/DRAFT/.test(status)&&/IN_PROGRESS/.test(status)&&/CORRECTION_REQUIRED/.test(status)&&/RETURNED_FOR_CORRECTION/.test(status)&&/UNDER_REVIEW/.test(status)],
 ['Carrier Applications uses shared status classifier',/applicationCycleClass/.test(carrierApps)&&/applicationWorkOwner/.test(carrierApps)&&!/status==='REVIEW'/.test(carrierApps)],
 ['UNDER_REVIEW maps to Safety owner',/value === 'UNDER_REVIEW'.*'SAFETY'/s.test(status)],
 ['ALL-carrier partial failure has explicit PARTIAL_SOURCE state',/PARTIAL_SOURCE/.test(recruiting)&&/sourceFailures/.test(recruiting)],
 ['normal resolver acquires open-cycle lock before open application select',normalResolver.indexOf("scv-open-app:")>=0&&normalResolver.indexOf("scv-open-app:")<normalResolver.indexOf('select count(*),min(a.application_id)')],
 ['existing resolver acquires same open-cycle lock before open application select',existingResolver.indexOf("scv-open-app:")>=0&&existingResolver.indexOf("scv-open-app:")<existingResolver.indexOf('select count(*),min(a.application_id)')],
 ['trigger remains defense-in-depth from Correction-C',/create or replace function scv_enforce_one_open_application/.test(read('sql/migrations/005_safe_step05_correction_c_canonical_hiring.sql'))],
 ['draft save protection remains while STEP06A final submit uses dedicated transaction',/payload\.submitted = false/.test(tx)&&/submitApplicantApplication/.test(tx)&&/submit_application_final_v1/.test(read('sql/migrations/007_safe_step06a_recruiter_to_hire_vertical.sql'))],
];
let pass=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} | ${name}`);if(ok)pass++;}
console.log(`TOTAL | PASS=${pass} FAIL=${checks.length-pass}`);
if(pass!==checks.length)process.exit(1);
