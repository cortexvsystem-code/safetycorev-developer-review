-- SafetyCoreV SAFE-STEP 06 / 06A-WAVE-C
-- Finish Recruiting -> Hired Driver while preserving Hire != Dispatch Ready.
-- Additive migration after 011_addendum_correction01_hard_gates_evidence_authority.sql.

-- ---------------------------------------------------------------------------
-- A. PERMANENT HIRE-vs-DISPATCH LAW FOR FEDERAL HARD GATES
-- ---------------------------------------------------------------------------
update carrier_hiring_prerequisite_configs
set active=true, required_for_hire=false, required_for_dispatch=true, waiver_allowed=false,
    provider_state='NOT_CONNECTED', default_status='SOURCE_PENDING', updated_at=now(), version=version+1
where item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE')
  and (active is distinct from true or required_for_hire is distinct from false or required_for_dispatch is distinct from true or waiver_allowed is distinct from false);

update hire_prerequisites
set required_for_hire=false, required_for_dispatch=true,
    status=case when status in ('NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY') then 'SOURCE_PENDING' else status end,
    waiver_reason=null, updated_at=now()
where item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE')
  and (required_for_hire is distinct from false or required_for_dispatch is distinct from true or status in ('NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY'));

alter table carrier_hiring_prerequisite_configs drop constraint if exists carrier_hiring_prerequisite_configs_hard_federal_gate_ck;
alter table carrier_hiring_prerequisite_configs add constraint carrier_hiring_prerequisite_configs_hard_federal_gate_ck
check (
  item_code not in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE')
  or (active=true and required_for_hire=false and required_for_dispatch=true and waiver_allowed=false)
);

alter table hire_prerequisites drop constraint if exists hire_prerequisites_hard_federal_gate_ck;
alter table hire_prerequisites add constraint hire_prerequisites_hard_federal_gate_ck
check (
  item_code not in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE')
  or (required_for_hire=false and required_for_dispatch=true and status not in ('NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY'))
);

create or replace function scv_protect_hard_hiring_gate_config_v1()
returns trigger language plpgsql as $$
begin
  if tg_op='DELETE' and scv_is_hard_federal_dispatch_gate_v1(old.item_code) then
    raise exception 'FEDERAL_DISPATCH_GATE_CONFIG_REQUIRED: hard federal Dispatch gate configuration cannot be deleted' using errcode='23514';
  end if;
  if tg_op='UPDATE' and scv_is_hard_federal_dispatch_gate_v1(old.item_code) then
    if upper(coalesce(new.item_code,''))<>upper(coalesce(old.item_code,''))
       or new.active=false or new.required_for_hire=true or new.required_for_dispatch=false or new.waiver_allowed=true then
      raise exception 'FEDERAL_DISPATCH_GATE_CONFIG_REQUIRED: hard federal Dispatch gate must remain active, required_for_hire=false, required_for_dispatch=true and non-waivable' using errcode='23514';
    end if;
  end if;
  return case when tg_op='DELETE' then old else new end;
end; $$;

-- Per-cycle rows are also protected independently from carrier configuration.
create or replace function scv_protect_hard_hire_prerequisite_v1()
returns trigger language plpgsql as $$
begin
  if scv_is_hard_federal_dispatch_gate_v1(new.item_code) then
    if new.required_for_hire<>false or new.required_for_dispatch<>true or new.status in ('NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY') then
      raise exception 'FEDERAL_DISPATCH_GATE_CYCLE_REQUIRED: federal hard gate cannot become a Hire gate, optional Dispatch gate, NOT_REQUIRED, or WAIVED' using errcode='23514';
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists trg_scv_protect_hard_hire_prerequisite_v1 on hire_prerequisites;
create trigger trg_scv_protect_hard_hire_prerequisite_v1
before insert or update on hire_prerequisites
for each row execute function scv_protect_hard_hire_prerequisite_v1();

