declare const require:any;
const assert=require('assert').strict;const fs=require('fs');
import { CANONICAL_SCREENING_CODES, validateSafetyHandoff } from '../../src/waveCCorrection01';
import { workflowActionAllowed } from '../../src/workflowAuthority';
const data=JSON.parse(fs.readFileSync('tests/safe-step06a/fixtures/wave-c-correction01.json','utf8'));
let n=0;const ok=(v:any,m:string)=>{assert.ok(v,m);n++};const eq=(a:any,b:any,m:string)=>{assert.equal(a,b,m);n++};
const f=(id:string)=>data.fixtures.find((x:any)=>x.id===id);
let x=f('WCC01-F1-SKIP-SCREENING');let r:any=validateSafetyHandoff(x.input.stage,x.input.screeningRows);ok(!r.ok,'F1 rejected');eq(r.errorCode,x.expected.errorCode,'F1 code');
x=f('WCC01-F2-PARTIAL-LEDGER');r=validateSafetyHandoff(x.input.stage,x.input.screeningCodes.map((item_code:string)=>({item_code})));ok(!r.ok,'F2 rejected');ok((r.missingCodes as string[]).includes(x.expected.missingCode),'F2 missing code');
x=f('WCC01-F6-RECRUIT-VIEWER');no(workflowActionAllowed([x.input.roleCode],x.input.action),'F6 denied');
x=f('WCC01-F7-SAFETY-VIEWER');no(workflowActionAllowed([x.input.roleCode],x.input.action),'F7 denied');
x=f('WCC01-F8-NOT-ADMIN');no(workflowActionAllowed([x.input.roleCode],x.input.action),'F8 denied');
eq(CANONICAL_SCREENING_CODES.length,8,'fixture registry eight');
function no(v:any,m:string){assert.ok(!v,m);n++;}
const sql=fs.readFileSync('sql/migrations/013_safe_step06a_wave_c_correction01_stage_provenance_authority.sql','utf8');
x=f('WCC01-F3-APPLICATION-PROVENANCE');ok(sql.includes("'APPLICATION_SUBMISSION:'||v_submission.application_submission_id::text"),'F3 canonical application source');ok(sql.includes('completed_by=v_submission.submitted_by_actor_id'),'F3 submission actor');
x=f('WCC01-F4-SAFETY-PROVENANCE');ok(sql.includes("'SAFETY_DECISION:'||v_safety.safety_decision_id::text"),'F4 canonical safety source');ok(sql.includes('completed_by=v_safety.decided_by'),'F4 safety actor');ok(!sql.includes("item_code in ('APPLICATION_FINAL','SAFETY_APPROVED')") || !sql.includes("completed_by=p_actor_id"),'F4 no shared applicant completion fallback');
x=f('WCC01-F5-SCREENING-PROVENANCE');ok(sql.includes('completed_by=w.completed_by,completed_at=w.completed_at'),'F5 screening actor/time preserved');ok(!sql.includes('completed_by=coalesce(w.completed_by,p_actor_id)'),'F5 no applicant fallback');
console.log(`WAVE C C01 FIXTURES PASS ${n}/${n}`);
