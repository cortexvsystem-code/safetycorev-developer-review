-- SafetyCoreV SAFE-STEP 06 / 06A-WAVE-C-CORRECTION-01
-- Narrow finish-line correction: Screening->Safety integrity, canonical prerequisite provenance,
-- and exact SAFE-STEP 06A workflow authority. Additive after migration 012.

-- ---------------------------------------------------------------------------
-- A. EXACT SAFE-STEP 06A WORKFLOW AUTHORITY — NO SUBSTRING ROLE MATCHING
-- ---------------------------------------------------------------------------
create or replace function scv_workflow_role_action_allowed_v1(p_role_code text,p_action text)
returns boolean language sql immutable as $$
select case upper(coalesce(trim(p_action),''))
 when 'BEGIN_RECRUITER_REVIEW' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER','SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'
 )
 when 'RETURN_APPLICATION_FOR_CORRECTION' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER','SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'
 )
 when 'UPDATE_APPLICATION_REVIEW_ISSUE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER','SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'
 )
 when 'INITIALIZE_SCREENING' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER','SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'
 )
 when 'SEND_TO_SAFETY' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER','SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'
 )
 when 'UPDATE_GENERAL_SCREENING' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR'
 )
 when 'UPDATE_GENERAL_HIRE_PREREQUISITE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','HR','HR_MANAGER','RECRUIT','RECRUITER','RECRUITING_MANAGER',
   'OPERATIONS','OPERATIONS_MANAGER'
 )
 when 'RECORD_GENERAL_EVIDENCE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR'
 )
 else false end;
$$;

create or replace function scv_user_has_workflow_authority_v1(p_user_id text,p_carrier_id text,p_action text)
returns boolean language sql stable as $$
select exists(
  select 1 from carrier_memberships m
  where m.user_id=p_user_id and m.active=true
    and (m.carrier_id=p_carrier_id or m.carrier_id is null)
    and scv_workflow_role_action_allowed_v1(m.role_code,p_action)
);
$$;

-- ---------------------------------------------------------------------------
-- B. RECRUITER REVIEW / CORRECTION / SCREENING MUTATIONS USE EXACT AUTHORITY
-- ---------------------------------------------------------------------------
create or replace function begin_recruiter_review_v1(p_application_id uuid,p_actor_id text)
returns uuid language plpgsql as $$
declare a applications%rowtype; v_cycle uuid;
begin
  select * into a from applications where application_id=p_application_id for update;
  if not found then raise exception 'Application not found' using errcode='P0002'; end if;
  if not scv_user_has_workflow_authority_v1(p_actor_id,a.carrier_id,'BEGIN_RECRUITER_REVIEW') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: Recruiter review requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
  if a.status<>'SUBMITTED' then raise exception 'Recruiter review requires submitted Application' using errcode='23514'; end if;
  update applications set status='UNDER_REVIEW',updated_at=now() where application_id=p_application_id;
  v_cycle:=ensure_hiring_cycle_v1(p_application_id,p_actor_id);
  update hiring_cycles set stage='RECRUITER_REVIEW',row_version=row_version+1,next_required_action='Resolve recruiter review issues or launch screening',updated_at=now() where hiring_cycle_id=v_cycle;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(a.tenant_id,a.carrier_id,'APPLICATION',a.application_id::text,'RECRUITER_REVIEW_STARTED','UNDER_REVIEW',jsonb_build_object('actor_id',p_actor_id,'workflow_authority_checked',true));
  return v_cycle;
end; $$;

create or replace function return_application_for_correction_v1(p_application_id uuid,p_actor_id text,p_issues jsonb)
returns uuid language plpgsql as $$
declare a applications%rowtype; v_cycle uuid; issue jsonb;
begin
  select * into a from applications where application_id=p_application_id for update;
  if not found then raise exception 'Application not found' using errcode='P0002'; end if;
  if not scv_user_has_workflow_authority_v1(p_actor_id,a.carrier_id,'RETURN_APPLICATION_FOR_CORRECTION') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: Return for correction requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
  v_cycle:=ensure_hiring_cycle_v1(p_application_id,p_actor_id);
  for issue in select value from jsonb_array_elements(coalesce(p_issues,'[]'::jsonb)) loop
    insert into application_review_issues(tenant_id,carrier_id,hiring_cycle_id,application_id,issue_code,label,status,field_reference,detail,created_by)
    values(a.tenant_id,a.carrier_id,v_cycle,a.application_id,coalesce(issue->>'code','GENERAL'),coalesce(issue->>'label','Correction required'),'NEEDS_DRIVER',issue->>'fieldReference',issue->>'detail',p_actor_id);
  end loop;
  update applications set status='RETURNED_FOR_CORRECTION',updated_at=now() where application_id=p_application_id;
  update hiring_cycles set stage='APPLICATION_IN_PROGRESS',row_version=row_version+1,next_required_action='Driver must correct returned Application items and resubmit',updated_at=now() where hiring_cycle_id=v_cycle;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(a.tenant_id,a.carrier_id,'APPLICATION',a.application_id::text,'APPLICATION_RETURNED_FOR_CORRECTION','RETURNED_FOR_CORRECTION',jsonb_build_object('actor_id',p_actor_id,'issues',coalesce(p_issues,'[]'::jsonb),'workflow_authority_checked',true));
  return v_cycle;