-- ---------------------------------------------------------------------------
-- B. EXACT NON-REGULATED HIRING AUTHORITY FOR CONSEQUENIAL HIRE/OFFER ACTIONS
-- ---------------------------------------------------------------------------
create or replace function scv_hiring_role_action_allowed_v1(p_role_code text,p_action text)
returns boolean language sql immutable as $$
select case upper(coalesce(trim(p_action),''))
 when 'COMMIT_HIRE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER'
 )
 when 'CREATE_CONDITIONAL_OFFER' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'RECRUIT','RECRUITER','RECRUITING_MANAGER','HR','HR_MANAGER'
 )
 else false end;
$$;

create or replace function scv_user_has_hiring_authority_v1(p_user_id text,p_carrier_id text,p_action text)
returns boolean language sql stable as $$
select exists(
  select 1 from carrier_memberships m
  where m.user_id=p_user_id and m.active=true
    and (m.carrier_id=p_carrier_id or m.carrier_id is null)
    and scv_hiring_role_action_allowed_v1(m.role_code,p_action)
);
$$;

-- ---------------------------------------------------------------------------
-- C. SCREENING: IDEMPOTENT LEDGER + TRUTHFUL DISPATCH-GATE SEPARATION
-- ---------------------------------------------------------------------------
create or replace function initialize_screening_work_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns integer language plpgsql as $$
declare c hiring_cycles%rowtype; v_count integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.stage not in ('RECRUITER_REVIEW','SCREENING') then raise exception 'Screening can only start after recruiter review' using errcode='23514'; end if;
  if exists(select 1 from application_review_issues i where i.hiring_cycle_id=c.hiring_cycle_id and i.status in ('MISSING','CONFLICT','NEEDS_DRIVER')) then
    raise exception 'Unresolved recruiter-review issues remain' using errcode='23514';
  end if;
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
  update hiring_cycles set stage='SCREENING',screening_status='IN_PROGRESS',row_version=row_version+1,
    next_required_action='Complete screening work and send packet to Safety',updated_at=now()
  where hiring_cycle_id=c.hiring_cycle_id and stage<>'SCREENING';
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SCREENING_WORK_INITIALIZED','IN_PROGRESS',jsonb_build_object('actor_id',p_actor_id,'items_created',v_count,'idempotent',true));
  insert into tasks(tenant_id,carrier_id,entity_type,entity_id,title,status,priority,owner_user_id,due_at)
  select c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'Screening: '||w.label,'OPEN','NORMAL',c.recruiter_user_id,now()+interval '1 day'
  from screening_work_items w
  where w.hiring_cycle_id=c.hiring_cycle_id
    and not exists(select 1 from tasks t where t.carrier_id=c.carrier_id and t.entity_type='HIRING_CYCLE' and t.entity_id=c.hiring_cycle_id::text and t.title='Screening: '||w.label and t.status='OPEN');
  return v_count;
end; $$;

