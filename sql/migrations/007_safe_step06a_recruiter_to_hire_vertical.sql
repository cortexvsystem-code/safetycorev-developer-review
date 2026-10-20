-- SafetyCoreV SAFE-STEP 06 / 06A
-- Recruiter-to-Hire end-to-end vertical.
-- Depends on migrations 001 -> 006.
-- HIRE is deliberately separate from DISPATCH ELIGIBILITY.

create extension if not exists pgcrypto;


alter table driver_employment_episodes add column if not exists application_id uuid references applications(application_id) on delete set null;
alter table driver_employment_episodes add column if not exists hiring_cycle_id uuid;
alter table driver_employment_episodes add column if not exists offer_id uuid references conditional_offers(offer_id) on delete set null;
alter table driver_employment_episodes add column if not exists hire_date date;
alter table driver_employment_episodes add column if not exists terminal text;
alter table driver_employment_episodes add column if not exists worker_classification text;
alter table driver_employment_episodes add column if not exists pay_plan_summary text;

create table if not exists hiring_cycles (
  hiring_cycle_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  application_id uuid not null references applications(application_id) on delete cascade,
  recruiting_lead_id text references recruiting_leads(lead_id) on delete set null,
  cycle_type text not null default 'NEW_HIRE' check (cycle_type in ('NEW_HIRE','REHIRE')),
  stage text not null default 'PREQUALIFIED',
  screening_status text not null default 'NOT_STARTED',
  safety_status text not null default 'NOT_REVIEWED',
  offer_status text not null default 'NONE',
  preemployment_status text not null default 'NOT_STARTED',
  orientation_status text not null default 'NOT_STARTED',
  employment_status text not null default 'NOT_EMPLOYED',
  dispatch_eligibility text not null default 'NOT_EVALUATED',
  position_title text,
  terminal text,
  hire_date date,
  employment_start_date date,
  worker_classification text,
  pay_plan_summary text,
  recruiter_user_id text references platform_users(user_id),
  next_required_action text not null default 'Issue secure Driver Application access',
  row_version integer not null default 1,
  employment_episode_id uuid references driver_employment_episodes(employment_episode_id) on delete set null,
  hired_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(application_id)
);
create index if not exists hiring_cycles_carrier_stage_idx on hiring_cycles(carrier_id,stage,updated_at desc);
create index if not exists hiring_cycles_driver_idx on hiring_cycles(carrier_id,driver_id,created_at desc);
do $$ begin
  if not exists (select 1 from pg_constraint where conname='driver_employment_episodes_hiring_cycle_fk') then
    alter table driver_employment_episodes add constraint driver_employment_episodes_hiring_cycle_fk foreign key (hiring_cycle_id) references hiring_cycles(hiring_cycle_id) on delete set null;
  end if;
end $$;

create table if not exists driver_protected_pii (
  driver_protected_pii_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  pii_type text not null check (pii_type in ('SSN')),
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  last4 text not null,
  key_version text not null,
  captured_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(driver_id,pii_type)
);

create table if not exists application_submissions (
  application_submission_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  application_id uuid not null references applications(application_id) on delete cascade,
  application_version_id uuid not null references application_versions(application_version_id) on delete restrict,
  submission_number integer not null,
  signer_name text not null,
  signed_at timestamptz not null,
  signature_method text not null default 'ELECTRONIC_TYPED_NAME',
  certification_version text not null default 'SCV_39121_V1',
  content_hash text not null,
  submitted_by_actor_type text not null,
  submitted_by_actor_id text,
  submitted_at timestamptz not null default now(),
  unique(application_id,submission_number)
);
create index if not exists application_submissions_app_idx on application_submissions(application_id,submission_number desc);

