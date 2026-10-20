import {
  assertHiringStageTransition, canTransitionHiringStage, defaultHiringState,
  evaluateDispatchReadiness, evaluateHireReadiness, nextRequiredAction,
  type HiringStage, type HiringWorkItem,
} from '../src/hiringVertical';

let pass=0; const ok=(cond:boolean,msg:string)=>{if(!cond)throw new Error(`FAIL: ${msg}`);pass++;console.log(`PASS ${pass}: ${msg}`)};
const complete=(code:string,label=code,requiredForHire=true,requiredForDispatch=true):HiringWorkItem=>({code,label,status:'COMPLETE',ownerRole:'TEST',providerState:'INTERNAL',requiredForHire,requiredForDispatch});
const pending=(code:string,label=code,requiredForHire=true,requiredForDispatch=true):HiringWorkItem=>({code,label,status:'PENDING',ownerRole:'TEST',providerState:'SOURCE_PENDING',requiredForHire,requiredForDispatch});

// Scenario A — New hire stage progression.
const path:HiringStage[]=['LEAD','CONTACTED','PREQUALIFIED','APPLICATION_INVITED','APPLICATION_IN_PROGRESS','APPLICATION_SUBMITTED','RECRUITER_REVIEW','SCREENING','SAFETY_REVIEW','OFFER_PENDING','OFFER_ACCEPTED','PREEMPLOYMENT_PENDING','ORIENTATION','READY_TO_HIRE','HIRED'];
for(let i=0;i<path.length-1;i++) ok(canTransitionHiringStage(path[i],path[i+1]),`${path[i]} -> ${path[i+1]} is an authorized controlled transition`);
let threw=false;try{assertHiringStageTransition('LEAD','HIRED')}catch{threw=true}ok(threw,'client cannot jump LEAD directly to HIRED');

// Hire readiness is independent from Dispatch readiness.
const hireItems=[complete('APPLICATION_FINAL'),complete('SAFETY_APPROVED'),complete('CLEARINGHOUSE_ELIGIBLE'),complete('DRUG_TEST_NEGATIVE'),complete('MEDICAL_CURRENT')];
const hire=evaluateHireReadiness({safetyDecision:'APPROVED',offerStatus:'ACCEPTED',workItems:hireItems});
ok(hire.ready,'Safety approved + accepted offer + required hire prerequisites can reach READY TO HIRE');
const dispatch=evaluateDispatchReadiness({workItems:[...hireItems,pending('ELD_PROVISIONING','ELD provisioning',false,true)]});
ok(dispatch.state==='BLOCKED','Hire-ready does not imply Dispatch Ready when a dispatch prerequisite remains');
const dispatchSatisfied=evaluateDispatchReadiness({workItems:[...hireItems,complete('ELD_PROVISIONING','ELD provisioning',false,true)]});
ok(dispatchSatisfied.state==='REVIEW','Even satisfied dispatch prerequisites return REVIEW, not automatic READY');

// Blocking scenario.
const drugPendingItems=[complete('APPLICATION_FINAL'),complete('SAFETY_APPROVED'),complete('MEDICAL_CURRENT'),pending('DRUG_TEST_NEGATIVE','Pre-employment drug result',false,true)];
const blocked=evaluateHireReadiness({safetyDecision:'APPROVED',offerStatus:'ACCEPTED',workItems:drugPendingItems});
ok(blocked.ready&&!blocked.missingCodes.includes('DRUG_TEST_NEGATIVE'),'pending pre-employment drug result does not falsely block the Employment/Hire transaction');
const drugDispatch=evaluateDispatchReadiness({workItems:drugPendingItems});
ok(drugDispatch.state==='BLOCKED'&&drugDispatch.reasonCodes.includes('PREEMPLOYMENT_DRUG_TEST_REQUIRED'),'pending pre-employment drug result deterministically blocks Dispatch eligibility');
const safetyBlocked=evaluateHireReadiness({safetyDecision:'SAFETY_HOLD',offerStatus:'ACCEPTED',workItems:hireItems});
ok(!safetyBlocked.ready,'Safety hold prevents hire');
const offerBlocked=evaluateHireReadiness({safetyDecision:'APPROVED',offerStatus:'DRAFT',workItems:hireItems});
ok(!offerBlocked.ready,'draft offer cannot produce Ready to Hire');

// Rehire preserves one Driver but starts a new cycle path.
ok(canTransitionHiringStage('REHIRE_REVIEW','APPLICATION_INVITED'),'rehire review can open a new application cycle');
ok(nextRequiredAction({...defaultHiringState('REHIRE_REVIEW'),stage:'REHIRE_REVIEW'},[])?.toLowerCase().includes('historical'),'rehire next action explicitly preserves historical Driver context');

// Provider truth.
const providerPending:HiringWorkItem={code:'CLEARINGHOUSE_ELIGIBLE',label:'Clearinghouse',status:'SOURCE_PENDING',ownerRole:'D&A / Safety',providerState:'NOT_CONNECTED',requiredForHire:false,requiredForDispatch:true};
ok(evaluateHireReadiness({safetyDecision:'APPROVED',offerStatus:'ACCEPTED',workItems:[providerPending]}).ready,'NOT_CONNECTED/source-pending Clearinghouse state does not collapse Employment into Dispatch');
const clearinghouseDispatch=evaluateDispatchReadiness({workItems:[providerPending]});
ok(clearinghouseDispatch.state==='BLOCKED'&&clearinghouseDispatch.reasonCodes.includes('CLEARINGHOUSE_QUERY_REQUIRED'),'NOT_CONNECTED/source-pending Clearinghouse state blocks Dispatch');

// Terminal/side exits do not flow to Hire.
for(const side of ['WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED'] as HiringStage[]) ok(!canTransitionHiringStage(side,'HIRED'),`${side} cannot transition to HIRED`);

console.log(`SAFE_STEP_06A_DOMAIN total=${pass} failures=0`);