-- ---------------------------------------------------------------------------
-- D. SAFETY DECISION: CONDITIONS ARE EXPLICIT; RETURN PRESERVES SAME CYCLE
-- ---------------------------------------------------------------------------
create or replace function record_safety_decision_v1(
 p_hiring_cycle_id uuid,p_decision text,p_reason text,p_conditions text,p_evidence_refs jsonb,p_actor_id text
) returns setof hiring_cycles language plpgsql as $$
declare c hiring_cycles%rowtype; v_stage text;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if not scv_user_has_regulated_authority_v1(p_actor_id,c.carrier_id,'RECORD_SAFETY_DECISION') then
    raise exception 'REGULATED_AUTHORITY_REQUIRED: Safety decision requires exact regulated authority' using errcode='42501';
  end if;
  if c.stage<>'SAFETY_REVIEW' then raise exception 'Safety decision requires SAFETY_REVIEW stage' using errcode='23514'; end if;
  if p_decision not in ('APPROVED','APPROVED_WITH_CONDITIONS','MORE_INFORMATION_REQUIRED','RETURN_TO_RECRUITING','SAFETY_HOLD','NOT_APPROVED') then raise exception 'Invalid Safety decision' using errcode='22023'; end if;
  if coalesce(trim(p_reason),'')='' then raise exception 'Safety decision reason is required' using errcode='22023'; end if;
  if p_decision='APPROVED_WITH_CONDITIONS' and coalesce(trim(p_conditions),'')='' then raise exception 'APPROVED_WITH_CONDITIONS requires explicit tracked conditions' using errcode='23514'; end if;
  insert into safety_decisions(tenant_id,carrier_id,hiring_cycle_id,driver_id,application_id,decision,reason,conditions,evidence_refs,decided_by)
  values(c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,p_decision,p_reason,p_conditions,coalesce(p_evidence_refs,'[]'::jsonb),p_actor_id);
  v_stage:=case when p_decision in ('APPROVED','APPROVED_WITH_CONDITIONS') then 'OFFER_PENDING' when p_decision='RETURN_TO_RECRUITING' then 'RECRUITER_REVIEW' when p_decision='NOT_APPROVED' then 'NOT_APPROVED' else 'SAFETY_REVIEW' end;
  update hiring_cycles set stage=v_stage,safety_status=p_decision,row_version=row_version+1,
    next_required_action=case when v_stage='OFFER_PENDING' then 'Prepare Conditional Offer' when v_stage='RECRUITER_REVIEW' then 'Safety returned Driver to Recruiting — resolve requested action' when v_stage='NOT_APPROVED' then 'Hiring cycle closed: NOT_APPROVED' else 'Safety requires more information / hold resolution' end,
    updated_at=now(),closed_at=case when v_stage='NOT_APPROVED' then now() else closed_at end
  where hiring_cycle_id=c.hiring_cycle_id;
  if p_decision in ('MORE_INFORMATION_REQUIRED','RETURN_TO_RECRUITING') and not exists(
    select 1 from tasks t where t.carrier_id=c.carrier_id and t.entity_type='HIRING_CYCLE' and t.entity_id=c.hiring_cycle_id::text and t.title='Safety requested Recruiting follow-up' and t.status='OPEN'
  ) then
    insert into tasks(tenant_id,carrier_id,entity_type,entity_id,title,status,priority,owner_user_id,due_at)
    values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'Safety requested Recruiting follow-up','OPEN','HIGH',c.recruiter_user_id,now());
  end if;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SAFETY_DECISION_RECORDED',p_decision,jsonb_build_object('actor_id',p_actor_id,'reason',p_reason,'conditions',p_conditions,'regulated_authority_checked',true,'same_cycle_preserved',true));
  return query select * from hiring_cycles where hiring_cycle_id=c.hiring_cycle_id;
end; $$;

