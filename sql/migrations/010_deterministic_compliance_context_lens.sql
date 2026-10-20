-- SafetyCoreV SAFE-STEP 06 permanent addendum
-- Deterministic Compliance Gates + Contextual In-Place Inspection
-- Scope: active Recruiting/Hiring vertical only. No global module rewrite.

create table if not exists hiring_compliance_evidence_records (
  evidence_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  application_id uuid references applications(application_id) on delete cascade,
  hiring_cycle_id uuid references hiring_cycles(hiring_cycle_id) on delete cascade,
  requirement_code text not null,
  evidence_type text not null,
  source_kind text not null check (source_kind in ('DOCUMENT','MANUAL_AUTHORITY','PROVIDER')),
  source_reference text not null,
  document_id uuid references documents(document_id) on delete restrict,
  provider_name text,
  observed_at timestamptz not null,
  status text not null default 'VERIFIED' check (status in ('VERIFIED','REJECTED','REVOKED','SUPERSEDED')),
  recorded_by text not null,
  verified_by text not null,
  verified_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hiring_compliance_evidence_cycle_idx on hiring_compliance_evidence_records(hiring_cycle_id,status,observed_at desc);
create index if not exists hiring_compliance_evidence_driver_idx on hiring_compliance_evidence_records(carrier_id,driver_id,status,observed_at desc);

-- Final Dispatch READY is a separate Safety/DQ/DER-authorized transaction, never a UI toggle.
create table if not exists hiring_dispatch_releases(
 dispatch_release_id uuid primary key default gen_random_uuid(),
 tenant_id text not null,
 carrier_id text not null,
 driver_id text not null,
 hiring_cycle_id uuid not null references hiring_cycles(hiring_cycle_id) on delete cascade,
 status text not null default 'AUTHORIZED' check(status in ('AUTHORIZED','REVOKED')),
 source_versions jsonb not null default '{}'::jsonb,
 authorized_by text not null,
 authorized_at timestamptz not null default now(),
 revoked_by text,
 revoked_at timestamptz,
 revoke_reason text
);
create index if not exists idx_hiring_dispatch_releases_cycle on hiring_dispatch_releases(hiring_cycle_id,authorized_at desc);

create unique index if not exists uq_hiring_dispatch_release_active on hiring_dispatch_releases(hiring_cycle_id) where status='AUTHORIZED';

create or replace function scv_hiring_evidence_type_matches(p_requirement_code text,p_evidence_type text)
returns boolean language sql immutable as $$
select case upper(coalesce(p_requirement_code,''))
 when 'MVR' then upper(p_evidence_type) in ('MVR')
 when 'MVR_REVIEW' then upper(p_evidence_type) in ('MVR')
 when 'PSP' then upper(p_evidence_type) in ('PSP')
 when 'CDLIS' then upper(p_evidence_type) in ('CDLIS','CDL')
 when 'CDL_CURRENT' then upper(p_evidence_type) in ('CDLIS','CDL')
 when 'CLEARINGHOUSE' then upper(p_evidence_type)='CLEARINGHOUSE_QUERY'
 when 'CLEARINGHOUSE_ELIGIBLE' then upper(p_evidence_type)='CLEARINGHOUSE_QUERY'
 when 'MEDICAL' then upper(p_evidence_type) in ('MEDICAL_CERTIFICATE','MED_CARD')
 when 'MEDICAL_CURRENT' then upper(p_evidence_type) in ('MEDICAL_CERTIFICATE','MED_CARD')
 when 'DRUG_TEST' then upper(p_evidence_type) in ('PREEMPLOYMENT_DRUG_TEST','PREEMPLOYMENT_DRUG_TEST_EXCEPTION')
 when 'DRUG_TEST_NEGATIVE' then upper(p_evidence_type) in ('PREEMPLOYMENT_DRUG_TEST','PREEMPLOYMENT_DRUG_TEST_EXCEPTION')
 when 'PRIOR_EMPLOYER' then upper(p_evidence_type) in ('PRIOR_EMPLOYER_INVESTIGATION','VOE')
 when 'ROAD_TEST' then upper(p_evidence_type)='ROAD_TEST'
 else true end;
$$;

create or replace function scv_hiring_evidence_semantics_ok(p_requirement_code text,p_evidence_type text,p_metadata jsonb)
returns boolean language sql immutable as $$
select case
 when upper(coalesce(p_requirement_code,'')) in ('CLEARINGHOUSE','CLEARINGHOUSE_ELIGIBLE') then
   upper(coalesce(p_metadata->>'resultState',p_metadata->>'result_state','')) in ('NOT_PROHIBITED','DRIVER_NOT_PROHIBITED')
   and upper(coalesce(p_metadata->>'queryType',p_metadata->>'query_type',''))='FULL'
   and upper(coalesce(p_metadata->>'consentState',p_metadata->>'consent_state',''))='OBTAINED'
 when upper(coalesce(p_requirement_code,'')) in ('DRUG_TEST','DRUG_TEST_NEGATIVE') and upper(p_evidence_type)='PREEMPLOYMENT_DRUG_TEST' then
   upper(coalesce(p_metadata->>'resultState',p_metadata->>'result_state',''))='VERIFIED_NEGATIVE'
 when upper(coalesce(p_requirement_code,'')) in ('DRUG_TEST','DRUG_TEST_NEGATIVE') and upper(p_evidence_type)='PREEMPLOYMENT_DRUG_TEST_EXCEPTION' then
   upper(coalesce(p_metadata->>'verificationState',p_metadata->>'verification_state',''))='VERIFIED'
   and upper(coalesce(p_metadata->>'regulatoryBasis',p_metadata->>'regulatory_basis','')) like '%382.301%'
   and coalesce(trim(coalesce(p_metadata->>'verificationReference',p_metadata->>'verification_reference','')),'')<>''
 else true end;
$$;

create or replace function record_hiring_compliance_evidence_v1(
 p_hiring_cycle_id uuid,p_requirement_code text,p_evidence_type text,p_source_kind text,p_source_reference text,
 p_observed_at timestamptz,p_document_id uuid default null,p_provider_name text default null,p_metadata jsonb default '{}'::jsonb,p_actor_id text default null
) returns setof hiring_compliance_evidence_records language plpgsql as $$
declare c hiring_cycles%rowtype; d documents%rowtype; v_id uuid; v_source_kind text:=upper(trim(coalesce(p_source_kind,'')));
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if coalesce(trim(p_actor_id),'')='' then raise exception 'Authenticated evidence reviewer identity is required' using errcode='23514'; end if;
  if not scv_hiring_evidence_type_matches(p_requirement_code,p_evidence_type) then raise exception 'Evidence type does not match compliance requirement' using errcode='23514'; end if;
  if not scv_hiring_evidence_semantics_ok(p_requirement_code,p_evidence_type,coalesce(p_metadata,'{}'::jsonb)) then raise exception 'Evidence does not satisfy deterministic compliance semantics' using errcode='23514'; end if;
  if v_source_kind not in ('DOCUMENT','MANUAL_AUTHORITY','PROVIDER') then raise exception 'Invalid evidence source kind' using errcode='22023'; end if;
  if coalesce(trim(p_source_reference),'')='' then raise exception 'Evidence source reference is required' using errcode='23514'; end if;
  if p_observed_at is null then raise exception 'Evidence observed/received date is required' using errcode='23514'; end if;
  if v_source_kind='PROVIDER' and upper(coalesce(p_metadata->>'connectorState',p_metadata->>'connector_state',''))<>'CONNECTED' then
    raise exception 'Provider evidence cannot be authoritative while connector state is not CONNECTED' using errcode='23514';
  end if;
  if v_source_kind='DOCUMENT' then
    if p_document_id is null then raise exception 'Canonical document id is required for DOCUMENT evidence' using errcode='23514'; end if;
    select * into d from documents where document_id=p_document_id and tenant_id=c.tenant_id and carrier_id=c.carrier_id and status not in ('DELETED','VOID','REJECTED');
    if not found then raise exception 'Canonical document evidence is missing or outside carrier' using errcode='23514'; end if;
    if not exists(select 1 from document_entity_links l where l.document_id=d.document_id and l.entity_type='DRIVER' and l.entity_id=c.driver_id) then raise exception 'Document evidence is not bound to this Driver' using errcode='23514'; end if;
    if not exists(select 1 from document_entity_links l where l.document_id=d.document_id and ((l.entity_type='APPLICATION' and l.entity_id=c.application_id::text) or (l.entity_type='HIRING_CYCLE' and l.entity_id=c.hiring_cycle_id::text))) then raise exception 'Document evidence is not bound to this Application/Hiring Cycle' using errcode='23514'; end if;
  end if;
  insert into hiring_compliance_evidence_records(tenant_id,carrier_id,driver_id,application_id,hiring_cycle_id,requirement_code,evidence_type,source_kind,source_reference,document_id,provider_name,observed_at,status,recorded_by,verified_by,verified_at,metadata)
  values(c.tenant_id,c.carrier_id,c.driver_id,c.application_id,c.hiring_cycle_id,upper(p_requirement_code),upper(p_evidence_type),v_source_kind,trim(p_source_reference),p_document_id,nullif(trim(p_provider_name),''),p_observed_at,'VERIFIED',p_actor_id,p_actor_id,now(),coalesce(p_metadata,'{}'::jsonb))
  returning evidence_id into v_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'COMPLIANCE_EVIDENCE_VERIFIED','VERIFIED',jsonb_build_object('actor_id',p_actor_id,'evidence_id',v_id,'requirement_code',upper(p_requirement_code),'evidence_type',upper(p_evidence_type),'source_kind',v_source_kind,'restricted',upper(p_requirement_code) in ('CLEARINGHOUSE','CLEARINGHOUSE_ELIGIBLE','DRUG_TEST','DRUG_TEST_NEGATIVE')));
  return query select * from hiring_compliance_evidence_records where evidence_id=v_id;