end; $$;

create or replace function update_application_review_issue_v2(
  p_carrier_id text,p_hiring_cycle_id uuid,p_application_id uuid,p_application_review_issue_id uuid,
  p_reviewed_version integer,p_status text,p_actor_id text,p_detail text default null
) returns setof application_review_issues language plpgsql as $$
declare a applications%rowtype; i application_review_issues%rowtype;
begin
  if p_reviewed_version is null or p_reviewed_version < 1 then raise exception 'Reviewed Application revision is required' using errcode='22023'; end if;
  if p_status not in ('PASS','MISSING','CONFLICT','NEEDS_DRIVER','NEEDS_SAFETY','SOURCE_PENDING','RESOLVED') then raise exception 'Invalid application review issue status' using errcode='22023'; end if;
  select * into a from applications where application_id=p_application_id and carrier_id=p_carrier_id for update;
  if not found then raise exception 'Application/carrier binding mismatch' using errcode='42501'; end if;
  if not scv_user_has_workflow_authority_v1(p_actor_id,p_carrier_id,'UPDATE_APPLICATION_REVIEW_ISSUE') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: Application review mutation requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
  if a.current_version<>p_reviewed_version then raise exception 'Recruiter must review the current canonical Application revision before resolving this issue' using errcode='40001'; end if;
  select * into i from application_review_issues where application_review_issue_id=p_application_review_issue_id for update;
  if not found then raise exception 'Application review issue not found' using errcode='P0002'; end if;
  if i.carrier_id<>p_carrier_id or i.hiring_cycle_id<>p_hiring_cycle_id or i.application_id<>p_application_id then raise exception 'Application review issue binding mismatch' using errcode='42501'; end if;
  update application_review_issues set status=p_status,detail=coalesce(nullif(trim(p_detail),''),detail),
    resolved_by=case when p_status in ('PASS','RESOLVED') then p_actor_id else null end,
    resolved_at=case when p_status in ('PASS','RESOLVED') then now() else null end,updated_at=now()
  where application_review_issue_id=p_application_review_issue_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(i.tenant_id,i.carrier_id,'APPLICATION',i.application_id::text,'APPLICATION_REVIEW_ISSUE_UPDATED',p_status,
    jsonb_build_object('actor_id',p_actor_id,'issue_id',i.application_review_issue_id,'issue_code',i.issue_code,'prior_status',i.status,'reviewed_revision',p_reviewed_version,'hiring_cycle_id',p_hiring_cycle_id,'application_id',p_application_id,'workflow_authority_checked',true));
  return query select * from application_review_issues where application_review_issue_id=p_application_review_issue_id;
end; $$;

create or replace function initialize_screening_work_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns integer language plpgsql as $$
declare c hiring_cycles%rowtype; v_count integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if not scv_user_has_workflow_authority_v1(p_actor_id,c.carrier_id,'INITIALIZE_SCREENING') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: Screening initialization requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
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
  update hiring_cycles set stage='SCREENING',screening_status='IN_PROGRESS',row_version=row_version+1,next_required_action='Complete screening work and send packet to Safety',updated_at=now()
  where hiring_cycle_id=c.hiring_cycle_id and stage<>'SCREENING';
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SCREENING_WORK_INITIALIZED','IN_PROGRESS',jsonb_build_object('actor_id',p_actor_id,'items_created',v_count,'idempotent',true,'workflow_authority_checked',true));
  insert into tasks(tenant_id,carrier_id,entity_type,entity_id,title,status,priority,owner_user_id,due_at)
  select c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'Screening: '||w.label,'OPEN','NORMAL',c.recruiter_user_id,now()+interval '1 day'
  from screening_work_items w where w.hiring_cycle_id=c.hiring_cycle_id
    and not exists(select 1 from tasks t where t.carrier_id=c.carrier_id and t.entity_type='HIRING_CYCLE' and t.entity_id=c.hiring_cycle_id::text and t.title='Screening: '||w.label and t.status='OPEN');
  return v_count;