-- ---------------------------------------------------------------------------
-- E. CONDITIONAL OFFER: EXACT STAFF AUTHORITY; IMMUTABLE VERSIONING
-- ---------------------------------------------------------------------------
create or replace function create_conditional_offer_version_v1(
 p_hiring_cycle_id uuid,p_terms jsonb,p_expiration_at timestamptz,p_actor_id text
) returns table(offer_id uuid,version_number integer,status text) language plpgsql as $$
declare c hiring_cycles%rowtype; v_offer uuid; v_version integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if not scv_user_has_hiring_authority_v1(p_actor_id,c.carrier_id,'CREATE_CONDITIONAL_OFFER') then raise exception 'HIRING_AUTHORITY_REQUIRED: offer creation requires exact Recruiter/HR authority' using errcode='42501'; end if;
  if c.stage<>'OFFER_PENDING' then raise exception 'Offer versions can only be created while the hiring cycle is OFFER_PENDING' using errcode='55000'; end if;
  if c.safety_status not in ('APPROVED','APPROVED_WITH_CONDITIONS') then raise exception 'Safety approval is required before an offer' using errcode='23514'; end if;
  if coalesce(trim(p_terms->>'position'),'')='' or coalesce(trim(p_terms->>'terminal'),'')='' or coalesce(trim(p_terms->>'targetStartDate'),'')='' or
     coalesce(trim(p_terms->>'workerClassification'),'')='' or coalesce(trim(p_terms->>'payPlanSummary'),'')='' or coalesce(trim(p_terms->>'signerName'),'')='' then
    raise exception 'Structured offer terms are incomplete' using errcode='23514';
  end if;
  select o.offer_id into v_offer from conditional_offers o where o.hiring_cycle_id=c.hiring_cycle_id order by o.updated_at desc limit 1 for update;
  if v_offer is null then
    insert into conditional_offers(tenant_id,carrier_id,driver_id,recruiting_lead_id,application_id,hiring_cycle_id,status,current_version,expiration_at)
    values(c.tenant_id,c.carrier_id,c.driver_id,c.recruiting_lead_id,c.application_id,c.hiring_cycle_id,'READY_TO_SEND',1,p_expiration_at) returning conditional_offers.offer_id into v_offer;
    v_version:=1;
  else
    if exists(select 1 from conditional_offers where offer_id=v_offer and status in ('ACCEPTED','DECLINED')) then raise exception 'Accepted/declined offer is immutable' using errcode='55000'; end if;
    select current_version+1 into v_version from conditional_offers where offer_id=v_offer;
    update conditional_offers set current_version=v_version,status='READY_TO_SEND',expiration_at=p_expiration_at,updated_at=now() where offer_id=v_offer;
  end if;
  insert into conditional_offer_versions(offer_id,version_number,terms,generated_at)
  values(v_offer,v_version,coalesce(p_terms,'{}'::jsonb)||jsonb_build_object('preparedByUserId',p_actor_id),now());
  update hiring_cycles set offer_status='READY_TO_SEND',row_version=row_version+1,next_required_action='Applicant must accept or decline immutable Offer version in authenticated Applicant session',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'CONDITIONAL_OFFER_VERSION_CREATED','READY_TO_SEND',jsonb_build_object('actor_id',p_actor_id,'offer_id',v_offer,'version',v_version,'provider_delivery_claimed',false));
  return query select v_offer,v_version,'READY_TO_SEND'::text;
end; $$;

-- Applicant response is never a staff action in Wave C.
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
  if p_response_method<>'APPLICANT_SESSION' then raise exception 'APPLICANT_SESSION_REQUIRED: staff cannot accept or decline the Applicant offer' using errcode='42501'; end if;
  if p_actor_id<>c.driver_id then raise exception 'APPLICANT_BINDING_MISMATCH: offer response actor must be the bound Driver' using errcode='42501'; end if;
  if coalesce(trim(p_candidate_name),'')='' then raise exception 'Candidate acceptance/decline name is required' using errcode='22023'; end if;
  if o.status not in ('READY_TO_SEND','PENDING_SIGNATURE') then raise exception 'Offer is not open for candidate response' using errcode='55000'; end if;
  if o.expiration_at is not null and o.expiration_at < coalesce(p_response_at,now()) then raise exception 'Conditional offer is expired' using errcode='22023'; end if;
  v_status:=p_response; v_stage:=case when p_response='ACCEPTED' then 'OFFER_ACCEPTED' else 'DECLINED' end;
  update conditional_offers set status=v_status,updated_at=now() where offer_id=o.offer_id;
  update conditional_offer_versions set signed_at=coalesce(p_response_at,now()),signature_metadata=jsonb_build_object('candidate_name',p_candidate_name,'response',p_response,'actor_id',p_actor_id,'response_method','APPLICANT_SESSION','immutable_version',o.current_version)
  where offer_id=o.offer_id and version_number=o.current_version and signed_at is null;
  update hiring_cycles set stage=v_stage,offer_status=v_status,row_version=row_version+1,next_required_action=case when p_response='ACCEPTED' then 'Initialize pre-employment/orientation prerequisite set' else 'Hiring cycle closed: DECLINED' end,updated_at=now(),closed_at=case when p_response='DECLINED' then now() else closed_at end where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'CONDITIONAL_OFFER_RESPONSE',p_response,jsonb_build_object('offer_id',o.offer_id,'version',o.current_version,'candidate_name',p_candidate_name,'actor_id',p_actor_id,'response_method','APPLICANT_SESSION'));
  return query select * from hiring_cycles where hiring_cycle_id=c.hiring_cycle_id;