end; $$;

-- Employment/Hire and safety-sensitive Dispatch remain separate axes.
-- These two Part 382 pre-employment controls are dispatch/safety-sensitive gates, not automatic employment blockers.
update carrier_hiring_prerequisite_configs
set required_for_hire=false,required_for_dispatch=true,updated_at=now(),version=version+1
where item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE') and required_for_hire=true;
update hire_prerequisites
set required_for_hire=false,required_for_dispatch=true,updated_at=now()
where item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE');
update screening_work_items
set required_for_hire=false,required_for_dispatch=true,updated_at=now()
where item_code in ('CLEARINGHOUSE','DRUG_TEST');

-- Future screening cycles use the same Hire-vs-Dispatch separation.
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
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'CLEARINGHOUSE','Clearinghouse pre-employment full query','SOURCE_PENDING','NOT_CONNECTED','D&A / Safety',false,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'MEDICAL','Medical qualification/source verification','SOURCE_PENDING','SOURCE_PENDING','Safety',true,true),
   (c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,'DRUG_TEST','Pre-employment controlled-substances test','SOURCE_PENDING','NOT_CONNECTED','D&A / Safety',false,true),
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
declare w screening_work_items%rowtype; e hiring_compliance_evidence_records%rowtype; v_evidence_id uuid; v_source text:=p_source_reference; v_requires_evidence boolean;
begin
  select * into w from screening_work_items where screening_work_item_id=p_screening_work_item_id for update;
  if not found then raise exception 'Screening item not found' using errcode='P0002'; end if;
  if p_status not in ('PENDING','SOURCE_PENDING','AWAITING_EXTERNAL','COMPLETE','BLOCKED','NOT_REQUIRED') then raise exception 'Invalid screening status' using errcode='22023'; end if;
  v_requires_evidence := p_status='COMPLETE' and (w.provider_state<>'INTERNAL' or w.item_code in ('CLEARINGHOUSE','DRUG_TEST'));
  if v_requires_evidence then
    if coalesce(trim(p_evidence_reference),'')='' then raise exception 'Canonical evidence reference is required' using errcode='23514'; end if;
    begin v_evidence_id:=p_evidence_reference::uuid; exception when invalid_text_representation then raise exception 'Invalid evidence reference' using errcode='23514'; end;
    select * into e from hiring_compliance_evidence_records where evidence_id=v_evidence_id and tenant_id=w.tenant_id and carrier_id=w.carrier_id and driver_id=w.driver_id and application_id=w.application_id and hiring_cycle_id=w.hiring_cycle_id and status='VERIFIED';
    if not found then raise exception 'Invalid, cross-record, or unverified evidence reference' using errcode='23514'; end if;
    if not scv_hiring_evidence_type_matches(w.item_code,e.evidence_type) or not scv_hiring_evidence_semantics_ok(w.item_code,e.evidence_type,e.metadata) then raise exception 'Evidence cannot satisfy this screening requirement' using errcode='23514'; end if;
    v_source:=e.source_reference;
  end if;
  update screening_work_items set status=p_status,source_reference=case when v_requires_evidence then v_source else coalesce(p_source_reference,source_reference) end,evidence_reference=case when v_requires_evidence then v_evidence_id::text else coalesce(p_evidence_reference,evidence_reference) end,completed_by=case when p_status='COMPLETE' then p_actor_id else completed_by end,completed_at=case when p_status='COMPLETE' then now() else completed_at end,updated_at=now() where screening_work_item_id=p_screening_work_item_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(w.tenant_id,w.carrier_id,'HIRING_CYCLE',w.hiring_cycle_id::text,'SCREENING_ITEM_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',w.item_code,'evidence_id',case when v_requires_evidence then v_evidence_id else null end,'restricted',w.item_code in ('CLEARINGHOUSE','DRUG_TEST')));
  return query select * from screening_work_items where screening_work_item_id=p_screening_work_item_id;