end; $$;

-- ---------------------------------------------------------------------------
-- C. SCREENING -> SAFETY HANDOFF REQUIRES SCREENING STAGE + ALL 8 CANONICAL ROWS
-- ---------------------------------------------------------------------------
create or replace function send_to_safety_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns setof hiring_cycles language plpgsql as $$
declare c hiring_cycles%rowtype; v_block integer; v_canonical_count integer; v_missing_codes text;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if not scv_user_has_workflow_authority_v1(p_actor_id,c.carrier_id,'SEND_TO_SAFETY') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: Safety handoff requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
  if c.stage<>'SCREENING' then raise exception 'SCREENING_STAGE_REQUIRED: Launch and complete Screening before sending to Safety' using errcode='23514'; end if;

  select count(distinct upper(w.item_code)) into v_canonical_count
  from screening_work_items w
  where w.hiring_cycle_id=c.hiring_cycle_id
    and upper(w.item_code) in ('MVR','PSP','CDLIS','CLEARINGHOUSE','MEDICAL','DRUG_TEST','PRIOR_EMPLOYER','ROAD_TEST');

  select string_agg(code,',' order by code) into v_missing_codes
  from unnest(array['MVR','PSP','CDLIS','CLEARINGHOUSE','MEDICAL','DRUG_TEST','PRIOR_EMPLOYER','ROAD_TEST']) code
  where not exists(select 1 from screening_work_items w where w.hiring_cycle_id=c.hiring_cycle_id and upper(w.item_code)=code);

  if v_canonical_count<>8 or v_missing_codes is not null then
    raise exception 'SCREENING_LEDGER_INCOMPLETE: canonical eight-item Screening ledger is required; missing=%',coalesce(v_missing_codes,'UNKNOWN') using errcode='23514';
  end if;

  select count(*) into v_block from screening_work_items
  where hiring_cycle_id=c.hiring_cycle_id and required_for_hire=true
    and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
  if v_block>0 then raise exception 'Required screening items are incomplete' using errcode='23514'; end if;

  update hiring_cycles set stage='SAFETY_REVIEW',screening_status='COMPLETE',row_version=row_version+1,next_required_action='Safety decision required',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SCREENING_SENT_TO_SAFETY','SAFETY_REVIEW',jsonb_build_object('actor_id',p_actor_id,'canonical_screening_rows',v_canonical_count,'workflow_authority_checked',true));
  return query select * from hiring_cycles where hiring_cycle_id=c.hiring_cycle_id;
end; $$;

