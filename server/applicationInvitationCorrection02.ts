import { createHash, randomBytes } from 'crypto';
import { assertCarrierAccess, postgresRestConfigured, postgresRestRequest } from './postgresRest.js';
import { isOpenApplicationStatus } from '../src/applicationStatus.js';

type StaffActor={uid:string;email?:string};
type ApplicationRow={application_id:string;tenant_id:string;carrier_id:string;driver_id:string;status:string};
type AccessRow={application_access_token_id:string};
const EARLY_ACCESS_STAGES=new Set(['LEAD','CONTACTED','PREQUALIFIED','REHIRE_REVIEW']);
const TERMINAL_STAGES=new Set(['HIRED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED']);
function fail(message:string,status=400,code?:string):never{throw Object.assign(new Error(message),{status,code})}
function hashToken(raw:string){return createHash('sha256').update(raw).digest('hex')}
function opaqueToken(bytes=32){return randomBytes(bytes).toString('base64url')}
function requireConfigured(){if(!postgresRestConfigured())fail('PostgreSQL is not configured',503,'POSTGRES_NOT_CONFIGURED')}

async function issue(actor:StaffActor,applicationId:string,carrierId:string,expiresHours:number,eventType:'APPLICANT_INVITATION_CREATED'|'APPLICANT_ACCESS_REISSUED'){
  requireConfigured();
  await assertCarrierAccess(actor.uid,carrierId);
  const apps=await postgresRestRequest<ApplicationRow[]>(`applications?application_id=eq.${encodeURIComponent(applicationId)}&select=application_id,tenant_id,carrier_id,driver_id,status&limit=1`);
  const row=apps[0];
  if(!row)fail('Application not found',404,'APPLICATION_NOT_FOUND');
  if(row.carrier_id!==carrierId)fail('Application is outside the authorized carrier',403,'WRONG_CARRIER');
  await postgresRestRequest('rpc/ensure_hiring_cycle_v1',{method:'POST',body:{p_application_id:row.application_id,p_actor_id:actor.uid}});
  const cycles=await postgresRestRequest<any[]>(`hiring_cycles?application_id=eq.${encodeURIComponent(row.application_id)}&carrier_id=eq.${encodeURIComponent(row.carrier_id)}&driver_id=eq.${encodeURIComponent(row.driver_id)}&select=hiring_cycle_id,stage,row_version,closed_at&limit=1`);
  const cycle=cycles[0];
  if(!cycle)fail('Hiring cycle is unavailable for applicant access',409,'HIRING_CYCLE_REQUIRED');
  const stage=String(cycle.stage||'');
  if(eventType==='APPLICANT_INVITATION_CREATED'){
    if(!isOpenApplicationStatus(row.status))fail('Initial application access cannot be issued for a historical/closed application',409,'HISTORICAL_APPLICATION_READ_ONLY');
    if(!EARLY_ACCESS_STAGES.has(stage))fail('Initial application access requires an open pre-hire Recruiting stage',409,'APPLICATION_ACCESS_STAGE_BLOCKED');
  }else if(TERMINAL_STAGES.has(stage)||cycle.closed_at){
    fail('Applicant access cannot be reissued for a closed hiring cycle',409,'HIRING_CYCLE_CLOSED');
  }
  const raw=opaqueToken();
  const expiresAt=new Date(Date.now()+Math.max(1,Math.min(168,expiresHours))*3600000).toISOString();
  const issued=await postgresRestRequest<AccessRow[]>('rpc/issue_application_invitation_atomic',{method:'POST',body:{
    p_application_id:row.application_id,p_tenant_id:row.tenant_id,p_carrier_id:row.carrier_id,p_driver_id:row.driver_id,
    p_invitation_token_hash:hashToken(raw),p_invitation_expires_at:expiresAt,p_created_by:actor.uid,
    p_revoke_existing_sessions:eventType==='APPLICANT_ACCESS_REISSUED',
  }});
  if(!(Array.isArray(issued)?issued[0]:issued))fail('Controlled applicant access issuance failed',500,'INVITATION_ISSUE_FAILED');
  await postgresRestRequest('workflow_events',{method:'POST',prefer:'return=minimal',body:[{
    tenant_id:row.tenant_id,carrier_id:row.carrier_id,entity_type:'APPLICATION',entity_id:row.application_id,
    event_type:eventType,event_status:'READY_TO_SEND',details:{expires_at:expiresAt,delivery_state:'MANUAL_PATH',driver_id:row.driver_id,stage_at_issue:stage,prequalification_synthesized:false},
  }]});
  // Existing database transition contract permits APPLICATION_INVITED from PREQUALIFIED/REHIRE_REVIEW only.
  // LEAD/CONTACTED issuance intentionally leaves the Hiring Cycle stage unchanged; Application status is independently canonical.
  if(eventType==='APPLICANT_INVITATION_CREATED'&&['PREQUALIFIED','REHIRE_REVIEW'].includes(stage)){
    await postgresRestRequest('rpc/transition_hiring_cycle_v1',{method:'POST',body:{p_hiring_cycle_id:cycle.hiring_cycle_id,p_expected_version:Number(cycle.row_version),p_to_stage:'APPLICATION_INVITED',p_actor_id:actor.uid,p_reason:'Secure application access created'}});
  }
  return {token:raw,expiresAt,status:'READY_TO_SEND',deliveryState:'MANUAL_PATH',driverId:row.driver_id,applicationId:row.application_id,stageAtIssue:stage};
}

export async function createApplicantInvitationCorrection02(actor:StaffActor,applicationId:string,carrierId:string,expiresHours=72){return issue(actor,applicationId,carrierId,expiresHours,'APPLICANT_INVITATION_CREATED')}
export async function reissueApplicantAccessCorrection02(actor:StaffActor,applicationId:string,carrierId:string,expiresHours=72){return issue(actor,applicationId,carrierId,expiresHours,'APPLICANT_ACCESS_REISSUED')}