create table if not exists application_review_issues (
  application_review_issue_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  hiring_cycle_id uuid not null references hiring_cycles(hiring_cycle_id) on delete cascade,
  application_id uuid not null references applications(application_id) on delete cascade,
  issue_code text not null,
  label text not null,
  status text not null check (status in ('PASS','MISSING','CONFLICT','NEEDS_DRIVER','NEEDS_SAFETY','SOURCE_PENDING','RESOLVED')),
  field_reference text,
  detail text,
  created_by text,
  resolved_by text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists application_review_issues_cycle_idx on application_review_issues(hiring_cycle_id,status,created_at desc);

create table if not exists screening_work_items (
  screening_work_item_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  hiring_cycle_id uuid not null references hiring_cycles(hiring_cycle_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  application_id uuid not null references applications(application_id) on delete cascade,
  item_code text not null,
  label text not null,
  status text not null default 'PENDING',
  provider_state text not null default 'SOURCE_PENDING',
  owner_role text not null,
  required_for_hire boolean not null default false,
  required_for_dispatch boolean not null default true,
  source_reference text,
  evidence_reference text,
  due_at timestamptz,
  completed_at timestamptz,
  completed_by text,
  updated_at timestamptz not null default now(),
  unique(hiring_cycle_id,item_code)
);
create index if not exists screening_work_items_cycle_idx on screening_work_items(hiring_cycle_id,status,item_code);

create table if not exists safety_decisions (
  safety_decision_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  hiring_cycle_id uuid not null references hiring_cycles(hiring_cycle_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  application_id uuid not null references applications(application_id) on delete cascade,
  decision text not null check (decision in ('APPROVED','APPROVED_WITH_CONDITIONS','MORE_INFORMATION_REQUIRED','RETURN_TO_RECRUITING','SAFETY_HOLD','NOT_APPROVED')),
  reason text not null,
  conditions text,
  evidence_refs jsonb not null default '[]'::jsonb,
  decided_by text not null,
  decided_at timestamptz not null default now()
);
create index if not exists safety_decisions_cycle_idx on safety_decisions(hiring_cycle_id,decided_at desc);

alter table conditional_offers add column if not exists application_id uuid references applications(application_id) on delete set null;
alter table conditional_offers add column if not exists hiring_cycle_id uuid references hiring_cycles(hiring_cycle_id) on delete set null;
alter table conditional_offers add column if not exists expiration_at timestamptz;
create index if not exists conditional_offers_cycle_idx on conditional_offers(hiring_cycle_id,updated_at desc);

create table if not exists hire_prerequisites (
  hire_prerequisite_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  hiring_cycle_id uuid not null references hiring_cycles(hiring_cycle_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  item_code text not null,
  label text not null,
  status text not null default 'PENDING' check (status in ('REQUIRED','NOT_REQUIRED','PENDING','AWAITING_EXTERNAL','SOURCE_PENDING','COMPLETE','BLOCKED','WAIVED_BY_AUTHORIZED_POLICY')),
  owner_role text not null,
  provider_state text not null default 'INTERNAL',
  required_for_hire boolean not null default true,
  required_for_dispatch boolean not null default true,
  source_reference text,
  evidence_reference text,
  waiver_reason text,
  completed_by text,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(hiring_cycle_id,item_code)
);
create index if not exists hire_prerequisites_cycle_idx on hire_prerequisites(hiring_cycle_id,status,item_code);

create table if not exists communication_requests (
  communication_request_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  hiring_cycle_id uuid not null references hiring_cycles(hiring_cycle_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  event_code text not null,
  channel text not null,
  provider_state text not null default 'NOT_CONNECTED',
  delivery_status text not null default 'MANUAL_COMMUNICATION_REQUIRED',
  recipient_masked text,
  message_summary text,
  provider_message_id text,
  requested_by text,
  requested_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index if not exists communication_requests_cycle_idx on communication_requests(hiring_cycle_id,requested_at desc);


-- Lightweight carrier-approved offer choices for this hiring vertical only.
-- This is NOT the future Compensation Intelligence engine; it simply prevents free-text worker/pay classifications from becoming authoritative.
create table if not exists carrier_hiring_offer_configs (
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text primary key references carriers(carrier_id) on delete cascade,
  worker_classifications jsonb not null default '["W-2 Employee"]'::jsonb,
  pay_plan_summaries jsonb not null default '["Carrier-approved pay plan"]'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(worker_classifications)='array'),
  check (jsonb_typeof(pay_plan_summaries)='array')
);
insert into carrier_hiring_offer_configs(tenant_id,carrier_id)
select c.tenant_id,c.carrier_id from carriers c
on conflict (carrier_id) do nothing;


-- Carrier-owned HIRE/DISPATCH prerequisite policy for this vertical.
-- These flags deliberately keep HIRE policy separate from DISPATCH/DQ/audit eligibility.
create table if not exists carrier_hiring_prerequisite_configs (
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  item_code text not null,
  label text not null,
  active boolean not null default true,
  required_for_hire boolean not null default true,
  required_for_dispatch boolean not null default true,
  owner_role text not null,
  provider_state text not null default 'INTERNAL',
  default_status text not null default 'PENDING' check (default_status in ('PENDING','SOURCE_PENDING','AWAITING_EXTERNAL')),
  waiver_allowed boolean not null default false,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key(carrier_id,item_code)
);
insert into carrier_hiring_prerequisite_configs(
  tenant_id,carrier_id,item_code,label,active,required_for_hire,required_for_dispatch,owner_role,provider_state,default_status,waiver_allowed
)
select c.tenant_id,c.carrier_id,v.item_code,v.label,true,v.required_for_hire,v.required_for_dispatch,v.owner_role,v.provider_state,v.default_status,v.waiver_allowed
from carriers c
cross join (values
 ('APPLICATION_FINAL','Final signed Driver Application',true,true,'Recruiting','INTERNAL','PENDING',false),
 ('SAFETY_APPROVED','Safety approval permits hire',true,true,'Safety','INTERNAL','PENDING',false),
 ('CLEARINGHOUSE_ELIGIBLE','Clearinghouse pre-employment result permits safety-sensitive use',true,true,'D&A / Safety','NOT_CONNECTED','SOURCE_PENDING',false),
 ('DRUG_TEST_NEGATIVE','Pre-employment drug-test requirement satisfied',true,true,'D&A / Safety','NOT_CONNECTED','SOURCE_PENDING',false),
 ('MEDICAL_CURRENT','Medical qualification current/source verified',true,true,'Safety','SOURCE_PENDING','SOURCE_PENDING',false),
 ('CDL_CURRENT','CDL/license identity current/source verified',true,true,'Safety','SOURCE_PENDING','SOURCE_PENDING',false),
 ('MVR_REVIEW','Required MVR reviewed',true,true,'Safety','SOURCE_PENDING','SOURCE_PENDING',false),
 ('PRIOR_EMPLOYER','Prior-employer investigation state documented',false,true,'DQ Processor','MANUAL_PATH','PENDING',true),
 ('ROAD_TEST','Road test/equivalent decision documented',true,true,'Safety','INTERNAL','PENDING',true),
 ('ORIENTATION_CHECKIN','Orientation check-in completed',true,true,'Orientation','INTERNAL','PENDING',false),
 ('HOS_ELD_TRAINING','HOS / ELD / PC training completed',true,true,'Safety / ELD','INTERNAL','PENDING',false),
 ('DVIR_TRAINING','DVIR / inspection training completed',true,true,'Safety / Shop','INTERNAL','PENDING',false),
 ('ACCIDENT_TRAINING','Accident/incident reporting training completed',true,true,'Safety','INTERNAL','PENDING',false),
 ('DA_POLICY_ACK','D&A policy acknowledgement completed',true,true,'D&A / Safety','INTERNAL','PENDING',false),
 ('CARRIER_POLICIES','Carrier policies acknowledged',true,true,'Safety / HR','INTERNAL','PENDING',false),
 ('FINAL_SAFETY_INTERVIEW','Final Safety interview completed',true,true,'Safety Director','INTERNAL','PENDING',false),
 ('DRIVER_APP_LOGIN','Driver app/login setup',false,true,'Operations','INTERNAL','PENDING',false),
 ('EQUIPMENT_PLANNING','Equipment planning/assignment prepared',false,true,'Operations / Shop','INTERNAL','PENDING',false),
 ('PAYROLL_HR_HANDOFF','Payroll/HR handoff created',true,false,'HR','INTERNAL','PENDING',false),
 ('SAFETY_CONDITIONS','Safety approval conditions satisfied',true,true,'Safety','INTERNAL','PENDING',false)
) as v(item_code,label,required_for_hire,required_for_dispatch,owner_role,provider_state,default_status,waiver_allowed)
on conflict (carrier_id,item_code) do nothing;

create or replace function scv_hiring_transition_allowed(p_from text,p_to text)
returns boolean language sql immutable as $$
select p_from=p_to or case p_from
 when 'LEAD' then p_to in ('CONTACTED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED')
 when 'CONTACTED' then p_to in ('PREQUALIFIED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED')
 when 'PREQUALIFIED' then p_to in ('APPLICATION_INVITED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED')
 when 'APPLICATION_INVITED' then p_to in ('APPLICATION_IN_PROGRESS','APPLICATION_SUBMITTED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'APPLICATION_IN_PROGRESS' then p_to in ('APPLICATION_SUBMITTED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'APPLICATION_SUBMITTED' then p_to in ('RECRUITER_REVIEW','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'RECRUITER_REVIEW' then p_to in ('APPLICATION_IN_PROGRESS','SCREENING','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'SCREENING' then p_to in ('SAFETY_REVIEW','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'SAFETY_REVIEW' then p_to in ('RECRUITER_REVIEW','OFFER_PENDING','NOT_APPROVED','WITHDRAWN','DECLINED','POSITION_CLOSED')
 when 'OFFER_PENDING' then p_to in ('OFFER_ACCEPTED','DECLINED','WITHDRAWN','NOT_APPROVED','POSITION_CLOSED')
 when 'OFFER_ACCEPTED' then p_to in ('PREEMPLOYMENT_PENDING','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'PREEMPLOYMENT_PENDING' then p_to in ('ORIENTATION','READY_TO_HIRE','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'ORIENTATION' then p_to in ('READY_TO_HIRE','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'READY_TO_HIRE' then p_to in ('HIRED','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 when 'REHIRE_REVIEW' then p_to in ('APPLICATION_INVITED','APPLICATION_IN_PROGRESS','APPLICATION_SUBMITTED','WITHDRAWN','DECLINED','NOT_APPROVED','POSITION_CLOSED')
 else false end;
$$;

create or replace function ensure_hiring_cycle_v1(p_application_id uuid,p_actor_id text default null)
returns uuid language plpgsql as $$
declare a applications%rowtype; v_cycle uuid; v_lead text; v_type text; v_stage text; v_position text; v_terminal text; v_prequal text;
begin
  perform pg_advisory_xact_lock(hashtextextended('scv-hiring-cycle:'||p_application_id::text,0));
  select * into a from applications where application_id=p_application_id;
  if not found then raise exception 'Application not found' using errcode='P0002'; end if;
  select hiring_cycle_id into v_cycle from hiring_cycles where application_id=p_application_id;
  if v_cycle is not null then return v_cycle; end if;
  select rl.lead_id,
         coalesce(nullif(av.payload->'fields'->>'position',''),nullif(rl.metadata->'screening'->>'position',''),''),
         coalesce(nullif(av.payload->'fields'->>'terminal',''),nullif(rl.metadata->'screening'->>'terminal',''),''),
         upper(coalesce(nullif(rl.metadata->'screening'->>'prequalDecision',''),'FIT'))
    into v_lead,v_position,v_terminal,v_prequal
    from recruiting_leads rl
    left join application_versions av on av.application_id=a.application_id and av.version_number=a.current_version
   where rl.application_id=p_application_id order by rl.updated_at desc limit 1;
  v_type := case when exists(select 1 from driver_employment_episodes e where e.carrier_id=a.carrier_id and e.driver_id=a.driver_id) then 'REHIRE' else 'NEW_HIRE' end;
  v_stage := case
    when a.status='SUBMITTED' then 'APPLICATION_SUBMITTED'
    when a.status in ('IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW') then 'APPLICATION_IN_PROGRESS'
    when v_prequal='NOT_A_FIT' then 'NOT_APPROVED'
    when v_type='REHIRE' then 'REHIRE_REVIEW'
    when v_prequal='FIT' then 'PREQUALIFIED'
    when v_prequal='REVIEW' then 'CONTACTED'
    else 'LEAD' end;
  insert into hiring_cycles(tenant_id,carrier_id,driver_id,application_id,recruiting_lead_id,cycle_type,stage,position_title,terminal,next_required_action,closed_at)
  values(a.tenant_id,a.carrier_id,a.driver_id,a.application_id,v_lead,v_type,v_stage,v_position,v_terminal,
    case when v_stage='APPLICATION_SUBMITTED' then 'Recruiter review required'
         when v_stage='APPLICATION_IN_PROGRESS' then 'Driver must complete and submit the Application'
         when v_stage='CONTACTED' then 'Recruiter prequalification requires review before Application access'
         when v_stage='NOT_APPROVED' then 'Recruiting prequalification outcome: NOT A FIT'
         when v_stage='LEAD' then 'Complete recruiter prequalification'
         else 'Issue secure Driver Application access' end,
    case when v_stage='NOT_APPROVED' then now() else null end)
  returning hiring_cycle_id into v_cycle;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(a.tenant_id,a.carrier_id,'HIRING_CYCLE',v_cycle::text,'HIRING_CYCLE_CREATED',v_stage,jsonb_build_object('application_id',a.application_id,'driver_id',a.driver_id,'cycle_type',v_type,'actor_id',p_actor_id));
  return v_cycle;
end; $$;

create or replace function transition_hiring_cycle_v1(
 p_hiring_cycle_id uuid,p_expected_version integer,p_to_stage text,p_actor_id text,p_reason text default ''
) returns setof hiring_cycles language plpgsql as $$
declare c hiring_cycles%rowtype;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.row_version<>p_expected_version then raise exception 'Stale hiring-cycle revision' using errcode='40001'; end if;
  if p_to_stage not in ('CONTACTED','PREQUALIFIED','WITHDRAWN','NO_RESPONSE','DECLINED','DUPLICATE_RESOLVED','POSITION_CLOSED') then
    raise exception 'Consequential hiring stage % requires its dedicated transaction',p_to_stage using errcode='42501';
  end if;
  if not scv_hiring_transition_allowed(c.stage,p_to_stage) then raise exception 'Unauthorized hiring stage transition % -> %',c.stage,p_to_stage using errcode='23514'; end if;
  update hiring_cycles set stage=p_to_stage,row_version=row_version+1,updated_at=now(),
    closed_at=case when p_to_stage in ('HIRED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED') then coalesce(closed_at,now()) else null end,
    next_required_action=case p_to_stage
      when 'CONTACTED' then 'Complete recruiter prequalification'
      when 'PREQUALIFIED' then 'Issue secure Driver Application access'
      when 'APPLICATION_INVITED' then 'Driver must open and begin the Application'
      when 'APPLICATION_IN_PROGRESS' then 'Driver must complete and submit the Application'
      when 'APPLICATION_SUBMITTED' then 'Recruiter review required'
      when 'RECRUITER_REVIEW' then 'Resolve recruiter review issues or launch screening'
      when 'SCREENING' then 'Complete screening work and send packet to Safety'
      when 'SAFETY_REVIEW' then 'Safety decision required'
      when 'OFFER_PENDING' then 'Conditional offer requires candidate response'
      when 'OFFER_ACCEPTED' then 'Create pre-employment/orientation prerequisite set'
      when 'PREEMPLOYMENT_PENDING' then 'Complete required pre-employment prerequisites'
      when 'ORIENTATION' then 'Complete orientation prerequisites'
      when 'READY_TO_HIRE' then 'Authorized recruiter/HR must Commit Hire'
      when 'HIRED' then 'Hired — complete separate dispatch eligibility/release review'
      else 'Hiring cycle closed: '||p_to_stage end
  where hiring_cycle_id=p_hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,owner_user_id,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'HIRING_STAGE_TRANSITION',p_to_stage,p_actor_id,jsonb_build_object('from',c.stage,'to',p_to_stage,'reason',p_reason,'application_id',c.application_id,'driver_id',c.driver_id));
  return query select * from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id;
end; $$;

create or replace function submit_application_final_v1(
 p_application_id uuid,p_expected_version integer,p_payload jsonb,p_actor_type text,p_actor_id text,
 p_signature_name text,p_signed_at timestamptz,p_content_hash text
) returns table(application_id uuid,current_version integer,submission_number integer,submitted_at timestamptz)
language plpgsql as $$
declare a applications%rowtype; v_next integer; v_version_id uuid; v_submission integer; v_cycle uuid; v_now timestamptz:=now();
begin
  select * into a from applications where applications.application_id=p_application_id for update;
  if not found then raise exception 'Application not found' using errcode='P0002'; end if;
  if a.status not in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW') then raise exception 'Application is not open for submission' using errcode='55000'; end if;
  if a.current_version<>p_expected_version then raise exception 'Stale application revision' using errcode='40001'; end if;
  if coalesce(trim(p_signature_name),'')='' or p_signed_at is null then raise exception 'Electronic certification/signature is required' using errcode='23514'; end if;
  if not exists(select 1 from driver_protected_pii p where p.driver_id=a.driver_id and p.tenant_id=a.tenant_id and p.pii_type='SSN') then raise exception 'Protected SSN capture is required before submission' using errcode='23514'; end if;
  if coalesce(p_payload->'fields'->>'certifyTruth','')<>'Yes' then raise exception 'Applicant certification is required' using errcode='23514'; end if;
  if coalesce(p_payload->'fields'->>'authPrevEmployer','')<>'Yes' then raise exception 'Prior-employer investigation acknowledgement is required' using errcode='23514'; end if;
  v_next:=a.current_version+1;
  insert into application_versions(application_id,version_number,payload,content_hash,created_by,created_at)
    values(a.application_id,v_next,jsonb_set(coalesce(p_payload,'{}'::jsonb),'{submitted}','true'::jsonb,true),p_content_hash,p_actor_id,v_now)
    returning application_version_id into v_version_id;
  select coalesce(max(s.submission_number),0)+1 into v_submission from application_submissions s where s.application_id=a.application_id;
  insert into application_submissions(tenant_id,carrier_id,driver_id,application_id,application_version_id,submission_number,signer_name,signed_at,content_hash,submitted_by_actor_type,submitted_by_actor_id,submitted_at)
    values(a.tenant_id,a.carrier_id,a.driver_id,a.application_id,v_version_id,v_submission,trim(p_signature_name),p_signed_at,p_content_hash,p_actor_type,p_actor_id,v_now);
  update applications set current_version=v_next,status='SUBMITTED',submitted_at=v_now,updated_at=v_now where applications.application_id=a.application_id;
  v_cycle:=ensure_hiring_cycle_v1(a.application_id,p_actor_id);
  update hiring_cycles set stage='APPLICATION_SUBMITTED',row_version=row_version+1,next_required_action='Recruiter review required',updated_at=v_now where hiring_cycle_id=v_cycle;
  update recruiting_leads set stage='APPLICATION_SUBMITTED',progress=100,next_action='Recruiter review required',updated_at=v_now where application_id=a.application_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details,created_at)
    values(a.tenant_id,a.carrier_id,'APPLICATION',a.application_id::text,'APPLICATION_FINAL_SUBMITTED','SUBMITTED',jsonb_build_object('driver_id',a.driver_id,'version',v_next,'submission_number',v_submission,'actor_type',p_actor_type,'actor_id',p_actor_id,'signature_method','ELECTRONIC_TYPED_NAME'),v_now);
  return query select a.application_id,v_next,v_submission,v_now;
end; $$;

create or replace function begin_recruiter_review_v1(p_application_id uuid,p_actor_id text)
returns uuid language plpgsql as $$
declare a applications%rowtype; v_cycle uuid;
begin
  select * into a from applications where application_id=p_application_id for update;
  if not found then raise exception 'Application not found' using errcode='P0002'; end if;
  if a.status<>'SUBMITTED' then raise exception 'Recruiter review requires submitted Application' using errcode='23514'; end if;
  update applications set status='UNDER_REVIEW',updated_at=now() where application_id=p_application_id;
  v_cycle:=ensure_hiring_cycle_v1(p_application_id,p_actor_id);
  update hiring_cycles set stage='RECRUITER_REVIEW',row_version=row_version+1,next_required_action='Resolve recruiter review issues or launch screening',updated_at=now() where hiring_cycle_id=v_cycle;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(a.tenant_id,a.carrier_id,'APPLICATION',a.application_id::text,'RECRUITER_REVIEW_STARTED','UNDER_REVIEW',jsonb_build_object('actor_id',p_actor_id));
  return v_cycle;
end; $$;

create or replace function return_application_for_correction_v1(p_application_id uuid,p_actor_id text,p_issues jsonb)
returns uuid language plpgsql as $$
declare a applications%rowtype; v_cycle uuid; issue jsonb;
begin
  select * into a from applications where application_id=p_application_id for update;
  if not found then raise exception 'Application not found' using errcode='P0002'; end if;
  v_cycle:=ensure_hiring_cycle_v1(p_application_id,p_actor_id);
  for issue in select value from jsonb_array_elements(coalesce(p_issues,'[]'::jsonb)) loop
    insert into application_review_issues(tenant_id,carrier_id,hiring_cycle_id,application_id,issue_code,label,status,field_reference,detail,created_by)
    values(a.tenant_id,a.carrier_id,v_cycle,a.application_id,coalesce(issue->>'code','GENERAL'),coalesce(issue->>'label','Correction required'),'NEEDS_DRIVER',issue->>'fieldReference',issue->>'detail',p_actor_id);
  end loop;
  update applications set status='RETURNED_FOR_CORRECTION',updated_at=now() where application_id=p_application_id;
  update hiring_cycles set stage='APPLICATION_IN_PROGRESS',row_version=row_version+1,next_required_action='Driver must correct returned Application items and resubmit',updated_at=now() where hiring_cycle_id=v_cycle;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(a.tenant_id,a.carrier_id,'APPLICATION',a.application_id::text,'APPLICATION_RETURNED_FOR_CORRECTION','RETURNED_FOR_CORRECTION',jsonb_build_object('actor_id',p_actor_id,'issues',coalesce(p_issues,'[]'::jsonb)));
  return v_cycle;
end; $$;

create or replace function update_application_review_issue_v1(
 p_application_review_issue_id uuid,p_status text,p_actor_id text,p_detail text default null
) returns setof application_review_issues language plpgsql as $$
declare i application_review_issues%rowtype;
begin
  select * into i from application_review_issues where application_review_issue_id=p_application_review_issue_id for update;
  if not found then raise exception 'Application review issue not found' using errcode='P0002'; end if;
  if p_status not in ('PASS','MISSING','CONFLICT','NEEDS_DRIVER','NEEDS_SAFETY','SOURCE_PENDING','RESOLVED') then raise exception 'Invalid application review issue status' using errcode='22023'; end if;
  update application_review_issues set status=p_status,detail=coalesce(nullif(trim(p_detail),''),detail),
    resolved_by=case when p_status in ('PASS','RESOLVED') then p_actor_id else null end,
    resolved_at=case when p_status in ('PASS','RESOLVED') then now() else null end,updated_at=now()
  where application_review_issue_id=p_application_review_issue_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(i.tenant_id,i.carrier_id,'APPLICATION',i.application_id::text,'APPLICATION_REVIEW_ISSUE_UPDATED',p_status,
    jsonb_build_object('actor_id',p_actor_id,'issue_id',i.application_review_issue_id,'issue_code',i.issue_code,'prior_status',i.status));
  return query select * from application_review_issues where application_review_issue_id=p_application_review_issue_id;
end; $$;

create or replace function initialize_screening_work_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns integer language plpgsql as $$
declare c hiring_cycles%rowtype; v_count integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.stage not in ('RECRUITER_REVIEW','SCREENING') then raise exception 'Screening can only start after recruiter review' using errcode='23514'; end if;
  if exists(select 1 from application_review_issues i where i.hiring_cycle_id=c.hiring_cycle_id and i.status in ('MISSING','CONFLICT','NEEDS_DRIVER')) then raise exception 'Unresolved recruiter-review issues remain' using errcode='23514'; end if;
  insert into screening_work_items(tenant_id,carrier_id,hiring_cycle_id,driver_id,application_id,item_code,label,status,provider_state,owner_role,required_for_hire,required_for_dispatch)
  values
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'MVR','Motor Vehicle Record','SOURCE_PENDING','SOURCE_PENDING','Safety',true,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'PSP','FMCSA PSP','SOURCE_PENDING','NOT_CONNECTED','Safety',false,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'CDLIS','CDLIS / license identity','SOURCE_PENDING','NOT_CONNECTED','Safety',true,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'CLEARINGHOUSE','Clearinghouse pre-employment full query','SOURCE_PENDING','NOT_CONNECTED','D&A / Safety',true,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'MEDICAL','Medical qualification/source verification','SOURCE_PENDING','SOURCE_PENDING','Safety',true,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'DRUG_TEST','Pre-employment controlled-substances test','SOURCE_PENDING','NOT_CONNECTED','D&A / Safety',true,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'PRIOR_EMPLOYER','Prior-employer / safety-performance investigation','PENDING','MANUAL_PATH','DQ Processor',false,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'ROAD_TEST','Road test / equivalent decision','PENDING','INTERNAL','Safety',true,true)
  on conflict (hiring_cycle_id,item_code) do nothing;
  get diagnostics v_count=row_count;
  update hiring_cycles set stage='SCREENING',screening_status='IN_PROGRESS',row_version=row_version+1,next_required_action='Complete screening work and send packet to Safety',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SCREENING_WORK_INITIALIZED','IN_PROGRESS',jsonb_build_object('actor_id',p_actor_id,'items_created',v_count));
  return v_count;
end; $$;

create or replace function update_screening_work_item_v1(
 p_screening_work_item_id uuid,p_status text,p_actor_id text,p_source_reference text default null,p_evidence_reference text default null
) returns setof screening_work_items language plpgsql as $$
declare w screening_work_items%rowtype;
begin
  select * into w from screening_work_items where screening_work_item_id=p_screening_work_item_id for update;
  if not found then raise exception 'Screening item not found' using errcode='P0002'; end if;
  if p_status not in ('PENDING','SOURCE_PENDING','AWAITING_EXTERNAL','COMPLETE','BLOCKED','NOT_REQUIRED') then raise exception 'Invalid screening status' using errcode='22023'; end if;
  if p_status='COMPLETE' and w.provider_state<>'INTERNAL' and coalesce(trim(p_source_reference),'')='' then
    raise exception 'External/source item cannot be marked COMPLETE without authoritative source reference' using errcode='23514';
  end if;
  update screening_work_items set status=p_status,source_reference=coalesce(p_source_reference,source_reference),evidence_reference=coalesce(p_evidence_reference,evidence_reference),completed_by=case when p_status='COMPLETE' then p_actor_id else completed_by end,completed_at=case when p_status='COMPLETE' then now() else completed_at end,updated_at=now() where screening_work_item_id=p_screening_work_item_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(w.tenant_id,w.carrier_id,'HIRING_CYCLE',w.hiring_cycle_id::text,'SCREENING_ITEM_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',w.item_code,'source_reference',p_source_reference));
  return query select * from screening_work_items where screening_work_item_id=p_screening_work_item_id;
end; $$;

create or replace function send_to_safety_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns setof hiring_cycles language plpgsql as $$
declare c hiring_cycles%rowtype; v_block integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  select count(*) into v_block from screening_work_items where hiring_cycle_id=c.hiring_cycle_id and required_for_hire=true and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
  if v_block>0 then raise exception 'Required screening items are incomplete' using errcode='23514'; end if;
  update hiring_cycles set stage='SAFETY_REVIEW',screening_status='COMPLETE',row_version=row_version+1,next_required_action='Safety decision required',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details) values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SCREENING_SENT_TO_SAFETY','SAFETY_REVIEW',jsonb_build_object('actor_id',p_actor_id));
  return query select * from hiring_cycles where hiring_cycle_id=c.hiring_cycle_id;
end; $$;

create or replace function record_safety_decision_v1(
 p_hiring_cycle_id uuid,p_decision text,p_reason text,p_conditions text,p_evidence_refs jsonb,p_actor_id text
) returns setof hiring_cycles language plpgsql as $$
declare c hiring_cycles%rowtype; v_stage text;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.stage<>'SAFETY_REVIEW' then raise exception 'Safety decision requires SAFETY_REVIEW stage' using errcode='23514'; end if;
  if p_decision not in ('APPROVED','APPROVED_WITH_CONDITIONS','MORE_INFORMATION_REQUIRED','RETURN_TO_RECRUITING','SAFETY_HOLD','NOT_APPROVED') then raise exception 'Invalid Safety decision' using errcode='22023'; end if;
  if coalesce(trim(p_reason),'')='' then raise exception 'Safety decision reason is required' using errcode='22023'; end if;
  insert into safety_decisions(tenant_id,carrier_id,hiring_cycle_id,driver_id,application_id,decision,reason,conditions,evidence_refs,decided_by)
    values(c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,p_decision,p_reason,p_conditions,coalesce(p_evidence_refs,'[]'::jsonb),p_actor_id);
  v_stage:=case when p_decision in ('APPROVED','APPROVED_WITH_CONDITIONS') then 'OFFER_PENDING' when p_decision='RETURN_TO_RECRUITING' then 'RECRUITER_REVIEW' when p_decision='NOT_APPROVED' then 'NOT_APPROVED' else 'SAFETY_REVIEW' end;
  update hiring_cycles set stage=v_stage,safety_status=p_decision,row_version=row_version+1,next_required_action=case when v_stage='OFFER_PENDING' then 'Conditional offer ready to create' when v_stage='RECRUITER_REVIEW' then 'Safety returned Driver to Recruiting' when v_stage='NOT_APPROVED' then 'Hiring cycle closed: NOT_APPROVED' else 'Safety requires more information / hold resolution' end,updated_at=now(),closed_at=case when v_stage='NOT_APPROVED' then now() else closed_at end where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details) values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SAFETY_DECISION_RECORDED',p_decision,jsonb_build_object('actor_id',p_actor_id,'reason',p_reason,'conditions',p_conditions));
  return query select * from hiring_cycles where hiring_cycle_id=c.hiring_cycle_id;
end; $$;

create or replace function create_conditional_offer_version_v1(
 p_hiring_cycle_id uuid,p_terms jsonb,p_expiration_at timestamptz,p_actor_id text
) returns table(offer_id uuid,version_number integer,status text) language plpgsql as $$
declare c hiring_cycles%rowtype; v_offer uuid; v_version integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.stage<>'OFFER_PENDING' then raise exception 'Offer versions can only be created while the hiring cycle is OFFER_PENDING' using errcode='55000'; end if;
  if c.safety_status not in ('APPROVED','APPROVED_WITH_CONDITIONS') then raise exception 'Safety approval is required before an offer' using errcode='23514'; end if;
  select o.offer_id into v_offer from conditional_offers o where o.hiring_cycle_id=c.hiring_cycle_id order by o.updated_at desc limit 1 for update;
  if v_offer is null then
    insert into conditional_offers(tenant_id,carrier_id,driver_id,recruiting_lead_id,application_id,hiring_cycle_id,status,current_version,expiration_at)
      values(c.tenant_id,c.carrier_id,c.driver_id,c.recruiting_lead_id,c.application_id,c.hiring_cycle_id,'READY_TO_SEND',1,p_expiration_at) returning conditional_offers.offer_id into v_offer;
    v_version:=1;
  else
    select current_version+1 into v_version from conditional_offers where conditional_offers.offer_id=v_offer;
    update conditional_offers set current_version=v_version,status='READY_TO_SEND',expiration_at=p_expiration_at,updated_at=now() where conditional_offers.offer_id=v_offer;
  end if;
  insert into conditional_offer_versions(offer_id,version_number,terms,generated_at) values(v_offer,v_version,coalesce(p_terms,'{}'::jsonb),now());
  update hiring_cycles set stage='OFFER_PENDING',offer_status='READY_TO_SEND',row_version=row_version+1,next_required_action='Candidate electronic response required through secure Application access',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details) values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'CONDITIONAL_OFFER_VERSION_CREATED','READY_TO_SEND',jsonb_build_object('actor_id',p_actor_id,'offer_id',v_offer,'version',v_version));
  return query select v_offer,v_version,'READY_TO_SEND'::text;
end; $$;

create or replace function respond_conditional_offer_v1(
 p_offer_id uuid,p_response text,p_candidate_name text,p_response_at timestamptz,p_actor_id text,
 p_response_method text,p_source_reference text default null
) returns setof hiring_cycles language plpgsql as $$
declare o conditional_offers%rowtype; c hiring_cycles%rowtype; v_stage text; v_status text;
begin
  select * into o from conditional_offers where offer_id=p_offer_id for update;
  if not found then raise exception 'Offer not found' using errcode='P0002'; end if;
  select * into c from hiring_cycles where hiring_cycle_id=o.hiring_cycle_id for update;
  if p_response not in ('ACCEPTED','DECLINED') then raise exception 'Offer response must be ACCEPTED or DECLINED' using errcode='22023'; end if;
  if p_response_method not in ('APPLICANT_SESSION','STAFF_VERIFIED_MANUAL') then raise exception 'Invalid offer response method' using errcode='22023'; end if;
  if p_response_method='STAFF_VERIFIED_MANUAL' and coalesce(trim(p_source_reference),'')='' then raise exception 'Verified manual offer response requires source/evidence reference' using errcode='23514'; end if;
  if coalesce(trim(p_candidate_name),'')='' then raise exception 'Candidate acceptance/decline name is required' using errcode='22023'; end if;
  if o.status not in ('READY_TO_SEND','PENDING_SIGNATURE') then raise exception 'Offer is not open for candidate response' using errcode='55000'; end if;
  if o.expiration_at is not null and o.expiration_at < coalesce(p_response_at,now()) then raise exception 'Conditional offer is expired' using errcode='22023'; end if;
  v_status:=p_response; v_stage:=case when p_response='ACCEPTED' then 'OFFER_ACCEPTED' else 'DECLINED' end;
  update conditional_offers set status=v_status,updated_at=now() where offer_id=o.offer_id;
  update conditional_offer_versions set signed_at=p_response_at,signature_metadata=jsonb_build_object('candidate_name',p_candidate_name,'response',p_response,'actor_id',p_actor_id,'response_method',p_response_method,'source_reference',p_source_reference) where offer_id=o.offer_id and version_number=o.current_version;
  update hiring_cycles set stage=v_stage,offer_status=v_status,row_version=row_version+1,next_required_action=case when p_response='ACCEPTED' then 'Create pre-employment/orientation prerequisite set' else 'Hiring cycle closed: DECLINED' end,updated_at=now(),closed_at=case when p_response='DECLINED' then now() else closed_at end where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details) values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'CONDITIONAL_OFFER_RESPONSE',p_response,jsonb_build_object('offer_id',o.offer_id,'version',o.current_version,'candidate_name',p_candidate_name,'actor_id',p_actor_id,'response_method',p_response_method,'source_reference',p_source_reference));
  return query select * from hiring_cycles where hiring_cycle_id=c.hiring_cycle_id;
