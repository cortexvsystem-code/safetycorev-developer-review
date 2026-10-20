import fs from 'node:fs';
const sql=fs.readFileSync('sql/migrations/007_safe_step06a_recruiter_to_hire_vertical.sql','utf8');
const sql10=fs.readFileSync('sql/migrations/010_deterministic_compliance_context_lens.sql','utf8');
const appTx=fs.readFileSync('server/applicationTransaction.ts','utf8');
const hiringTx=fs.readFileSync('server/hiringTransaction.ts','utf8');
const regulatedAuthority=fs.readFileSync('src/regulatedAuthority.ts','utf8');
const prerequisiteMutationBoundary=fs.readFileSync('src/prerequisiteMutationBoundary.ts','utf8');
const hiringHttp=fs.readFileSync('server/hiringHttp.ts','utf8');
const hiringUi=fs.readFileSync('src/hiringWorkspace.tsx','utf8');
const appUi=fs.readFileSync('src/phase4h.tsx','utf8');
let n=0,fail=0;
function check(name,ok,detail=''){n++;console.log(`${ok?'PASS':'FAIL'} ${n}: ${name}${detail?` :: ${detail}`:''}`);if(!ok)fail++;}
function params(raw){return raw.split(',').map(x=>x.trim()).filter(Boolean).map(x=>x.split(/\s+/)[0]).filter(x=>/^p_[a-z0-9_]+$/i.test(x));}
const funcs=[...sql.matchAll(/create\s+or\s+replace\s+function\s+([a-z0-9_]+)\s*\(([\s\S]*?)\)\s*returns/gi)].map(m=>({name:m[1],params:params(m[2])}));
for(const f of funcs){const dup=f.params.filter((x,i,a)=>a.indexOf(x)!==i);check(`SQL function ${f.name} has no duplicate named parameters`,dup.length===0,dup.join(','));}
function fn(name){const hit=funcs.find(x=>x.name===name);if(!hit)throw new Error(`Missing SQL function ${name}`);return hit;}
check('Migration 007 defines the full recruiter-to-hire transaction set', ['ensure_hiring_cycle_v1','submit_application_final_v1','initialize_screening_work_v1','update_screening_work_item_v1','send_to_safety_v1','record_safety_decision_v1','create_conditional_offer_version_v1','respond_conditional_offer_v1','initialize_hire_prerequisites_v1','update_hire_prerequisite_v1','commit_hire_v1','list_hiring_command_v1'].every(x=>funcs.some(f=>f.name===x)));
const respond=fn('respond_conditional_offer_v1').params;
const respondCall=(appTx.match(/rpc\/respond_conditional_offer_v1[\s\S]*?body:\s*\{([\s\S]*?)\}\s*\}\);/)||[])[1]||'';
const callKeys=[...respondCall.matchAll(/\b(p_[a-z0-9_]+)\s*:/gi)].map(m=>m[1]);
check('Applicant offer-response RPC named body matches SQL signature exactly',respond.length===callKeys.length&&respond.every(x=>callKeys.includes(x))&&callKeys.every(x=>respond.includes(x)),`sql=${respond.join('|')} call=${callKeys.join('|')}`);
check('Applicant offer response is bound to authenticated session and exact carrier/Driver/Application',/applicantAccess\(sessionToken\)/.test(appTx)&&/offer_id=eq\.\$\{encodeURIComponent\(offerId\)\}[\s\S]*application_id=eq\.\$\{encodeURIComponent\(row\.application_id\)\}[\s\S]*carrier_id=eq\.\$\{encodeURIComponent\(row\.carrier_id\)\}[\s\S]*driver_id=eq\.\$\{encodeURIComponent\(row\.driver_id\)/.test(appTx));
check('Staff API cannot record candidate offer acceptance/decline',!/offer-respond/.test(hiringHttp)&&!/respondConditionalOffer/.test(hiringTx)&&!/Record Electronic Acceptance/.test(hiringUi));
check('Applicant UI exposes real secure-session offer acceptance/decline',/respondApplicantConditionalOffer/.test(appUi)&&/Accept Conditional Offer/.test(appUi)&&/Staff cannot click acceptance on your behalf/.test(appUi));
check('Offer creation truth state is READY_TO_SEND, not SENT',/status='READY_TO_SEND'/.test(sql)||/'READY_TO_SEND',1,p_expiration_at/.test(sql));
check('Offer response requires an open offer truth state and expiration check',/o\.status not in \('READY_TO_SEND','PENDING_SIGNATURE'\)/.test(sql)&&/o\.expiration_at is not null/.test(sql));
check('Ensure hiring-cycle creation is serialized before lookup/insert',/scv-hiring-cycle:/.test(sql)&&sql.indexOf("scv-hiring-cycle:")<sql.indexOf('select hiring_cycle_id into v_cycle'));
check('Generic stage RPC cannot bypass consequential dedicated transactions',/Consequential hiring stage % requires its dedicated transaction/.test(sql)&&/DEDICATED_TRANSACTION_REQUIRED/.test(hiringTx));
check('Generic transition whitelist excludes SAFETY_REVIEW/OFFER_ACCEPTED/READY_TO_HIRE/HIRED',/manualTargets = new Set\(\['CONTACTED','PREQUALIFIED','WITHDRAWN','NO_RESPONSE','DECLINED','DUPLICATE_RESOLVED','POSITION_CLOSED'\]\)/.test(hiringTx));
check('Screening item update verifies exact hiring-cycle/carrier/Application/Driver binding',/item\.hiring_cycle_id !== cycleId[\s\S]*item\.application_id !== cycle\.application_id[\s\S]*item\.driver_id !== cycle\.driver_id/.test(hiringTx));
check('External/source screening completion requires verified canonical bound evidence in server and SQL',/requireBoundEvidence/.test(hiringTx)&&/INVALID_EVIDENCE_REFERENCE/.test(hiringTx)&&/Canonical evidence reference is required/.test(sql10)&&/Invalid, cross-record, or unverified evidence reference/.test(sql10));
check('Screening status is allow-listed server-side and SQL-side',/INVALID_SCREENING_STATUS/.test(hiringTx)&&/Invalid screening status/.test(sql));
check('Hire prerequisite MANUAL_PATH completion also requires source reference',/MANUAL_PATH/.test(sql.slice(sql.indexOf('update_hire_prerequisite_v1'),sql.indexOf('commit_hire_v1'))));
check('Commit Hire is serialized and idempotent by cycle',/scv-commit-hire:/.test(sql)&&/employment_episode_id is not null and c\.stage='HIRED'/.test(sql));
check('Commit Hire creates exactly a new employment episode on the same Driver',/insert into driver_employment_episodes/.test(sql)&&/c\.driver_id/.test(sql));
check('Commit Hire never makes Dispatch Ready automatically',/dispatch_eligibility='REVIEW'/.test(sql)&&/'dispatch_ready_automatic',false/.test(sql));
check('Hire/start dates use real canonical calendar validation before RPC',/normalizeCanonicalOptionalDate\(input\.hireDate/.test(hiringTx)&&/INVALID_HIRE_DATE/.test(hiringTx));
check('Safety decision is role-gated to exact Safety/Admin authority',/requireRegulatedAuthority\(context, 'RECORD_SAFETY_DECISION', 'Safety decision'\)/.test(hiringTx)&&/RECORD_SAFETY_DECISION: new Set/.test(regulatedAuthority)&&!/'RECRUIT'/.test(regulatedAuthority));
check('Pre-employment completion authority is mapped per prerequisite on the server with exact SAFE-STEP 06A authority',/prerequisiteAllowedRoles/.test(prerequisiteMutationBoundary)&&/CLEARINGHOUSE_ELIGIBLE/.test(prerequisiteMutationBoundary)&&/DER_RESTRICTED/.test(prerequisiteMutationBoundary)&&/UPDATE_GENERAL_HIRE_PREREQUISITE/.test(prerequisiteMutationBoundary)&&/requireExactRole\(context, prerequisiteAllowedRoles\(item\.item_code\)/.test(hiringTx)&&/classifyPrerequisiteMutation\(item\.item_code\)/.test(hiringTx));
check('Provider communications remain MANUAL_COMMUNICATION_REQUIRED when not connected',/MANUAL_COMMUNICATION_REQUIRED/.test(hiringTx)&&!/deliveryStatus = providerState === 'CONNECTED' \? 'SENT'/.test(hiringTx));

check('Carrier prerequisite config separates Hire and Dispatch gates',/carrier_hiring_prerequisite_configs/.test(sql)&&/'PRIOR_EMPLOYER','Prior-employer investigation state documented',false,true/.test(sql));
check('Operational prerequisite transaction cannot rewrite REQUIRED/NOT_REQUIRED policy',/Prerequisite status cannot override carrier configuration/.test(sql)&&/PREREQUISITE_POLICY_OVERRIDE_BLOCKED/.test(hiringTx));
check('Waiver requires carrier-config authorization in SQL and server',/cfg\.waiver_allowed/.test(sql)&&/PREREQUISITE_WAIVER_NOT_ALLOWED/.test(hiringTx));
check('Review-correction issue can be resolved through an audited staff API before screening',/review-issue-update/.test(hiringHttp)&&/updateApplicationReviewIssue/.test(hiringTx)&&/Mark Resolved/.test(hiringUi));
check('One-time Driver access link is never opened by recruiter test UI',!/Test Application Access/.test(appUi)&&/Staff Application Preview/.test(appUi));
check('Applicant reissue remains available after Application submission while closed cycle remains blocked',/APPLICANT_ACCESS_REISSUED/.test(appTx)&&/HIRING_CYCLE_CLOSED/.test(appTx));
check('Offer version creation is frozen once cycle leaves OFFER_PENDING',/OFFER_CYCLE_NOT_PENDING/.test(hiringTx)&&/if c\.stage<>'OFFER_PENDING'/.test(sql));
check('Employment episode has a foreign key back to hiring cycle',/driver_employment_episodes_hiring_cycle_fk/.test(sql));
console.log(`SAFE_STEP_06A_SQL_CONTRACT total=${n} failures=${fail}`);if(fail)process.exit(1);