end; $$;

-- ---------------------------------------------------------------------------
-- F. PRE-EMPLOYMENT: CARRIER POLICY + FEDERAL HARD-GATE CANONICALIZATION
-- ---------------------------------------------------------------------------
create or replace function initialize_hire_prerequisites_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns integer language plpgsql as $$
declare c hiring_cycles%rowtype; v_count integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if c.offer_status<>'ACCEPTED' then raise exception 'Accepted offer is required before pre-employment setup' using errcode='23514'; end if;
  insert into hire_prerequisites(tenant_id,carrier_id,hiring_cycle_id,driver_id,item_code,label,status,owner_role,provider_state,required_for_hire,required_for_dispatch)
  select c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,cfg.item_code,cfg.label,
         case when scv_is_hard_federal_dispatch_gate_v1(cfg.item_code) then 'SOURCE_PENDING' when cfg.active then cfg.default_status else 'NOT_REQUIRED' end,
         cfg.owner_role,cfg.provider_state,
         case when scv_is_hard_federal_dispatch_gate_v1(cfg.item_code) then false else cfg.required_for_hire end,
         case when scv_is_hard_federal_dispatch_gate_v1(cfg.item_code) then true else cfg.required_for_dispatch end
  from carrier_hiring_prerequisite_configs cfg
  where cfg.carrier_id=c.carrier_id and cfg.item_code<>'SAFETY_CONDITIONS'
  on conflict (hiring_cycle_id,item_code) do nothing;
  if c.safety_status='APPROVED_WITH_CONDITIONS' then
    insert into hire_prerequisites(tenant_id,carrier_id,hiring_cycle_id,driver_id,item_code,label,status,owner_role,provider_state,required_for_hire,required_for_dispatch)
    select c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,cfg.item_code,cfg.label,cfg.default_status,cfg.owner_role,cfg.provider_state,cfg.required_for_hire,cfg.required_for_dispatch
    from carrier_hiring_prerequisite_configs cfg where cfg.carrier_id=c.carrier_id and cfg.item_code='SAFETY_CONDITIONS'
    on conflict (hiring_cycle_id,item_code) do nothing;
  end if;
  update hire_prerequisites set status='COMPLETE',completed_by=p_actor_id,completed_at=coalesce(completed_at,now()),updated_at=now()
  where hiring_cycle_id=c.hiring_cycle_id and item_code in ('APPLICATION_FINAL','SAFETY_APPROVED');
  update hire_prerequisites p set status='COMPLETE',source_reference=coalesce(w.source_reference,p.source_reference),evidence_reference=coalesce(w.evidence_reference,p.evidence_reference),completed_by=coalesce(w.completed_by,p_actor_id),completed_at=coalesce(w.completed_at,now()),updated_at=now()
  from screening_work_items w
  where p.hiring_cycle_id=c.hiring_cycle_id and w.hiring_cycle_id=c.hiring_cycle_id and w.status='COMPLETE'
    and w.item_code=case p.item_code when 'CLEARINGHOUSE_ELIGIBLE' then 'CLEARINGHOUSE' when 'DRUG_TEST_NEGATIVE' then 'DRUG_TEST' when 'MEDICAL_CURRENT' then 'MEDICAL' when 'CDL_CURRENT' then 'CDLIS' when 'MVR_REVIEW' then 'MVR' when 'PRIOR_EMPLOYER' then 'PRIOR_EMPLOYER' when 'ROAD_TEST' then 'ROAD_TEST' else '__NO_MATCH__' end;
  -- Reassert federal separation even if a stale configuration existed before migration 012.
  update hire_prerequisites set required_for_hire=false,required_for_dispatch=true,waiver_reason=null,updated_at=now()
  where hiring_cycle_id=c.hiring_cycle_id and item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE');
  select count(*) into v_count from hire_prerequisites where hiring_cycle_id=c.hiring_cycle_id;
  update hiring_cycles set stage='PREEMPLOYMENT_PENDING',preemployment_status='IN_PROGRESS',orientation_status='IN_PROGRESS',row_version=row_version+1,next_required_action='Complete Hire requirements; Dispatch requirements remain separate',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'HIRE_PREREQUISITES_INITIALIZED','IN_PROGRESS',jsonb_build_object('actor_id',p_actor_id,'items_created',v_count,'hire_dispatch_separation',true));
  return v_count;