end; $$;

create or replace function initialize_hire_prerequisites_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns integer language plpgsql as $$
declare c hiring_cycles%rowtype; v_count integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.offer_status<>'ACCEPTED' then raise exception 'Accepted offer is required before pre-employment setup' using errcode='23514'; end if;
  insert into hire_prerequisites(tenant_id,carrier_id,hiring_cycle_id,driver_id,item_code,label,status,owner_role,provider_state,required_for_hire,required_for_dispatch)
  select c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,cfg.item_code,cfg.label,
         case when cfg.active then cfg.default_status else 'NOT_REQUIRED' end,
         cfg.owner_role,cfg.provider_state,cfg.required_for_hire,cfg.required_for_dispatch
    from carrier_hiring_prerequisite_configs cfg
   where cfg.carrier_id=c.carrier_id and cfg.item_code<>'SAFETY_CONDITIONS'
  on conflict (hiring_cycle_id,item_code) do nothing;
  if c.safety_status='APPROVED_WITH_CONDITIONS' then
    insert into hire_prerequisites(tenant_id,carrier_id,hiring_cycle_id,driver_id,item_code,label,status,owner_role,provider_state,required_for_hire,required_for_dispatch)
    select c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,cfg.item_code,cfg.label,
           case when cfg.active then cfg.default_status else 'NOT_REQUIRED' end,
           cfg.owner_role,cfg.provider_state,cfg.required_for_hire,cfg.required_for_dispatch
      from carrier_hiring_prerequisite_configs cfg
     where cfg.carrier_id=c.carrier_id and cfg.item_code='SAFETY_CONDITIONS'
    on conflict (hiring_cycle_id,item_code) do nothing;
  end if;

  -- Application final and Safety approval are already authoritative prerequisites of reaching an accepted offer.
  update hire_prerequisites set status='COMPLETE',completed_by=p_actor_id,completed_at=coalesce(completed_at,now()),updated_at=now()
   where hiring_cycle_id=c.hiring_cycle_id and item_code in ('APPLICATION_FINAL','SAFETY_APPROVED');
  select count(*) into v_count from hire_prerequisites where hiring_cycle_id=c.hiring_cycle_id;

  -- Reuse authoritative screening evidence instead of forcing the same source transaction twice.
  update hire_prerequisites p set
    status='COMPLETE',
    source_reference=coalesce(w.source_reference,p.source_reference),
    evidence_reference=coalesce(w.evidence_reference,p.evidence_reference),
    completed_by=coalesce(w.completed_by,p_actor_id),
    completed_at=coalesce(w.completed_at,now()),
    updated_at=now()
  from screening_work_items w
  where p.hiring_cycle_id=c.hiring_cycle_id and w.hiring_cycle_id=c.hiring_cycle_id and w.status='COMPLETE'
    and w.item_code=case p.item_code
      when 'CLEARINGHOUSE_ELIGIBLE' then 'CLEARINGHOUSE'
      when 'DRUG_TEST_NEGATIVE' then 'DRUG_TEST'
      when 'MEDICAL_CURRENT' then 'MEDICAL'
      when 'CDL_CURRENT' then 'CDLIS'
      when 'MVR_REVIEW' then 'MVR'
      when 'PRIOR_EMPLOYER' then 'PRIOR_EMPLOYER'
      when 'ROAD_TEST' then 'ROAD_TEST'
      else '__NO_MATCH__' end;

  update hiring_cycles set stage='PREEMPLOYMENT_PENDING',preemployment_status='IN_PROGRESS',orientation_status='IN_PROGRESS',row_version=row_version+1,next_required_action='Complete required pre-employment prerequisites',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details) values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'HIRE_PREREQUISITES_INITIALIZED','IN_PROGRESS',jsonb_build_object('actor_id',p_actor_id,'items_created',v_count));
  return v_count;