-- ---------------------------------------------------------------------------
-- D. GENERAL SCREENING / PREREQUISITE MUTATIONS USE EXACT WORKFLOW AUTHORITY
--     Restricted federal paths preserve exact regulated authority from migration 011.
-- ---------------------------------------------------------------------------
create or replace function update_screening_work_item_v1(
 p_screening_work_item_id uuid,p_status text,p_actor_id text,p_source_reference text default null,p_evidence_reference text default null
) returns setof screening_work_items language plpgsql as $$
declare w screening_work_items%rowtype; e hiring_compliance_evidence_records%rowtype; v_evidence_id uuid; v_source text:=p_source_reference; v_requires_evidence boolean;
begin
  select * into w from screening_work_items where screening_work_item_id=p_screening_work_item_id for update;
  if not found then raise exception 'Screening item not found' using errcode='P0002'; end if;
  if upper(w.item_code) in ('CLEARINGHOUSE','DRUG_TEST') then
    if not scv_user_has_regulated_authority_v1(p_actor_id,w.carrier_id,'UPDATE_RESTRICTED_PREREQUISITE') then raise exception 'REGULATED_AUTHORITY_REQUIRED: restricted screening update requires exact regulated authority' using errcode='42501'; end if;
    if upper(coalesce(p_status,''))='NOT_REQUIRED' then raise exception 'FEDERAL_DISPATCH_GATE_NOT_WAIVABLE: restricted federal screening gate cannot be made not-required by carrier policy' using errcode='23514'; end if;
  else
    if not scv_user_has_workflow_authority_v1(p_actor_id,w.carrier_id,'UPDATE_GENERAL_SCREENING') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: general Screening mutation requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
  end if;
  if p_status not in ('PENDING','SOURCE_PENDING','AWAITING_EXTERNAL','COMPLETE','BLOCKED','NOT_REQUIRED') then raise exception 'Invalid screening status' using errcode='22023'; end if;
  v_requires_evidence:=p_status='COMPLETE' and (w.provider_state<>'INTERNAL' or upper(w.item_code) in ('CLEARINGHOUSE','DRUG_TEST'));
  if v_requires_evidence then
    if coalesce(trim(p_evidence_reference),'')='' then raise exception 'Canonical evidence reference is required' using errcode='23514'; end if;
    begin v_evidence_id:=p_evidence_reference::uuid; exception when invalid_text_representation then raise exception 'Invalid evidence reference' using errcode='23514'; end;
    select * into e from hiring_compliance_evidence_records where evidence_id=v_evidence_id and tenant_id=w.tenant_id and carrier_id=w.carrier_id and driver_id=w.driver_id and application_id=w.application_id and hiring_cycle_id=w.hiring_cycle_id and status='VERIFIED';
    if not found then raise exception 'Invalid, cross-record, or unverified evidence reference' using errcode='23514'; end if;
    if not scv_hiring_evidence_type_matches(w.item_code,e.evidence_type) or not scv_hiring_evidence_semantics_ok(w.item_code,e.evidence_type,e.metadata) then raise exception 'Evidence cannot satisfy this screening item' using errcode='23514'; end if;
    if upper(w.item_code) in ('CLEARINGHOUSE','DRUG_TEST') and not scv_hiring_compliance_evidence_valid_v1(v_evidence_id,w.hiring_cycle_id,w.item_code) then raise exception 'Restricted federal screening gate requires canonical currently-valid evidence' using errcode='23514'; end if;
    v_source:=e.source_reference;
  end if;
  update screening_work_items set status=p_status,source_reference=case when v_requires_evidence then v_source else coalesce(p_source_reference,source_reference) end,evidence_reference=case when v_requires_evidence then v_evidence_id::text else coalesce(p_evidence_reference,evidence_reference) end,completed_by=case when p_status='COMPLETE' then p_actor_id else completed_by end,completed_at=case when p_status='COMPLETE' then now() else completed_at end,updated_at=now() where screening_work_item_id=p_screening_work_item_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(w.tenant_id,w.carrier_id,'HIRING_CYCLE',w.hiring_cycle_id::text,'SCREENING_ITEM_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',w.item_code,'evidence_id',case when v_requires_evidence then v_evidence_id else null end,'restricted',upper(w.item_code) in ('CLEARINGHOUSE','DRUG_TEST'),'workflow_authority_checked',upper(w.item_code) not in ('CLEARINGHOUSE','DRUG_TEST')));
  return query select * from screening_work_items where screening_work_item_id=p_screening_work_item_id;
end; $$;