end; $$;

-- ---------------------------------------------------------------------------
-- G. COMMIT HIRE: EXACT AUTHORITY + IDEMPOTENT ONE-EPISODE TRANSACTION
-- ---------------------------------------------------------------------------
create unique index if not exists driver_employment_episodes_one_per_hiring_cycle_uidx
on driver_employment_episodes(hiring_cycle_id) where hiring_cycle_id is not null;

create or replace function commit_hire_v1(
 p_hiring_cycle_id uuid,p_idempotency_key text,p_actor_id text,p_hire_date date,p_employment_start_date date
) returns table(hiring_cycle_id uuid,driver_id text,employment_episode_id uuid,employment_status text,dispatch_eligibility text)
language plpgsql as $$
declare c hiring_cycles%rowtype; v_episode uuid; v_episode_no integer; v_missing integer; v_offer conditional_offers%rowtype; v_terms jsonb; v_dispatch_blockers integer;
begin
  if coalesce(trim(p_idempotency_key),'')='' then raise exception 'Commit Hire idempotency key is required' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('scv-commit-hire:'||p_hiring_cycle_id::text,0));
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if not scv_user_has_hiring_authority_v1(p_actor_id,c.carrier_id,'COMMIT_HIRE') then raise exception 'HIRING_AUTHORITY_REQUIRED: Commit Hire requires exact Recruiter/HR authority' using errcode='42501'; end if;
  if c.employment_episode_id is not null and c.stage='HIRED' then return query select c.hiring_cycle_id,c.driver_id,c.employment_episode_id,c.employment_status,c.dispatch_eligibility; return; end if;
  if c.stage<>'READY_TO_HIRE' then raise exception 'Commit Hire requires READY_TO_HIRE stage' using errcode='23514'; end if;
  if c.safety_status not in ('APPROVED','APPROVED_WITH_CONDITIONS') then raise exception 'Safety decision does not permit hire' using errcode='23514'; end if;
  if c.offer_status<>'ACCEPTED' then raise exception 'Accepted conditional offer is required' using errcode='23514'; end if;
  select count(*) into v_missing from hire_prerequisites where hiring_cycle_id=c.hiring_cycle_id and required_for_hire=true and status not in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY');
  if v_missing>0 then raise exception 'Required Hire prerequisites remain incomplete' using errcode='23514'; end if;
  if exists(select 1 from hire_prerequisites where hiring_cycle_id=c.hiring_cycle_id and item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE') and required_for_hire=true) then raise exception 'Federal Dispatch gate cannot be a Hire prerequisite' using errcode='23514'; end if;
  select * into v_offer from conditional_offers where hiring_cycle_id=c.hiring_cycle_id and status='ACCEPTED' order by updated_at desc limit 1;
  if not found then raise exception 'Accepted offer record not found' using errcode='23514'; end if;
  select terms into v_terms from conditional_offer_versions where offer_id=v_offer.offer_id and version_number=v_offer.current_version and signed_at is not null;
  if v_terms is null then raise exception 'Accepted immutable offer version terms not found' using errcode='23514'; end if;
  if coalesce(trim(v_terms->>'workerClassification'),'')='' or coalesce(trim(v_terms->>'payPlanSummary'),'')='' then raise exception 'Accepted offer classification/pay plan is incomplete' using errcode='23514'; end if;
  select coalesce(max(e.episode_number),0)+1 into v_episode_no from driver_employment_episodes e where e.carrier_id=c.carrier_id and e.driver_id=c.driver_id;
  insert into driver_employment_episodes(tenant_id,carrier_id,driver_id,episode_number,start_date,position_title,status,application_id,hiring_cycle_id,offer_id,hire_date,terminal,worker_classification,pay_plan_summary)
  values(c.tenant_id,c.carrier_id,c.driver_id,v_episode_no,coalesce(p_employment_start_date,p_hire_date),coalesce(nullif(trim(v_terms->>'position'),''),c.position_title),'HIRED',c.application_id,c.hiring_cycle_id,v_offer.offer_id,p_hire_date,nullif(trim(v_terms->>'terminal'),''),nullif(trim(v_terms->>'workerClassification'),''),nullif(trim(v_terms->>'payPlanSummary'),''))
  on conflict (hiring_cycle_id) where hiring_cycle_id is not null do nothing
  returning driver_employment_episodes.employment_episode_id into v_episode;
  if v_episode is null then select e.employment_episode_id into v_episode from driver_employment_episodes e where e.hiring_cycle_id=c.hiring_cycle_id; end if;
  update drivers set lifecycle_status='HIRED',updated_at=now() where driver_id=c.driver_id and tenant_id=c.tenant_id;
  select count(*) into v_dispatch_blockers from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and (p.required_for_dispatch=true or scv_is_hard_federal_dispatch_gate_v1(p.item_code)) and not scv_dispatch_prerequisite_satisfied_v1(p.hire_prerequisite_id);
  update hiring_cycles set stage='HIRED',employment_status='HIRED',dispatch_eligibility=case when v_dispatch_blockers>0 then 'BLOCKED' else 'REVIEW' end,
    employment_episode_id=v_episode,hire_date=p_hire_date,employment_start_date=p_employment_start_date,
    position_title=coalesce(nullif(trim(v_terms->>'position'),''),position_title),terminal=coalesce(nullif(trim(v_terms->>'terminal'),''),terminal),
    worker_classification=nullif(trim(v_terms->>'workerClassification'),''),pay_plan_summary=nullif(trim(v_terms->>'payPlanSummary'),''),hired_at=coalesce(hired_at,now()),closed_at=coalesce(closed_at,now()),row_version=row_version+1,
    next_required_action=case when v_dispatch_blockers>0 then 'Hired — resolve separate Dispatch eligibility prerequisites' else 'Hired — final authorized Dispatch release required' end,updated_at=now()
  where hiring_cycle_id=c.hiring_cycle_id;
  update recruiting_leads set stage='HIRED',progress=100,next_action='Post-hire onboarding / separate dispatch eligibility',updated_at=now() where application_id=c.application_id;
  insert into tasks(tenant_id,carrier_id,entity_type,entity_id,title,status,priority,owner_user_id)
  select c.tenant_id,c.carrier_id,'DRIVER',c.driver_id,'Post-hire onboarding and dispatch eligibility review','OPEN','HIGH',null
  where not exists(select 1 from tasks t where t.carrier_id=c.carrier_id and t.entity_type='DRIVER' and t.entity_id=c.driver_id and t.title='Post-hire onboarding and dispatch eligibility review' and t.status='OPEN');
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'DRIVER_HIRED','HIRED',jsonb_build_object('actor_id',p_actor_id,'idempotency_key',p_idempotency_key,'driver_id',c.driver_id,'application_id',c.application_id,'employment_episode_id',v_episode,'offer_id',v_offer.offer_id,'offer_version',v_offer.current_version,'hire_date',p_hire_date,'employment_start_date',p_employment_start_date,'dispatch_ready_automatic',false,'dispatch_blockers',v_dispatch_blockers));
  return query select c.hiring_cycle_id,c.driver_id,v_episode,'HIRED'::text,case when v_dispatch_blockers>0 then 'BLOCKED'::text else 'REVIEW'::text end;
end; $$;