end; $$;

create or replace function update_hire_prerequisite_v1(
 p_hire_prerequisite_id uuid,p_status text,p_actor_id text,p_source_reference text default null,p_evidence_reference text default null,p_waiver_reason text default null
) returns setof hire_prerequisites language plpgsql as $$
declare h hire_prerequisites%rowtype; v_remaining integer; v_waiver_allowed boolean;
begin
  select * into h from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id for update;
  if not found then raise exception 'Hire prerequisite not found' using errcode='P0002'; end if;
  if p_status not in ('PENDING','AWAITING_EXTERNAL','SOURCE_PENDING','COMPLETE','BLOCKED','WAIVED_BY_AUTHORIZED_POLICY') then raise exception 'Prerequisite status cannot override carrier configuration' using errcode='22023'; end if;
  if p_status='COMPLETE' and h.provider_state in ('NOT_CONNECTED','SOURCE_PENDING','AWAITING_EXTERNAL','MANUAL_PATH') and coalesce(trim(p_source_reference),'')='' then raise exception 'External/source prerequisite cannot be completed without authoritative source reference' using errcode='23514'; end if;
  if p_status='WAIVED_BY_AUTHORIZED_POLICY' then
    if coalesce(trim(p_waiver_reason),'')='' then raise exception 'Authorized policy waiver requires a reason' using errcode='23514'; end if;
    select cfg.waiver_allowed into v_waiver_allowed from carrier_hiring_prerequisite_configs cfg where cfg.carrier_id=h.carrier_id and cfg.item_code=h.item_code;
    if coalesce(v_waiver_allowed,false)=false then raise exception 'Carrier policy does not authorize waiver for this prerequisite' using errcode='23514'; end if;
  end if;
  update hire_prerequisites set status=p_status,source_reference=coalesce(p_source_reference,source_reference),evidence_reference=coalesce(p_evidence_reference,evidence_reference),waiver_reason=case when p_status='WAIVED_BY_AUTHORIZED_POLICY' then p_waiver_reason else waiver_reason end,completed_by=case when p_status in ('COMPLETE','WAIVED_BY_AUTHORIZED_POLICY') then p_actor_id else completed_by end,completed_at=case when p_status in ('COMPLETE','WAIVED_BY_AUTHORIZED_POLICY') then now() else completed_at end,updated_at=now() where hire_prerequisite_id=p_hire_prerequisite_id;
  select count(*) into v_remaining from hire_prerequisites where hiring_cycle_id=h.hiring_cycle_id and required_for_hire=true and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
  if v_remaining=0 then update hiring_cycles set stage='READY_TO_HIRE',preemployment_status='COMPLETE',orientation_status='COMPLETE',employment_status='READY_TO_HIRE',row_version=row_version+1,next_required_action='Authorized recruiter/HR must Commit Hire',updated_at=now() where hiring_cycle_id=h.hiring_cycle_id;
  else update hiring_cycles set stage=case when exists(select 1 from hire_prerequisites p where p.hiring_cycle_id=h.hiring_cycle_id and p.item_code in ('ORIENTATION_CHECKIN','HOS_ELD_TRAINING','DVIR_TRAINING','ACCIDENT_TRAINING','DA_POLICY_ACK','CARRIER_POLICIES','FINAL_SAFETY_INTERVIEW') and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY')) then 'ORIENTATION' else 'PREEMPLOYMENT_PENDING' end,row_version=row_version+1,updated_at=now() where hiring_cycle_id=h.hiring_cycle_id and stage<>'HIRED'; end if;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details) values(h.tenant_id,h.carrier_id,'HIRING_CYCLE',h.hiring_cycle_id::text,'HIRE_PREREQUISITE_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',h.item_code,'source_reference',p_source_reference,'waiver_reason',p_waiver_reason));
  return query select * from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id;
end; $$;

create or replace function commit_hire_v1(
 p_hiring_cycle_id uuid,p_idempotency_key text,p_actor_id text,p_hire_date date,p_employment_start_date date
) returns table(hiring_cycle_id uuid,driver_id text,employment_episode_id uuid,employment_status text,dispatch_eligibility text)
language plpgsql as $$
declare c hiring_cycles%rowtype; v_episode uuid; v_episode_no integer; v_missing integer; v_offer conditional_offers%rowtype; v_terms jsonb;
begin
  if coalesce(trim(p_idempotency_key),'')='' then raise exception 'Commit Hire idempotency key is required' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('scv-commit-hire:'||p_hiring_cycle_id::text,0));
  select * into c from hiring_cycles where hiring_cycles.hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.employment_episode_id is not null and c.stage='HIRED' then return query select c.hiring_cycle_id,c.driver_id,c.employment_episode_id,c.employment_status,c.dispatch_eligibility; return; end if;
  if c.stage<>'READY_TO_HIRE' then raise exception 'Commit Hire requires READY_TO_HIRE stage' using errcode='23514'; end if;
  if c.safety_status not in ('APPROVED','APPROVED_WITH_CONDITIONS') then raise exception 'Safety decision does not permit hire' using errcode='23514'; end if;
  if c.offer_status<>'ACCEPTED' then raise exception 'Accepted conditional offer is required' using errcode='23514'; end if;
  select count(*) into v_missing from hire_prerequisites where hire_prerequisites.hiring_cycle_id=c.hiring_cycle_id and required_for_hire=true and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
  if v_missing>0 then raise exception 'Required hire prerequisites remain incomplete' using errcode='23514'; end if;
  select * into v_offer from conditional_offers where conditional_offers.hiring_cycle_id=c.hiring_cycle_id and status='ACCEPTED' order by updated_at desc limit 1;
  if not found then raise exception 'Accepted offer record not found' using errcode='23514'; end if;
  select terms into v_terms from conditional_offer_versions where offer_id=v_offer.offer_id and version_number=v_offer.current_version;
  if v_terms is null then raise exception 'Accepted offer version terms not found' using errcode='23514'; end if;
  if coalesce(trim(v_terms->>'workerClassification'),'')='' or coalesce(trim(v_terms->>'payPlanSummary'),'')='' then raise exception 'Accepted offer classification/pay plan is incomplete' using errcode='23514'; end if;
  select coalesce(max(e.episode_number),0)+1 into v_episode_no from driver_employment_episodes e where e.carrier_id=c.carrier_id and e.driver_id=c.driver_id;
  insert into driver_employment_episodes(tenant_id,carrier_id,driver_id,episode_number,start_date,position_title,status,application_id,hiring_cycle_id,offer_id,hire_date,terminal,worker_classification,pay_plan_summary)
    values(c.tenant_id,c.carrier_id,c.driver_id,v_episode_no,coalesce(p_employment_start_date,p_hire_date),coalesce(nullif(trim(v_terms->>'position'),''),c.position_title),'HIRED',c.application_id,c.hiring_cycle_id,v_offer.offer_id,p_hire_date,nullif(trim(v_terms->>'terminal'),''),nullif(trim(v_terms->>'workerClassification'),''),nullif(trim(v_terms->>'payPlanSummary'),'')) returning driver_employment_episodes.employment_episode_id into v_episode;
  update drivers set lifecycle_status='HIRED',updated_at=now() where drivers.driver_id=c.driver_id and drivers.tenant_id=c.tenant_id;
  update hiring_cycles set stage='HIRED',employment_status='HIRED',dispatch_eligibility='REVIEW',employment_episode_id=v_episode,hire_date=p_hire_date,employment_start_date=p_employment_start_date,position_title=coalesce(nullif(trim(v_terms->>'position'),''),position_title),terminal=coalesce(nullif(trim(v_terms->>'terminal'),''),terminal),worker_classification=nullif(trim(v_terms->>'workerClassification'),''),pay_plan_summary=nullif(trim(v_terms->>'payPlanSummary'),''),hired_at=now(),closed_at=now(),row_version=row_version+1,next_required_action='Hired — complete separate dispatch eligibility/release review',updated_at=now() where hiring_cycles.hiring_cycle_id=c.hiring_cycle_id;
  update recruiting_leads set stage='HIRED',progress=100,next_action='Post-hire onboarding / separate dispatch eligibility',updated_at=now() where application_id=c.application_id;
  insert into tasks(tenant_id,carrier_id,entity_type,entity_id,title,status,priority,owner_user_id)
    values(c.tenant_id,c.carrier_id,'DRIVER',c.driver_id,'Post-hire onboarding and dispatch eligibility review','OPEN','HIGH',null);
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'DRIVER_HIRED','HIRED',jsonb_build_object('actor_id',p_actor_id,'idempotency_key',p_idempotency_key,'driver_id',c.driver_id,'application_id',c.application_id,'employment_episode_id',v_episode,'hire_date',p_hire_date,'employment_start_date',p_employment_start_date,'position',v_terms->>'position','terminal',v_terms->>'terminal','worker_classification',v_terms->>'workerClassification','pay_plan_summary',v_terms->>'payPlanSummary','dispatch_ready_automatic',false));
  return query select c.hiring_cycle_id,c.driver_id,v_episode,'HIRED'::text,'REVIEW'::text;
