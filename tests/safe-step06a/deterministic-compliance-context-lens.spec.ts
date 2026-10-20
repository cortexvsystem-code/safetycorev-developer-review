import { evaluateDispatchEligibility, evaluateHireReadiness, type HiringWorkItem } from '../../src/hiringVertical';
import { validateComplianceEvidenceBinding, type ComplianceEvidenceRecord } from '../../src/complianceEvidence';
import { openContextLensInPlace } from '../../src/contextLens';

let n=0; const ok=(c:boolean,m:string)=>{if(!c)throw new Error(`FAIL ${m}`);n++;console.log(`PASS ${n}: ${m}`)};
const item=(code:string,status:HiringWorkItem['status'],hire:boolean,dispatch:boolean):HiringWorkItem=>({code,label:code,status,ownerRole:'TEST',providerState:status==='COMPLETE'?'CONNECTED':'SOURCE_PENDING',requiredForHire:hire,requiredForDispatch:dispatch});

// DC-02: Employment and Dispatch are deliberately separate.
const dc02=[item('APPLICATION_FINAL','COMPLETE',true,false),item('SAFETY_APPROVED','COMPLETE',true,false),item('CLEARINGHOUSE_ELIGIBLE','SOURCE_PENDING',false,true),item('DRUG_TEST_NEGATIVE','SOURCE_PENDING',false,true)];
ok(evaluateHireReadiness({safetyDecision:'APPROVED',offerStatus:'ACCEPTED',workItems:dc02}).ready,'DC-02 hire can remain ready while safety-sensitive dispatch prerequisites are pending');
const blocked=evaluateDispatchEligibility({workItems:dc02,driverId:'DRV-1007',carrierId:'CAR-UP',evaluatedAt:'2026-09-08T14:40:00.000Z'});
ok(blocked.state==='BLOCKED','DC-02 Dispatch is BLOCKED');
ok(blocked.reasons.map(x=>x.code).join('|')==='CLEARINGHOUSE_QUERY_REQUIRED|PREEMPLOYMENT_DRUG_TEST_REQUIRED','DC-02 blocker reason codes are deterministic and ordered');

// DC-03: prerequisite satisfaction alone is REVIEW; an auditable authorized release transaction produces READY.
const satisfied=[item('CLEARINGHOUSE_ELIGIBLE','COMPLETE',false,true),item('DRUG_TEST_NEGATIVE','COMPLETE',false,true),item('MEDICAL_CURRENT','COMPLETE',true,true)];
ok(evaluateDispatchEligibility({workItems:satisfied}).state==='REVIEW','satisfied prerequisites cannot create READY from UI state alone');
ok(evaluateDispatchEligibility({workItems:satisfied,authorizedRelease:{authorized:true,actorId:'USR-SAFETY-1',transactionId:'REL-20260908-1'}}).state==='READY','DC-03 READY requires an auditable authorized release transaction');

// DC-04 and evidence binding adversarial cases.
const expected={carrierId:'CAR-UP',driverId:'DRV-1007',applicationId:'APP-2026-001',hiringCycleId:'CYCLE-1',requirementCode:'MVR'};
ok(validateComplianceEvidenceBinding(null,expected).code==='INVALID_EVIDENCE_REFERENCE','DC-04 arbitrary/non-resolving evidence reference is rejected');
const base:ComplianceEvidenceRecord={evidenceId:'EV-1',tenantId:'TEN-1',carrierId:'CAR-UP',driverId:'DRV-1007',applicationId:'APP-2026-001',hiringCycleId:'CYCLE-1',evidenceType:'MVR',sourceKind:'MANUAL_AUTHORITY',sourceReference:'MVR-20260908',observedAt:'2026-09-08T14:00:00Z',status:'VERIFIED',recordedBy:'USR-DQ-1',verifiedBy:'USR-DQ-1',verifiedAt:'2026-09-08T14:02:00Z',metadata:{}};
ok(validateComplianceEvidenceBinding(base,expected).ok,'same carrier/Driver/Application/Cycle verified evidence is accepted');
ok(validateComplianceEvidenceBinding({...base,carrierId:'CAR-OTHER'},expected).code==='EVIDENCE_CARRIER_MISMATCH','cross-carrier evidence is rejected');
ok(validateComplianceEvidenceBinding({...base,applicationId:null},expected).code==='EVIDENCE_APPLICATION_MISMATCH','unbound evidence cannot masquerade as Application-bound evidence');
ok(validateComplianceEvidenceBinding({...base,evidenceType:'PSP'},expected).code==='EVIDENCE_TYPE_MISMATCH','wrong evidence type is rejected');
const ch:ComplianceEvidenceRecord={...base,evidenceType:'CLEARINGHOUSE_QUERY',metadata:{resultState:'SOURCE_PENDING',queryType:'FULL',consentState:'OBTAINED'}};
ok(validateComplianceEvidenceBinding(ch,{...expected,requirementCode:'CLEARINGHOUSE_ELIGIBLE'}).code==='CLEARINGHOUSE_RESULT_NOT_PERMISSIVE','pending/non-permissive Clearinghouse evidence cannot satisfy dispatch');
const drugException:ComplianceEvidenceRecord={...base,evidenceType:'PREEMPLOYMENT_DRUG_TEST_EXCEPTION',metadata:{verificationState:'PENDING',regulatoryBasis:'49 CFR 382.301(b)',verificationReference:''}};
ok(validateComplianceEvidenceBinding(drugException,{...expected,requirementCode:'DRUG_TEST_NEGATIVE'}).code==='DRUG_TEST_EXCEPTION_NOT_VERIFIED','unverified 382.301 exception cannot satisfy dispatch');

// DC-05: contextual inspection preserves the exact operating context.
const lens=openContextLensInPlace({module:'Recruiting',carrierId:'CAR-UP',selectedDriverId:'DRV-1007',stage:'SCREENING',query:'Carlos',scrollTop:842},'WHY_BLOCKED','DRV-1007');
ok(lens.module==='Recruiting'&&lens.carrierId==='CAR-UP'&&lens.selectedDriverId==='DRV-1007'&&lens.stage==='SCREENING'&&lens.query==='Carlos'&&lens.scrollTop===842&&lens.contextLensOpen===true&&lens.routeJump===false,'DC-05 Why/Inspect opens in place with exact Recruiting context preserved');
console.log(`DETERMINISTIC_COMPLIANCE_CONTEXT_LENS total=${n} failures=0`);