create or replace function update_hire_prerequisite_v1(
 p_hire_prerequisite_id uuid,p_status text,p_actor_id text,p_source_reference text default null,p_evidence_reference text default null,p_waiver_reason text default null
) returns setof hire_prerequisites language plpgsql as $$
declare h hire_prerequisites%rowtype; c hiring_cycles%rowtype; e hiring_compliance_evidence_records%rowtype; v_remaining integer; v_dispatch_blockers integer; v_waiver_allowed boolean; v_evidence_id uuid; v_source text:=p_source_reference; v_requires_evidence boolean;
begin
  select * into h from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id for update;
  if not found then raise exception 'Hire prerequisite not found' using errcode='P0002'; end if;
  select * into c from hiring_cycles where hiring_cycle_id=h.hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if scv_is_hard_federal_dispatch_gate_v1(h.item_code) then
    if not scv_user_has_regulated_authority_v1(p_actor_id,h.carrier_id,'UPDATE_RESTRICTED_PREREQUISITE') then raise exception 'REGULATED_AUTHORITY_REQUIRED: hard federal prerequisite requires exact regulated authority' using errcode='42501'; end if;
    if upper(coalesce(p_status,'')) in ('WAIVED_BY_AUTHORIZED_POLICY','NOT_REQUIRED') then raise exception 'FEDERAL_DISPATCH_GATE_NOT_WAIVABLE: hard federal Dispatch gate cannot be waived or made not-required' using errcode='23514'; end if;
  else
    if not scv_user_has_workflow_authority_v1(p_actor_id,h.carrier_id,'UPDATE_GENERAL_HIRE_PREREQUISITE') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: general Hire prerequisite mutation requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
  end if;
  if p_status not in ('PENDING','AWAITING_EXTERNAL','SOURCE_PENDING','COMPLETE','BLOCKED','WAIVED_BY_AUTHORIZED_POLICY') then raise exception 'Prerequisite status cannot override carrier configuration' using errcode='22023'; end if;
  v_requires_evidence := p_status='COMPLETE' and (h.provider_state<>'INTERNAL' or scv_is_hard_federal_dispatch_gate_v1(h.item_code));
  if v_requires_evidence then
    if coalesce(trim(p_evidence_reference),'')='' then raise exception 'Canonical evidence reference is required' using errcode='23514'; end if;
    begin v_evidence_id:=p_evidence_reference::uuid; exception when invalid_text_representation then raise exception 'Invalid evidence reference' using errcode='23514'; end;
    select * into e from hiring_compliance_evidence_records where evidence_id=v_evidence_id and tenant_id=h.tenant_id and carrier_id=h.carrier_id and driver_id=h.driver_id and hiring_cycle_id=h.hiring_cycle_id and status='VERIFIED';
    if not found then raise exception 'Invalid, cross-record, or unverified evidence reference' using errcode='23514'; end if;
    if not scv_hiring_evidence_type_matches(h.item_code,e.evidence_type) or not scv_hiring_evidence_semantics_ok(h.item_code,e.evidence_type,e.metadata) then raise exception 'Evidence cannot satisfy this hire prerequisite' using errcode='23514'; end if;
    if scv_is_hard_federal_dispatch_gate_v1(h.item_code) and not scv_hiring_compliance_evidence_valid_v1(v_evidence_id,h.hiring_cycle_id,h.item_code) then raise exception 'Hard federal Dispatch gate requires canonical currently-valid evidence' using errcode='23514'; end if;
    v_source:=e.source_reference;
  end if;
  if p_status='WAIVED_BY_AUTHORIZED_POLICY' then
    if coalesce(trim(p_waiver_reason),'')='' then raise exception 'Authorized policy waiver requires a reason' using errcode='23514'; end if;
    select cfg.waiver_allowed into v_waiver_allowed from carrier_hiring_prerequisite_configs cfg where cfg.carrier_id=h.carrier_id and cfg.item_code=h.item_code;
    if coalesce(v_waiver_allowed,false)=false then raise exception 'Carrier policy does not authorize waiver for this prerequisite' using errcode='23514'; end if;
  end if;
  update hire_prerequisites set status=p_status,required_for_dispatch=case when scv_is_hard_federal_dispatch_gate_v1(item_code) then true else required_for_dispatch end,
    source_reference=case when v_requires_evidence then v_source else coalesce(p_source_reference,source_reference) end,
    evidence_reference=case when v_requires_evidence then v_evidence_id::text else coalesce(p_evidence_reference,evidence_reference) end,
    waiver_reason=case when p_status='WAIVED_BY_AUTHORIZED_POLICY' then p_waiver_reason else null end,
    completed_by=case when p_status in ('COMPLETE','WAIVED_BY_AUTHORIZED_POLICY') then p_actor_id else completed_by end,
    completed_at=case when p_status in ('COMPLETE','WAIVED_BY_AUTHORIZED_POLICY') then now() else completed_at end,updated_at=now()
  where hire_prerequisite_id=p_hire_prerequisite_id;
  if h.required_for_dispatch or scv_is_hard_federal_dispatch_gate_v1(h.item_code) then
    update hiring_dispatch_releases set status='REVOKED',revoked_by=p_actor_id,revoked_at=now(),revoke_reason='Dispatch prerequisite changed; prior release source snapshot is stale' where hiring_cycle_id=h.hiring_cycle_id and status='AUTHORIZED';
    select count(*) into v_dispatch_blockers from hire_prerequisites p where p.hiring_cycle_id=h.hiring_cycle_id and (p.required_for_dispatch=true or scv_is_hard_federal_dispatch_gate_v1(p.item_code)) and not scv_dispatch_prerequisite_satisfied_v1(p.hire_prerequisite_id);
    update hiring_cycles set dispatch_eligibility=case when v_dispatch_blockers>0 then 'BLOCKED' else 'REVIEW' end,row_version=row_version+1,next_required_action=case when v_dispatch_blockers>0 then 'Resolve required dispatch prerequisites' else 'Final authorized dispatch release required' end,updated_at=now() where hiring_cycle_id=h.hiring_cycle_id;
  end if;
  if c.stage<>'HIRED' then
    select count(*) into v_remaining from hire_prerequisites where hiring_cycle_id=h.hiring_cycle_id and required_for_hire=true and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
    if v_remaining=0 then update hiring_cycles set stage='READY_TO_HIRE',preemployment_status='COMPLETE',orientation_status='COMPLETE',employment_status='READY_TO_HIRE',row_version=row_version+1,next_required_action='Authorized recruiter/HR must Commit Hire',updated_at=now() where hiring_cycle_id=h.hiring_cycle_id;
    else update hiring_cycles set stage=case when exists(select 1 from hire_prerequisites p where p.hiring_cycle_id=h.hiring_cycle_id and p.item_code in ('ORIENTATION_CHECKIN','HOS_ELD_TRAINING','DVIR_TRAINING','ACCIDENT_TRAINING','DA_POLICY_ACK','CARRIER_POLICIES','FINAL_SAFETY_INTERVIEW') and p.status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY')) then 'ORIENTATION' else 'PREEMPLOYMENT_PENDING' end,row_version=row_version+1,updated_at=now() where hiring_cycle_id=h.hiring_cycle_id; end if;
  end if;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(h.tenant_id,h.carrier_id,'HIRING_CYCLE',h.hiring_cycle_id::text,'HIRE_PREREQUISITE_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',h.item_code,'evidence_id',case when v_requires_evidence then v_evidence_id else null end,'waiver_reason',p_waiver_reason,'restricted',scv_is_hard_federal_dispatch_gate_v1(h.item_code),'workflow_authority_checked',not scv_is_hard_federal_dispatch_gate_v1(h.item_code)));
  return query select * from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id;
