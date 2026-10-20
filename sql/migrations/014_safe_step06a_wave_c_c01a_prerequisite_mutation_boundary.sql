-- SafetyCoreV SAFE-STEP 06 / 06A-WAVE-C-CORRECTION-01A
-- Layer 2: one non-bypassable prerequisite mutation boundary.
-- Additive after migration 013. Screening -> Safety is intentionally untouched.

-- Extend the exact GENERAL prerequisite workflow map to the accepted Orientation roles.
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
   'OPERATIONS','OPERATIONS_MANAGER','ORIENTATION','ORIENTATION_COORDINATOR','DQ','DQ_PROCESSOR'
 )
 when 'RECORD_GENERAL_EVIDENCE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR'
 )
 else false end;
$$;

create or replace function scv_hire_prerequisite_mutation_lane_v1(p_item_code text)
returns text language sql immutable as $$
select case upper(coalesce(trim(p_item_code),''))
  when 'APPLICATION_FINAL' then 'SOURCE_DERIVED'
  when 'SAFETY_APPROVED' then 'SOURCE_DERIVED'
  when 'CLEARINGHOUSE_ELIGIBLE' then 'RESTRICTED_REGULATED'
  when 'DRUG_TEST_NEGATIVE' then 'RESTRICTED_REGULATED'
  else 'GENERAL'
end;
$$;

create or replace function scv_prerequisite_item_role_allowed_v1(p_role_code text,p_item_code text)
returns boolean language sql immutable as $$
with normalized as (
  select upper(coalesce(trim(p_role_code),'')) role_code, upper(coalesce(trim(p_item_code),'')) item_code
)
select case
  when item_code in ('APPLICATION_FINAL','SAFETY_APPROVED') then false
  when item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE') then role_code in (
    'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
    'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR','DER','DER_RESTRICTED'
  )
  when item_code in ('MEDICAL_CURRENT','MVR_REVIEW','CDL_CURRENT','ROAD_TEST','SAFETY_CONDITIONS','HOS_ELD_TRAINING','DVIR_TRAINING','ACCIDENT_TRAINING','DA_POLICY_ACK','FINAL_SAFETY_INTERVIEW') then role_code in (
    'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
    'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR'
  )
  when item_code='PAYROLL_HR_HANDOFF' then role_code in (
    'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER','HR','HR_MANAGER'
  )
  when item_code in ('DRIVER_APP_LOGIN','EQUIPMENT_PLANNING') then role_code in (
    'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER','OPERATIONS','OPERATIONS_MANAGER'
  )
  when item_code='CARRIER_POLICIES' then role_code in (
    'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
    'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','HR','HR_MANAGER'
  )
  when item_code='ORIENTATION_CHECKIN' then role_code in (
    'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
    'ORIENTATION','ORIENTATION_COORDINATOR','HR','HR_MANAGER','RECRUIT','RECRUITER','RECRUITING_MANAGER','SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'
  )
  else role_code in (
    'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
    'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','HR','HR_MANAGER','RECRUIT','RECRUITER','RECRUITING_MANAGER','OPERATIONS','OPERATIONS_MANAGER'
  )
end from normalized;
$$;

create or replace function scv_user_has_prerequisite_item_authority_v1(p_user_id text,p_carrier_id text,p_item_code text)
returns boolean language sql stable as $$
select exists(
  select 1 from carrier_memberships m
  where m.user_id=p_user_id and m.active=true
    and (m.carrier_id=p_carrier_id or m.carrier_id is null)
    and scv_prerequisite_item_role_allowed_v1(m.role_code,p_item_code)
);
$$;

create or replace function update_hire_prerequisite_v1(
 p_hire_prerequisite_id uuid,p_status text,p_actor_id text,p_source_reference text default null,p_evidence_reference text default null,p_waiver_reason text default null
) returns setof hire_prerequisites language plpgsql as $$
declare h hire_prerequisites%rowtype; c hiring_cycles%rowtype; e hiring_compliance_evidence_records%rowtype; v_remaining integer; v_dispatch_blockers integer; v_waiver_allowed boolean; v_evidence_id uuid; v_source text:=p_source_reference; v_requires_evidence boolean; v_lane text;
begin
  select * into h from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id for update;
  if not found then raise exception 'Hire prerequisite not found' using errcode='P0002'; end if;
  select * into c from hiring_cycles where hiring_cycle_id=h.hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  v_lane:=scv_hire_prerequisite_mutation_lane_v1(h.item_code);
  if v_lane='SOURCE_DERIVED' then
    raise exception 'SOURCE_DERIVED_PREREQUISITE_READ_ONLY: % is owned by its canonical source transaction', h.item_code using errcode='23514';
  elsif v_lane='RESTRICTED_REGULATED' then
    if not scv_user_has_regulated_authority_v1(p_actor_id,h.carrier_id,'UPDATE_RESTRICTED_PREREQUISITE') then raise exception 'REGULATED_AUTHORITY_REQUIRED: hard federal prerequisite requires exact regulated authority' using errcode='42501'; end if;
    if upper(coalesce(p_status,'')) in ('WAIVED_BY_AUTHORIZED_POLICY','NOT_REQUIRED') then raise exception 'FEDERAL_DISPATCH_GATE_NOT_WAIVABLE: hard federal Dispatch gate cannot be waived or made not-required' using errcode='23514'; end if;
  else
    if not scv_user_has_workflow_authority_v1(p_actor_id,h.carrier_id,'UPDATE_GENERAL_HIRE_PREREQUISITE') then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: general Hire prerequisite mutation requires exact SAFE-STEP 06A authority' using errcode='42501'; end if;
    if not scv_user_has_prerequisite_item_authority_v1(p_actor_id,h.carrier_id,h.item_code) then raise exception 'WORKFLOW_AUTHORITY_REQUIRED: prerequisite item requires exact item-specific authority' using errcode='42501'; end if;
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
  values(h.tenant_id,h.carrier_id,'HIRING_CYCLE',h.hiring_cycle_id::text,'HIRE_PREREQUISITE_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',h.item_code,'evidence_id',case when v_requires_evidence then v_evidence_id else null end,'waiver_reason',p_waiver_reason,'mutation_lane',v_lane,'restricted',v_lane='RESTRICTED_REGULATED','workflow_authority_checked',v_lane='GENERAL','regulated_authority_checked',v_lane='RESTRICTED_REGULATED','item_authority_checked',v_lane='GENERAL'));
  return query select * from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id;
end; $$;
