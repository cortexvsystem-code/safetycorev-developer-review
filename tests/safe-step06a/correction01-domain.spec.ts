import { dispatchWorkItemSatisfied, evaluateDispatchEligibility, isHardFederalDispatchGate, type HiringWorkItem } from '../../src/hiringVertical';
import { validateComplianceEvidenceBinding, validateDocumentEvidenceDescriptor, type ComplianceEvidenceRecord } from '../../src/complianceEvidence';

let n=0;const ok=(value:unknown,message:string)=>{if(!value)throw new Error(`FAIL: ${message}`);n++;console.log(`PASS ${n}: ${message}`)};
const item=(code:string,status:HiringWorkItem['status'],requiredForDispatch=true):HiringWorkItem=>({code,label:code,status,ownerRole:'Safety',providerState:'SOURCE_PENDING',requiredForHire:false,requiredForDispatch});

ok(isHardFederalDispatchGate('CLEARINGHOUSE_ELIGIBLE'),'Clearinghouse is centrally classified as a hard federal Dispatch gate');
ok(isHardFederalDispatchGate('DRUG_TEST_NEGATIVE'),'pre-employment drug test is centrally classified as a hard federal Dispatch gate');
ok(!isHardFederalDispatchGate('MVR_REVIEW'),'non-federal policy prerequisites are not reclassified as hard gates');

const chWaived=evaluateDispatchEligibility({workItems:[item('CLEARINGHOUSE_ELIGIBLE','WAIVED_BY_AUTHORIZED_POLICY',true),item('DRUG_TEST_NEGATIVE','COMPLETE',true)]});
ok(chWaived.state==='BLOCKED'&&chWaived.reasons.some(r=>r.code==='CLEARINGHOUSE_QUERY_REQUIRED'),'hard Clearinghouse gate rejects generic policy waiver');
const chDisabled=evaluateDispatchEligibility({workItems:[item('CLEARINGHOUSE_ELIGIBLE','NOT_REQUIRED',false),item('DRUG_TEST_NEGATIVE','COMPLETE',true)]});
ok(chDisabled.state==='BLOCKED'&&chDisabled.reasons.some(r=>r.code==='CLEARINGHOUSE_QUERY_REQUIRED'),'hard Clearinghouse gate remains required even when tenant requiredForDispatch flag is false');
const drugWaived=evaluateDispatchEligibility({workItems:[item('CLEARINGHOUSE_ELIGIBLE','COMPLETE',true),item('DRUG_TEST_NEGATIVE','WAIVED_BY_AUTHORIZED_POLICY',true)]});
ok(drugWaived.state==='BLOCKED'&&drugWaived.reasons.some(r=>r.code==='PREEMPLOYMENT_DRUG_TEST_REQUIRED'),'hard drug-test gate rejects generic policy waiver');
const drugDisabled=evaluateDispatchEligibility({workItems:[item('CLEARINGHOUSE_ELIGIBLE','COMPLETE',true),item('DRUG_TEST_NEGATIVE','NOT_REQUIRED',false)]});
ok(drugDisabled.state==='BLOCKED'&&drugDisabled.reasons.some(r=>r.code==='PREEMPLOYMENT_DRUG_TEST_REQUIRED'),'hard drug-test gate remains required even when generic tenant config is disabled');
ok(dispatchWorkItemSatisfied(item('MVR_REVIEW','NOT_REQUIRED',true)),'existing non-hard NOT_REQUIRED dispatch behavior is preserved');

const completeHard=[item('CLEARINGHOUSE_ELIGIBLE','COMPLETE',false),item('DRUG_TEST_NEGATIVE','COMPLETE',false)];
ok(evaluateDispatchEligibility({workItems:completeHard}).state==='REVIEW','COMPLETE hard gates still require the separate final Dispatch Release');
ok(evaluateDispatchEligibility({workItems:completeHard,authorizedRelease:{authorized:true,actorId:'USR-SAFETY',transactionId:'REL-C01'}}).state==='READY','COMPLETE hard gates plus auditable release can become READY');

const exceptionEvidence:ComplianceEvidenceRecord={
  evidenceId:'E-EX',tenantId:'TEN-1',carrierId:'CAR-UP',driverId:'DRV-1007',applicationId:'APP-1',hiringCycleId:'CYCLE-1',
  evidenceType:'PREEMPLOYMENT_DRUG_TEST_EXCEPTION',sourceKind:'MANUAL_AUTHORITY',sourceReference:'PRIOR-PROGRAM-VERIFY-20260908',
  observedAt:'2026-09-08T18:00:00Z',status:'VERIFIED',recordedBy:'USR-SAFETY',verifiedBy:'USR-SAFETY',verifiedAt:'2026-09-08T18:00:01Z',
  metadata:{verificationState:'VERIFIED',regulatoryBasis:'49 CFR 382.301(b)',verificationReference:'PRIOR-PROGRAM-VERIFY-20260908'}
};
ok(validateComplianceEvidenceBinding(exceptionEvidence,{carrierId:'CAR-UP',driverId:'DRV-1007',applicationId:'APP-1',hiringCycleId:'CYCLE-1',requirementCode:'DRUG_TEST_NEGATIVE'}).ok,'verified 382.301 exception is a canonical COMPLETE evidence path, not a waiver');

const wrongType=validateDocumentEvidenceDescriptor('MVR',{documentType:'OTHER',driverBound:true,applicationBound:true,verifiedVersion:{version:1,verifiedBy:'USR-SAFETY',verifiedAt:'2026-09-08T18:00:00Z'}});
ok(!wrongType.ok&&wrongType.code==='EVIDENCE_DOCUMENT_TYPE_MISMATCH','wrong canonical document_type cannot be promoted to MVR evidence');
const unverified=validateDocumentEvidenceDescriptor('MVR',{documentType:'MVR',driverBound:true,applicationBound:true,verifiedVersion:null});
ok(!unverified.ok&&unverified.code==='EVIDENCE_DOCUMENT_NOT_VERIFIED','MVR document without a verified version is rejected');
const wrongBinding=validateDocumentEvidenceDescriptor('MVR',{documentType:'MVR',driverBound:true,applicationBound:false,cycleBound:false,verifiedVersion:{version:2,verifiedBy:'USR-SAFETY',verifiedAt:'2026-09-08T18:00:00Z'}});
ok(!wrongBinding.ok&&wrongBinding.code==='EVIDENCE_DOCUMENT_BINDING_MISMATCH','verified document still fails if Application/Hiring Cycle binding is missing');
const verified=validateDocumentEvidenceDescriptor('MVR',{documentType:'MVR',driverBound:true,applicationBound:true,verifiedVersion:{version:2,verifiedBy:'USR-SAFETY',verifiedAt:'2026-09-08T18:00:00Z'}});
ok(verified.ok&&verified.documentVersion==='2','verified semantically-correct MVR version is accepted with version provenance');
const unknown=validateDocumentEvidenceDescriptor('UNKNOWN_REGULATED_TYPE',{documentType:'OTHER',driverBound:true,applicationBound:true,verifiedVersion:{version:1,verifiedBy:'USR',verifiedAt:'2026-09-08T18:00:00Z'}});
ok(!unknown.ok&&unknown.code==='EVIDENCE_DOCUMENT_TYPE_MISMATCH','unknown regulated DOCUMENT evidence type fails closed');

console.log(`SAFE_STEP_06A_CORRECTION01_DOMAIN total=${n} failures=0`);