end; $$;

-- ---------------------------------------------------------------------------
-- E. CANONICAL PREREQUISITE PROVENANCE — NEVER USE INITIALIZER/APPLICANT FALLBACK
-- ---------------------------------------------------------------------------
create or replace function initialize_hire_prerequisites_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns integer language plpgsql as $$
declare
  c hiring_cycles%rowtype;
  a applications%rowtype;
  v_submission application_submissions%rowtype;
  v_safety safety_decisions%rowtype;
  v_count integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.offer_status<>'ACCEPTED' then raise exception 'Accepted offer is required before pre-employment setup' using errcode='23514'; end if;
  select * into a from applications where application_id=c.application_id and carrier_id=c.carrier_id and driver_id=c.driver_id;
  if not found then raise exception 'Application/Hiring Cycle binding mismatch' using errcode='42501'; end if;

  insert into hire_prerequisites(tenant_id,carrier_id,hiring_cycle_id,driver_id,item_code,label,status,owner_role,provider_state,required_for_hire,required_for_dispatch)
  select c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,cfg.item_code,cfg.label,case when cfg.active then cfg.default_status else 'NOT_REQUIRED' end,cfg.owner_role,cfg.provider_state,cfg.required_for_hire,cfg.required_for_dispatch
  from carrier_hiring_prerequisite_configs cfg where cfg.carrier_id=c.carrier_id and cfg.item_code<>'SAFETY_CONDITIONS'
  on conflict (hiring_cycle_id,item_code) do nothing;

  if c.safety_status='APPROVED_WITH_CONDITIONS' then
    insert into hire_prerequisites(tenant_id,carrier_id,hiring_cycle_id,driver_id,item_code,label,status,owner_role,provider_state,required_for_hire,required_for_dispatch)
    select c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,cfg.item_code,cfg.label,case when cfg.active then cfg.default_status else 'NOT_REQUIRED' end,cfg.owner_role,cfg.provider_state,cfg.required_for_hire,cfg.required_for_dispatch
    from carrier_hiring_prerequisite_configs cfg where cfg.carrier_id=c.carrier_id and cfg.item_code='SAFETY_CONDITIONS'
    on conflict (hiring_cycle_id,item_code) do nothing;
  end if;

  -- Immutable current Application submission is the only canonical APPLICATION_FINAL source.
  select s.* into v_submission
  from application_submissions s
  join application_versions av on av.application_version_id=s.application_version_id and av.application_id=s.application_id
  where s.application_id=c.application_id and s.carrier_id=c.carrier_id and s.driver_id=c.driver_id
    and av.version_number=a.current_version
    and s.signed_at is not null and nullif(trim(s.content_hash),'') is not null
    and nullif(trim(coalesce(s.submitted_by_actor_id,'')),'') is not null
  order by s.submission_number desc,s.submitted_at desc limit 1;

  if found then
    update hire_prerequisites set status='COMPLETE',source_reference='APPLICATION_SUBMISSION:'||v_submission.application_submission_id::text,
      evidence_reference='CONTENT_HASH:'||v_submission.content_hash,completed_by=v_submission.submitted_by_actor_id,
      completed_at=v_submission.submitted_at,updated_at=now()
    where hiring_cycle_id=c.hiring_cycle_id and item_code='APPLICATION_FINAL';
  else
    update hire_prerequisites set status='PENDING',source_reference=null,evidence_reference=null,completed_by=null,completed_at=null,updated_at=now()
    where hiring_cycle_id=c.hiring_cycle_id and item_code='APPLICATION_FINAL' and status='COMPLETE';
  end if;

  -- Safety approval is sourced only from the actual applicable Safety decision and actor.
  select s.* into v_safety from safety_decisions s
  where s.hiring_cycle_id=c.hiring_cycle_id and s.carrier_id=c.carrier_id and s.driver_id=c.driver_id and s.application_id=c.application_id
    and s.decision in ('APPROVED','APPROVED_WITH_CONDITIONS') and nullif(trim(s.decided_by),'') is not null
  order by s.decided_at desc limit 1;

  if found then
    update hire_prerequisites set status='COMPLETE',source_reference='SAFETY_DECISION:'||v_safety.safety_decision_id::text,
      evidence_reference=null,completed_by=v_safety.decided_by,completed_at=v_safety.decided_at,updated_at=now()
    where hiring_cycle_id=c.hiring_cycle_id and item_code='SAFETY_APPROVED';
    if v_safety.decision='APPROVED_WITH_CONDITIONS' then
      update hire_prerequisites set source_reference='SAFETY_DECISION:'||v_safety.safety_decision_id::text,
        evidence_reference=null,updated_at=now()
      where hiring_cycle_id=c.hiring_cycle_id and item_code='SAFETY_CONDITIONS';
    end if;
  else
    update hire_prerequisites set status='PENDING',source_reference=null,evidence_reference=null,completed_by=null,completed_at=null,updated_at=now()
    where hiring_cycle_id=c.hiring_cycle_id and item_code='SAFETY_APPROVED' and status='COMPLETE';
  end if;

  -- Reuse Screening completion only when its own completion provenance is valid.
  update hire_prerequisites p set status='COMPLETE',source_reference=w.source_reference,evidence_reference=w.evidence_reference,
    completed_by=w.completed_by,completed_at=w.completed_at,updated_at=now()
  from screening_work_items w
  where p.hiring_cycle_id=c.hiring_cycle_id and w.hiring_cycle_id=c.hiring_cycle_id and w.status='COMPLETE'
    and nullif(trim(coalesce(w.completed_by,'')),'') is not null and w.completed_at is not null
    and (w.provider_state='INTERNAL' or nullif(trim(coalesce(w.source_reference,'')),'') is not null or nullif(trim(coalesce(w.evidence_reference,'')),'') is not null)
    and w.item_code=case p.item_code
      when 'CLEARINGHOUSE_ELIGIBLE' then 'CLEARINGHOUSE'
      when 'DRUG_TEST_NEGATIVE' then 'DRUG_TEST'
      when 'MEDICAL_CURRENT' then 'MEDICAL'
      when 'CDL_CURRENT' then 'CDLIS'
      when 'MVR_REVIEW' then 'MVR'
      when 'PRIOR_EMPLOYER' then 'PRIOR_EMPLOYER'
      when 'ROAD_TEST' then 'ROAD_TEST'
      else '__NO_MATCH__' end;

  -- Known prior fallback defect: if a mapped prerequisite was completed by the Applicant Driver but
  -- the Screening source has no valid provenance, fail closed instead of preserving false provenance.
  update hire_prerequisites p set status='PENDING',source_reference=null,evidence_reference=null,completed_by=null,completed_at=null,updated_at=now()
  where p.hiring_cycle_id=c.hiring_cycle_id and p.status='COMPLETE' and p.completed_by=c.driver_id
    and p.item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE','MEDICAL_CURRENT','CDL_CURRENT','MVR_REVIEW','PRIOR_EMPLOYER','ROAD_TEST')
    and not exists(
      select 1 from screening_work_items w
      where w.hiring_cycle_id=c.hiring_cycle_id and w.status='COMPLETE'
        and nullif(trim(coalesce(w.completed_by,'')),'') is not null and w.completed_at is not null
        and (w.provider_state='INTERNAL' or nullif(trim(coalesce(w.source_reference,'')),'') is not null or nullif(trim(coalesce(w.evidence_reference,'')),'') is not null)
        and w.item_code=case p.item_code
          when 'CLEARINGHOUSE_ELIGIBLE' then 'CLEARINGHOUSE' when 'DRUG_TEST_NEGATIVE' then 'DRUG_TEST'
          when 'MEDICAL_CURRENT' then 'MEDICAL' when 'CDL_CURRENT' then 'CDLIS' when 'MVR_REVIEW' then 'MVR'
          when 'PRIOR_EMPLOYER' then 'PRIOR_EMPLOYER' when 'ROAD_TEST' then 'ROAD_TEST' else '__NO_MATCH__' end
    );

  select count(*) into v_count from hire_prerequisites where hiring_cycle_id=c.hiring_cycle_id;
  update hiring_cycles set stage='PREEMPLOYMENT_PENDING',preemployment_status='IN_PROGRESS',orientation_status='IN_PROGRESS',row_version=row_version+1,next_required_action='Complete required pre-employment prerequisites',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'HIRE_PREREQUISITES_INITIALIZED','IN_PROGRESS',
    jsonb_build_object('initializer_actor_id',p_actor_id,'items_created',v_count,'application_submission_id',case when v_submission.application_submission_id is null then null else v_submission.application_submission_id::text end,'safety_decision_id',case when v_safety.safety_decision_id is null then null else v_safety.safety_decision_id::text end,'canonical_provenance',true));
  return v_count;
