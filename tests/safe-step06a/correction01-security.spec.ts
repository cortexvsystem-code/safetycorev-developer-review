import { regulatedActionAllowed, type RegulatedAction } from '../../src/regulatedAuthority';
let n=0;const ok=(v:unknown,m:string)=>{if(!v)throw new Error(`FAIL: ${m}`);n++;console.log(`PASS ${n}: ${m}`)};
const actions:RegulatedAction[]=['RECORD_RESTRICTED_EVIDENCE','UPDATE_RESTRICTED_PREREQUISITE','AUTHORIZE_DISPATCH_RELEASE'];
for(const action of actions){
  ok(!regulatedActionAllowed(['SAFETY_VIEWER'],action),`SAFETY_VIEWER cannot ${action}`);
  ok(!regulatedActionAllowed(['DQ_READONLY'],action),`DQ_READONLY cannot ${action}`);
  ok(!regulatedActionAllowed(['NOT_SAFETY'],action),`NOT_SAFETY substring cannot ${action}`);
  ok(!regulatedActionAllowed(['RECRUIT'],action),`RECRUIT cannot ${action}`);
  ok(regulatedActionAllowed(['SAFETY_DIRECTOR'],action),`SAFETY_DIRECTOR can ${action}`);
  ok(regulatedActionAllowed(['SAFETY_MANAGER'],action),`SAFETY_MANAGER can ${action}`);
  ok(regulatedActionAllowed(['DQ_PROCESSOR'],action),`DQ_PROCESSOR can ${action}`);
  ok(regulatedActionAllowed(['DER_RESTRICTED'],action),`DER_RESTRICTED can ${action}`);
  ok(regulatedActionAllowed(['MASTER_ADMIN'],action),`MASTER_ADMIN can ${action}`);
}
ok(!regulatedActionAllowed(['DQ'],'RECORD_SAFETY_DECISION'),'DQ alone cannot record the final Safety decision');
ok(!regulatedActionAllowed(['SAFETY_VIEWER'],'RECORD_SAFETY_DECISION'),'SAFETY_VIEWER cannot record Safety decision');
ok(regulatedActionAllowed(['SAFETY_DIRECTOR'],'RECORD_SAFETY_DECISION'),'SAFETY_DIRECTOR can record Safety decision');
ok(regulatedActionAllowed(['CARRIER_ADMIN'],'RECORD_SAFETY_DECISION'),'explicit CARRIER_ADMIN authority is preserved');
console.log(`SAFE_STEP_06A_CORRECTION01_SECURITY total=${n} failures=0`);