end; $$;

create or replace function list_hiring_command_v1(p_carrier_id text,p_page integer default 1,p_page_size integer default 100)
returns table(
 hiring_cycle_id uuid,carrier_id text,driver_id text,application_id uuid,cycle_type text,stage text,
 application_status text,application_percent integer,screening_status text,safety_status text,offer_status text,
 preemployment_status text,orientation_status text,employment_status text,dispatch_eligibility text,
 driver_name text,position_title text,recruiter text,source text,age_in_stage_days integer,current_blocker text,next_required_action text,
 last_contact_at timestamptz,due_at timestamptz,total_count bigint
) language sql stable as $$
with scoped as (
 select c.*,a.status as app_status,a.completeness_percent,d.legal_first_name,d.legal_last_name,l.source,
        coalesce(l.metadata->>'recruiter','') recruiter,
        (select max(w.created_at) from workflow_events w where w.carrier_id=c.carrier_id and w.entity_type='HIRING_CYCLE' and w.entity_id=c.hiring_cycle_id::text) last_contact_at,
        (select min(t.due_at) from tasks t where t.carrier_id=c.carrier_id and t.entity_type in ('DRIVER','HIRING_CYCLE') and t.entity_id in (c.driver_id,c.hiring_cycle_id::text) and t.status='OPEN') due_at,
        (select p.label||': '||p.status from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and p.required_for_hire=true and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY') order by p.updated_at,p.item_code limit 1) prereq_blocker,
        count(*) over() total_count
 from hiring_cycles c
 join applications a on a.application_id=c.application_id
 join drivers d on d.driver_id=c.driver_id
 left join recruiting_leads l on l.application_id=c.application_id
 where c.carrier_id=p_carrier_id
)
select s.hiring_cycle_id,s.carrier_id,s.driver_id,s.application_id,s.cycle_type,s.stage,s.app_status,s.completeness_percent,
 s.screening_status,s.safety_status,s.offer_status,s.preemployment_status,s.orientation_status,s.employment_status,s.dispatch_eligibility,
 trim(coalesce(s.legal_first_name,'')||' '||coalesce(s.legal_last_name,'')),s.position_title,s.recruiter,s.source,
 greatest(0,floor(extract(epoch from (now()-s.updated_at))/86400)::integer),coalesce(s.prereq_blocker,''),s.next_required_action,s.last_contact_at,s.due_at,s.total_count
from scoped s order by s.updated_at desc,s.hiring_cycle_id desc
offset (greatest(1,p_page)-1)*least(250,greatest(1,p_page_size)) limit least(250,greatest(1,p_page_size));
$$;

-- Recruiter automation: deterministic server tasks derived from canonical cycle state.
-- This intentionally creates tasks/notifications only; external messaging remains provider-truthful.
create or replace function refresh_hiring_automation_tasks_v1(p_carrier_id text,p_actor_id text)
returns integer language plpgsql as $$
declare c hiring_cycles%rowtype; v_count integer:=0; v_title text; v_due timestamptz;
begin
  for c in select * from hiring_cycles where carrier_id=p_carrier_id and stage not in ('HIRED','WITHDRAWN','NO_RESPONSE','DECLINED','NOT_APPROVED','DUPLICATE_RESOLVED','POSITION_CLOSED') loop
    v_title := case
      when c.stage='APPLICATION_INVITED' and c.updated_at < now()-interval '24 hours' then 'Application not started — recruiter follow-up'
      when c.stage='APPLICATION_IN_PROGRESS' and c.updated_at < now()-interval '72 hours' then 'Application stale — Driver reminder / recruiter follow-up'
      when c.stage='APPLICATION_SUBMITTED' then 'Application submitted — recruiter review required'
      when c.stage='RECRUITER_REVIEW' then 'Recruiter review / correction action required'
      when c.stage='SCREENING' then 'Screening work requires owner action'
      when c.stage='SAFETY_REVIEW' then 'Safety review / information action required'
      when c.stage='OFFER_PENDING' then 'Conditional offer requires candidate response'
      when c.stage='OFFER_ACCEPTED' then 'Offer accepted — initialize pre-employment tasks'
      when c.stage='PREEMPLOYMENT_PENDING' then 'Pre-employment prerequisite due'
      when c.stage='ORIENTATION' then 'Orientation task due'
      when c.stage='READY_TO_HIRE' then 'Ready to Hire — recruiter/HR Commit Hire review'
      else null end;
    if v_title is not null and not exists(select 1 from tasks t where t.carrier_id=c.carrier_id and t.entity_type='HIRING_CYCLE' and t.entity_id=c.hiring_cycle_id::text and t.title=v_title and t.status='OPEN') then
      v_due := case when c.stage in ('APPLICATION_SUBMITTED','READY_TO_HIRE') then now() else now()+interval '1 day' end;
      insert into tasks(tenant_id,carrier_id,entity_type,entity_id,title,status,priority,owner_user_id,due_at)
      values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,v_title,'OPEN',case when c.stage in ('SAFETY_REVIEW','READY_TO_HIRE') then 'HIGH' else 'NORMAL' end,c.recruiter_user_id,v_due);
      insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,owner_user_id,details)
      values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'HIRING_AUTOMATION_TASK_CREATED','OPEN',p_actor_id,jsonb_build_object('title',v_title,'stage',c.stage,'due_at',v_due));
      v_count:=v_count+1;
    end if;
  end loop;
  return v_count;
end; $$;