end; $$;

-- ---------------------------------------------------------------------------
-- F. REPAIR EXISTING FALSE PROVENANCE USING THE SAME CANONICAL SOURCES
-- ---------------------------------------------------------------------------
with canonical_submission as (
  select distinct on (c.hiring_cycle_id) c.hiring_cycle_id,s.application_submission_id,s.submitted_by_actor_id,s.submitted_at,s.content_hash
  from hiring_cycles c
  join applications a on a.application_id=c.application_id and a.carrier_id=c.carrier_id and a.driver_id=c.driver_id
  join application_submissions s on s.application_id=c.application_id and s.carrier_id=c.carrier_id and s.driver_id=c.driver_id
  join application_versions av on av.application_version_id=s.application_version_id and av.application_id=s.application_id and av.version_number=a.current_version
  where s.signed_at is not null and nullif(trim(s.content_hash),'') is not null and nullif(trim(coalesce(s.submitted_by_actor_id,'')),'') is not null
  order by c.hiring_cycle_id,s.submission_number desc,s.submitted_at desc
)
update hire_prerequisites p set status='COMPLETE',source_reference='APPLICATION_SUBMISSION:'||cs.application_submission_id::text,
  evidence_reference='CONTENT_HASH:'||cs.content_hash,completed_by=cs.submitted_by_actor_id,completed_at=cs.submitted_at,updated_at=now()