end; $$;

create or replace function update_hire_prerequisite_v1(
 p_hire_prerequisite_id uuid,p_status text,p_actor_id text,p_source_reference text default null,p_evidence_reference text default null,p_waiver_reason text default null
) returns setof hire_prerequisites language plpgsql as $$
declare h hire_prerequisites%rowtype; c hiring_cycles%rowtype; e hiring_compliance_evidence_records%rowtype; v_remaining integer; v_dispatch_blockers integer; v_waiver_allowed boolean; v_evidence_id uuid; v_source text:=p_source_reference; v_requires_evidence boolean;
begin
  select * into h from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id for update;
  if not found then raise exception 'Hire prerequisite not found' using errcode='P0002'; end if;
  -- Serialize prerequisite mutation with final Dispatch release to prevent stale READY races.
  select * into c from hiring_cycles where hiring_cycle_id=h.hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if p_status not in ('PENDING','AWAITING_EXTERNAL','SOURCE_PENDING','COMPLETE','BLOCKED','WAIVED_BY_AUTHORIZED_POLICY') then raise exception 'Prerequisite status cannot override carrier configuration' using errcode='22023'; end if;
  v_requires_evidence := p_status='COMPLETE' and (h.provider_state<>'INTERNAL' or h.item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE'));
  if v_requires_evidence then
    if coalesce(trim(p_evidence_reference),'')='' then raise exception 'Canonical evidence reference is required' using errcode='23514'; end if;
    begin v_evidence_id:=p_evidence_reference::uuid; exception when invalid_text_representation then raise exception 'Invalid evidence reference' using errcode='23514'; end;
    select * into e from hiring_compliance_evidence_records where evidence_id=v_evidence_id and tenant_id=h.tenant_id and carrier_id=h.carrier_id and driver_id=h.driver_id and hiring_cycle_id=h.hiring_cycle_id and status='VERIFIED';
    if not found then raise exception 'Invalid, cross-record, or unverified evidence reference' using errcode='23514'; end if;
    if not scv_hiring_evidence_type_matches(h.item_code,e.evidence_type) or not scv_hiring_evidence_semantics_ok(h.item_code,e.evidence_type,e.metadata) then raise exception 'Evidence cannot satisfy this hire prerequisite' using errcode='23514'; end if;
    v_source:=e.source_reference;
  end if;
  if p_status='WAIVED_BY_AUTHORIZED_POLICY' then
    if coalesce(trim(p_waiver_reason),'')='' then raise exception 'Authorized policy waiver requires a reason' using errcode='23514'; end if;
    select cfg.waiver_allowed into v_waiver_allowed from carrier_hiring_prerequisite_configs cfg where cfg.carrier_id=h.carrier_id and cfg.item_code=h.item_code;
    if coalesce(v_waiver_allowed,false)=false then raise exception 'Carrier policy does not authorize waiver for this prerequisite' using errcode='23514'; end if;
  end if;
  update hire_prerequisites set status=p_status,source_reference=case when v_requires_evidence then v_source else coalesce(p_source_reference,source_reference) end,evidence_reference=case when v_requires_evidence then v_evidence_id::text else coalesce(p_evidence_reference,evidence_reference) end,waiver_reason=case when p_status='WAIVED_BY_AUTHORIZED_POLICY' then p_waiver_reason else waiver_reason end,completed_by=case when p_status in ('COMPLETE','WAIVED_BY_AUTHORIZED_POLICY') then p_actor_id else completed_by end,completed_at=case when p_status in ('COMPLETE','WAIVED_BY_AUTHORIZED_POLICY') then now() else completed_at end,updated_at=now() where hire_prerequisite_id=p_hire_prerequisite_id;
  if h.required_for_dispatch then
    update hiring_dispatch_releases set status='REVOKED',revoked_by=p_actor_id,revoked_at=now(),revoke_reason='Dispatch prerequisite changed; prior release source snapshot is stale' where hiring_cycle_id=h.hiring_cycle_id and status='AUTHORIZED';
    select count(*) into v_dispatch_blockers from hire_prerequisites where hiring_cycle_id=h.hiring_cycle_id and required_for_dispatch=true and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
    update hiring_cycles set dispatch_eligibility=case when v_dispatch_blockers>0 then 'BLOCKED' else 'REVIEW' end,row_version=row_version+1,next_required_action=case when v_dispatch_blockers>0 then 'Resolve required dispatch prerequisites' else 'Final authorized dispatch release required' end,updated_at=now() where hiring_cycle_id=h.hiring_cycle_id;
  end if;
  -- A post-hire dispatch/compliance update may change Dispatch eligibility but must never roll Employment back out of HIRED.
  if c.stage<>'HIRED' then
    select count(*) into v_remaining from hire_prerequisites where hiring_cycle_id=h.hiring_cycle_id and required_for_hire=true and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
    if v_remaining=0 then update hiring_cycles set stage='READY_TO_HIRE',preemployment_status='COMPLETE',orientation_status='COMPLETE',employment_status='READY_TO_HIRE',row_version=row_version+1,next_required_action='Authorized recruiter/HR must Commit Hire',updated_at=now() where hiring_cycle_id=h.hiring_cycle_id;
    else update hiring_cycles set stage=case when exists(select 1 from hire_prerequisites p where p.hiring_cycle_id=h.hiring_cycle_id and p.item_code in ('ORIENTATION_CHECKIN','HOS_ELD_TRAINING','DVIR_TRAINING','ACCIDENT_TRAINING','DA_POLICY_ACK','CARRIER_POLICIES','FINAL_SAFETY_INTERVIEW') and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY')) then 'ORIENTATION' else 'PREEMPLOYMENT_PENDING' end,row_version=row_version+1,updated_at=now() where hiring_cycle_id=h.hiring_cycle_id; end if;
  end if;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(h.tenant_id,h.carrier_id,'HIRING_CYCLE',h.hiring_cycle_id::text,'HIRE_PREREQUISITE_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',h.item_code,'evidence_id',case when v_requires_evidence then v_evidence_id else null end,'waiver_reason',p_waiver_reason,'restricted',h.item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE')));
  return query select * from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id;
end; $$;

create or replace function authorize_dispatch_release_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns setof hiring_dispatch_releases language plpgsql as $$
declare c hiring_cycles%rowtype; v_blockers integer; v_release hiring_dispatch_releases%rowtype; v_versions jsonb;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if coalesce(trim(p_actor_id),'')='' then raise exception 'Authenticated release actor is required' using errcode='23514'; end if;
  if c.employment_status not in ('HIRED','EMPLOYED') or c.stage<>'HIRED' then raise exception 'Dispatch release requires a committed Hire/Employment transaction' using errcode='23514'; end if;
  select count(*) into v_blockers from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and p.required_for_dispatch=true and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
  if v_blockers>0 then raise exception 'Dispatch eligibility remains blocked by required prerequisites' using errcode='23514'; end if;
  select * into v_release from hiring_dispatch_releases where hiring_cycle_id=c.hiring_cycle_id and status='AUTHORIZED' order by authorized_at desc limit 1;
  if found then return next v_release; return; end if;
  select coalesce(jsonb_object_agg(item_code,coalesce(updated_at::text,'')),'{}'::jsonb) into v_versions from hire_prerequisites where hiring_cycle_id=c.hiring_cycle_id;
  insert into hiring_dispatch_releases(tenant_id,carrier_id,driver_id,hiring_cycle_id,status,source_versions,authorized_by)
  values(c.tenant_id,c.carrier_id,c.driver_id,c.hiring_cycle_id,'AUTHORIZED',v_versions,p_actor_id) returning * into v_release;
  update hiring_cycles set dispatch_eligibility='READY',row_version=row_version+1,next_required_action='Employment active — dispatch eligible',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'DISPATCH_ELIGIBILITY_RELEASED','READY',jsonb_build_object('actor_id',p_actor_id,'dispatch_release_id',v_release.dispatch_release_id,'source_versions',v_versions));
  return next v_release;
end; $$;

-- Command-list dispatch truth is derived from current prerequisites, never a green UI toggle.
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
        (select p.label||': '||p.status from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and p.required_for_hire=true and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY') order by p.updated_at,p.item_code limit 1) hire_blocker,
        (select p.label||': '||p.status from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and p.required_for_dispatch=true and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY') order by case p.item_code when 'CLEARINGHOUSE_ELIGIBLE' then 1 when 'DRUG_TEST_NEGATIVE' then 2 else 3 end,p.updated_at,p.item_code limit 1) dispatch_blocker,
        exists(select 1 from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and p.required_for_dispatch=true and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY')) dispatch_blocked,
        count(*) over() total_count
 from hiring_cycles c
 join applications a on a.application_id=c.application_id
 join drivers d on d.driver_id=c.driver_id
 left join recruiting_leads l on l.application_id=c.application_id
 where c.carrier_id=p_carrier_id
)
select s.hiring_cycle_id,s.carrier_id,s.driver_id,s.application_id,s.cycle_type,s.stage,s.app_status,s.completeness_percent,
 s.screening_status,s.safety_status,s.offer_status,s.preemployment_status,s.orientation_status,s.employment_status,
 case when s.dispatch_blocked then 'BLOCKED' else s.dispatch_eligibility end,
 trim(coalesce(s.legal_first_name,'')||' '||coalesce(s.legal_last_name,'')),s.position_title,s.recruiter,s.source,
 greatest(0,floor(extract(epoch from (now()-s.updated_at))/86400)::integer),coalesce(s.hire_blocker,case when s.stage='HIRED' then s.dispatch_blocker end,''),s.next_required_action,s.last_contact_at,s.due_at,s.total_count
from scoped s order by s.updated_at desc,s.hiring_cycle_id desc
offset (greatest(1,p_page)-1)*least(250,greatest(1,p_page_size)) limit least(250,greatest(1,p_page_size));
$$;