from canonical_submission cs where p.hiring_cycle_id=cs.hiring_cycle_id and p.item_code='APPLICATION_FINAL';

with canonical_safety as (
  select distinct on (s.hiring_cycle_id) s.hiring_cycle_id,s.safety_decision_id,s.decision,s.decided_by,s.decided_at
  from safety_decisions s
  where s.decision in ('APPROVED','APPROVED_WITH_CONDITIONS') and nullif(trim(s.decided_by),'') is not null
  order by s.hiring_cycle_id,s.decided_at desc
)
update hire_prerequisites p set status='COMPLETE',source_reference='SAFETY_DECISION:'||cs.safety_decision_id::text,
  evidence_reference=null,completed_by=cs.decided_by,completed_at=cs.decided_at,updated_at=now()
from canonical_safety cs where p.hiring_cycle_id=cs.hiring_cycle_id and p.item_code='SAFETY_APPROVED';

with conditional_safety as (
  select distinct on (s.hiring_cycle_id) s.hiring_cycle_id,s.safety_decision_id
  from safety_decisions s where s.decision='APPROVED_WITH_CONDITIONS'
  order by s.hiring_cycle_id,s.decided_at desc
)
update hire_prerequisites p set source_reference='SAFETY_DECISION:'||cs.safety_decision_id::text,evidence_reference=null,updated_at=now()
from conditional_safety cs where p.hiring_cycle_id=cs.hiring_cycle_id and p.item_code='SAFETY_CONDITIONS';
