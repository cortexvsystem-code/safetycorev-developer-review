-- SafetyCoreV SAFE-STEP 06 Permanent Architecture Addendum — Correction-01
-- Deterministic hard federal Dispatch gates + canonical DOCUMENT evidence + exact regulated authority.
-- Additive hardening only. Preserves Hire != Dispatch Ready and all accepted Recruiting/Application/Hiring work.

-- ---------------------------------------------------------------------------
-- A. CENTRAL HARD-GATE CLASSIFICATION
-- ---------------------------------------------------------------------------
create or replace function scv_is_hard_federal_dispatch_gate_v1(p_item_code text)
returns boolean language sql immutable as $$
select upper(coalesce(trim(p_item_code),'')) in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE');
$$;

-- ---------------------------------------------------------------------------
-- B. FAIL-CLOSED EVIDENCE / DOCUMENT SEMANTICS
-- ---------------------------------------------------------------------------
create or replace function scv_hiring_evidence_type_matches(p_requirement_code text,p_evidence_type text)
returns boolean language sql immutable as $$
select case upper(coalesce(p_requirement_code,''))
 when 'MVR' then upper(coalesce(p_evidence_type,''))='MVR'
 when 'MVR_REVIEW' then upper(coalesce(p_evidence_type,''))='MVR'
 when 'PSP' then upper(coalesce(p_evidence_type,''))='PSP'
 when 'CDLIS' then upper(coalesce(p_evidence_type,'')) in ('CDLIS','CDL')
 when 'CDL_CURRENT' then upper(coalesce(p_evidence_type,'')) in ('CDLIS','CDL')
 when 'CLEARINGHOUSE' then upper(coalesce(p_evidence_type,''))='CLEARINGHOUSE_QUERY'
 when 'CLEARINGHOUSE_ELIGIBLE' then upper(coalesce(p_evidence_type,''))='CLEARINGHOUSE_QUERY'
 when 'MEDICAL' then upper(coalesce(p_evidence_type,'')) in ('MEDICAL_CERTIFICATE','MED_CARD')
 when 'MEDICAL_CURRENT' then upper(coalesce(p_evidence_type,'')) in ('MEDICAL_CERTIFICATE','MED_CARD')
 when 'DRUG_TEST' then upper(coalesce(p_evidence_type,'')) in ('PREEMPLOYMENT_DRUG_TEST','PREEMPLOYMENT_DRUG_TEST_EXCEPTION')
 when 'DRUG_TEST_NEGATIVE' then upper(coalesce(p_evidence_type,'')) in ('PREEMPLOYMENT_DRUG_TEST','PREEMPLOYMENT_DRUG_TEST_EXCEPTION')
 when 'PRIOR_EMPLOYER' then upper(coalesce(p_evidence_type,'')) in ('PRIOR_EMPLOYER_INVESTIGATION','VOE')
 when 'ROAD_TEST' then upper(coalesce(p_evidence_type,''))='ROAD_TEST'
 else false end;
$$;

create or replace function scv_hiring_document_type_matches_v1(p_evidence_type text,p_document_type text)
returns boolean language sql immutable as $$
select case upper(coalesce(p_evidence_type,''))
 when 'MVR' then upper(coalesce(p_document_type,''))='MVR'
 when 'PSP' then upper(coalesce(p_document_type,''))='PSP'
 when 'CDL' then upper(coalesce(p_document_type,'')) in ('CDL','CDLIS')
 when 'CDLIS' then upper(coalesce(p_document_type,'')) in ('CDL','CDLIS')
 when 'MEDICAL_CERTIFICATE' then upper(coalesce(p_document_type,'')) in ('MEDICAL_CERTIFICATE','MED_CARD')
 when 'MED_CARD' then upper(coalesce(p_document_type,'')) in ('MEDICAL_CERTIFICATE','MED_CARD')
 when 'CLEARINGHOUSE_QUERY' then upper(coalesce(p_document_type,''))='CLEARINGHOUSE_QUERY'
 when 'PREEMPLOYMENT_DRUG_TEST' then upper(coalesce(p_document_type,''))='PREEMPLOYMENT_DRUG_TEST'
 when 'PREEMPLOYMENT_DRUG_TEST_EXCEPTION' then upper(coalesce(p_document_type,''))='PREEMPLOYMENT_DRUG_TEST_EXCEPTION'
 when 'PRIOR_EMPLOYER_INVESTIGATION' then upper(coalesce(p_document_type,'')) in ('PRIOR_EMPLOYER_INVESTIGATION','VOE')
 when 'VOE' then upper(coalesce(p_document_type,'')) in ('PRIOR_EMPLOYER_INVESTIGATION','VOE')
 when 'ROAD_TEST' then upper(coalesce(p_document_type,''))='ROAD_TEST'
 else false end;
$$;

-- A DOCUMENT is authoritative only when the latest canonical version is itself verified,
-- the semantic document type matches the claimed evidence type, and the same Driver plus
-- active Application/Hiring Cycle binding exists.
create or replace function scv_hiring_document_evidence_valid_v1(
 p_document_id uuid,p_tenant_id text,p_carrier_id text,p_driver_id text,p_application_id uuid,p_hiring_cycle_id uuid,p_evidence_type text
) returns boolean language sql stable as $$
select exists(
  select 1
  from documents d
  join lateral (
    select v.document_version_id,v.version_number,v.verified_by,v.verified_at
    from document_versions v
    where v.document_id=d.document_id
    order by v.version_number desc,v.created_at desc
    limit 1
  ) dv on true
  where d.document_id=p_document_id
    and d.tenant_id=p_tenant_id
    and d.carrier_id=p_carrier_id
    and d.status not in ('DELETED','VOID','REJECTED')
    and scv_hiring_document_type_matches_v1(p_evidence_type,d.document_type)
    and coalesce(trim(dv.verified_by),'')<>''
    and dv.verified_at is not null
    and exists(select 1 from document_entity_links l where l.document_id=d.document_id and l.entity_type='DRIVER' and l.entity_id=p_driver_id)
    and exists(
      select 1 from document_entity_links l
      where l.document_id=d.document_id
        and ((l.entity_type='APPLICATION' and l.entity_id=p_application_id::text)
          or (l.entity_type='HIRING_CYCLE' and l.entity_id=p_hiring_cycle_id::text))
    )
);
$$;

-- A VERIFIED evidence row is still not authoritative if its underlying source no longer
-- proves the asserted fact. DOCUMENT evidence also requires captured relied-on version provenance.
create or replace function scv_hiring_compliance_evidence_valid_v1(
 p_evidence_id uuid,p_hiring_cycle_id uuid,p_requirement_code text
) returns boolean language sql stable as $$
select exists(
 select 1
 from hiring_compliance_evidence_records e
 join hiring_cycles c on c.hiring_cycle_id=p_hiring_cycle_id
 where e.evidence_id=p_evidence_id
   and e.hiring_cycle_id=c.hiring_cycle_id
   and e.tenant_id=c.tenant_id
   and e.carrier_id=c.carrier_id
   and e.driver_id=c.driver_id
   and e.application_id=c.application_id
   and e.status='VERIFIED'
   and coalesce(trim(e.verified_by),'')<>''
   and e.verified_at is not null
   and scv_hiring_evidence_type_matches(p_requirement_code,e.evidence_type)
   and scv_hiring_evidence_semantics_ok(p_requirement_code,e.evidence_type,e.metadata)
   and case upper(e.source_kind)
     when 'DOCUMENT' then
       e.document_id is not null
       and scv_hiring_document_evidence_valid_v1(e.document_id,e.tenant_id,e.carrier_id,e.driver_id,e.application_id,e.hiring_cycle_id,e.evidence_type)
       and coalesce(e.metadata->>'documentVersionId','')<>''
       and coalesce(e.metadata->>'documentVersionNumber','')<>''
       and exists(
         select 1
         from document_versions dv
         where dv.document_id=e.document_id
           and dv.document_version_id::text=e.metadata->>'documentVersionId'
           and dv.version_number::text=e.metadata->>'documentVersionNumber'
           and coalesce(trim(dv.verified_by),'')<>''
           and dv.verified_at is not null
           and dv.version_number=(select max(dv2.version_number) from document_versions dv2 where dv2.document_id=e.document_id)
       )
     when 'PROVIDER' then upper(coalesce(e.metadata->>'connectorState',e.metadata->>'connector_state',''))='CONNECTED'
     when 'MANUAL_AUTHORITY' then coalesce(trim(e.source_reference),'')<>'' and e.observed_at is not null
     else false
   end
);
$$;

create or replace function scv_hiring_evidence_reference_valid_v1(
 p_evidence_reference text,p_hiring_cycle_id uuid,p_requirement_code text
) returns boolean language plpgsql stable as $$
declare v_evidence_id uuid;
begin
  if coalesce(trim(p_evidence_reference),'')='' then return false; end if;
  begin
    v_evidence_id:=trim(p_evidence_reference)::uuid;
  exception when invalid_text_representation then
    return false;
  end;
  return scv_hiring_compliance_evidence_valid_v1(v_evidence_id,p_hiring_cycle_id,p_requirement_code);
end; $$;

-- ---------------------------------------------------------------------------
-- C. EXACT REGULATED AUTHORITY — NO SUBSTRING ROLE MATCHING
-- ---------------------------------------------------------------------------
create or replace function scv_regulated_role_action_allowed_v1(p_role_code text,p_action text)
returns boolean language sql immutable as $$
select case upper(coalesce(trim(p_action),''))
 when 'RECORD_RESTRICTED_EVIDENCE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR','DER','DER_RESTRICTED'
 )
 when 'UPDATE_RESTRICTED_PREREQUISITE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR','DER','DER_RESTRICTED'
 )
 when 'AUTHORIZE_DISPATCH_RELEASE' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER','DQ','DQ_PROCESSOR','DER','DER_RESTRICTED'
 )
 when 'RECORD_SAFETY_DECISION' then upper(coalesce(trim(p_role_code),'')) in (
   'PLATFORM_OWNER','MASTER_ADMIN','TENANT_OWNER','TENANT_ADMIN','CARRIER_ADMIN','ADMIN','OWNER',
   'SAFETY','SAFETY_DIRECTOR','SAFETY_MANAGER'
 )
 else false end;
$$;

create or replace function scv_user_has_regulated_authority_v1(p_user_id text,p_carrier_id text,p_action text)
returns boolean language sql stable as $$
select exists(
  select 1 from carrier_memberships m
  where m.user_id=p_user_id
    and m.active=true
    and (m.carrier_id=p_carrier_id or m.carrier_id is null)
    and scv_regulated_role_action_allowed_v1(m.role_code,p_action)
);
$$;

-- ---------------------------------------------------------------------------
-- D. HARD-GATE CONFIGURATION CANNOT BE DISABLED, WAIVED, OR DELETED
-- ---------------------------------------------------------------------------
insert into carrier_hiring_prerequisite_configs(
 tenant_id,carrier_id,item_code,label,active,required_for_hire,required_for_dispatch,owner_role,provider_state,default_status,waiver_allowed
)
select c.tenant_id,c.carrier_id,v.item_code,v.label,true,false,true,'D&A / Safety','NOT_CONNECTED','SOURCE_PENDING',false
from carriers c
cross join (values
 ('CLEARINGHOUSE_ELIGIBLE','Clearinghouse pre-employment result permits safety-sensitive use'),
 ('DRUG_TEST_NEGATIVE','Pre-employment drug-test requirement satisfied')
) v(item_code,label)
on conflict (carrier_id,item_code) do update set
 active=true,required_for_hire=false,required_for_dispatch=true,waiver_allowed=false,
 provider_state=excluded.provider_state,default_status='SOURCE_PENDING',updated_at=now(),version=carrier_hiring_prerequisite_configs.version+1;

alter table carrier_hiring_prerequisite_configs drop constraint if exists carrier_hiring_prerequisite_configs_hard_federal_gate_ck;
alter table carrier_hiring_prerequisite_configs add constraint carrier_hiring_prerequisite_configs_hard_federal_gate_ck
check (
 item_code not in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE')
 or (active=true and required_for_dispatch=true and waiver_allowed=false)
);

create or replace function scv_protect_hard_hiring_gate_config_v1()
returns trigger language plpgsql as $$
begin
  if tg_op='DELETE' and scv_is_hard_federal_dispatch_gate_v1(old.item_code) then
    raise exception 'FEDERAL_DISPATCH_GATE_CONFIG_REQUIRED: hard federal Dispatch gate configuration cannot be deleted' using errcode='23514';
  end if;
  if tg_op='UPDATE' and scv_is_hard_federal_dispatch_gate_v1(old.item_code) then
    if upper(coalesce(new.item_code,''))<>upper(coalesce(old.item_code,''))
       or new.active=false or new.required_for_dispatch=false or new.waiver_allowed=true then
      raise exception 'FEDERAL_DISPATCH_GATE_CONFIG_REQUIRED: hard federal Dispatch gate cannot be disabled or made waivable' using errcode='23514';
    end if;
  end if;
  return case when tg_op='DELETE' then old else new end;
end; $$;

drop trigger if exists trg_scv_protect_hard_hiring_gate_config_v1 on carrier_hiring_prerequisite_configs;
create trigger trg_scv_protect_hard_hiring_gate_config_v1
before update or delete on carrier_hiring_prerequisite_configs
for each row execute function scv_protect_hard_hiring_gate_config_v1();

-- Seed hard config rows for carriers created after this migration.
create or replace function scv_seed_hard_hiring_gate_configs_v1()
returns trigger language plpgsql as $$
begin
  insert into carrier_hiring_prerequisite_configs(
    tenant_id,carrier_id,item_code,label,active,required_for_hire,required_for_dispatch,owner_role,provider_state,default_status,waiver_allowed
  ) values
    (new.tenant_id,new.carrier_id,'CLEARINGHOUSE_ELIGIBLE','Clearinghouse pre-employment result permits safety-sensitive use',true,false,true,'D&A / Safety','NOT_CONNECTED','SOURCE_PENDING',false),
    (new.tenant_id,new.carrier_id,'DRUG_TEST_NEGATIVE','Pre-employment drug-test requirement satisfied',true,false,true,'D&A / Safety','NOT_CONNECTED','SOURCE_PENDING',false)
  on conflict (carrier_id,item_code) do nothing;
  return new;
end; $$;

drop trigger if exists trg_scv_seed_hard_hiring_gate_configs_v1 on carriers;
create trigger trg_scv_seed_hard_hiring_gate_configs_v1
after insert on carriers for each row execute function scv_seed_hard_hiring_gate_configs_v1();

-- Guarantee that every existing Hiring Cycle contains both hard gates, independent of a generic tenant toggle.
insert into hire_prerequisites(
 tenant_id,carrier_id,hiring_cycle_id,driver_id,item_code,label,status,owner_role,provider_state,required_for_hire,required_for_dispatch
)
select c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,v.item_code,v.label,'SOURCE_PENDING','D&A / Safety','NOT_CONNECTED',false,true
from hiring_cycles c
cross join (values
 ('CLEARINGHOUSE_ELIGIBLE','Clearinghouse pre-employment result permits safety-sensitive use'),
 ('DRUG_TEST_NEGATIVE','Pre-employment drug-test requirement satisfied')
) v(item_code,label)
where c.stage in ('OFFER_ACCEPTED','PREEMPLOYMENT_PENDING','ORIENTATION','READY_TO_HIRE','HIRED')
   or exists(select 1 from hire_prerequisites p0 where p0.hiring_cycle_id=c.hiring_cycle_id)
on conflict (hiring_cycle_id,item_code) do update set
 required_for_hire=false,required_for_dispatch=true,updated_at=now();

-- Repair existing bypass/invalid COMPLETE hard-gate rows. A true canonical evidence record may be preserved as COMPLETE;
-- otherwise the row is reset to the truthful unresolved state.
do $$
declare r hire_prerequisites%rowtype; e hiring_compliance_evidence_records%rowtype; v_valid boolean;
begin
  for r in select * from hire_prerequisites where item_code in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE') for update loop
    v_valid:=scv_hiring_evidence_reference_valid_v1(r.evidence_reference,r.hiring_cycle_id,r.item_code);
    if v_valid then
      select * into e from hiring_compliance_evidence_records where evidence_id=r.evidence_reference::uuid;
      update hire_prerequisites set
        status='COMPLETE',required_for_hire=false,required_for_dispatch=true,
        source_reference=e.source_reference,evidence_reference=e.evidence_id::text,waiver_reason=null,
        completed_by=e.verified_by,completed_at=e.verified_at,updated_at=now()
      where hire_prerequisite_id=r.hire_prerequisite_id;
    elsif r.status in ('WAIVED_BY_AUTHORIZED_POLICY','NOT_REQUIRED','COMPLETE') then
      update hire_prerequisites set
        status='SOURCE_PENDING',required_for_hire=false,required_for_dispatch=true,
        source_reference=null,evidence_reference=null,waiver_reason=null,completed_by=null,completed_at=null,updated_at=now()
      where hire_prerequisite_id=r.hire_prerequisite_id;
    else
      update hire_prerequisites set required_for_hire=false,required_for_dispatch=true,waiver_reason=null,updated_at=now()
      where hire_prerequisite_id=r.hire_prerequisite_id;
    end if;
  end loop;
end $$;

alter table hire_prerequisites drop constraint if exists hire_prerequisites_hard_federal_gate_ck;
alter table hire_prerequisites add constraint hire_prerequisites_hard_federal_gate_ck
check (
 item_code not in ('CLEARINGHOUSE_ELIGIBLE','DRUG_TEST_NEGATIVE')
 or (required_for_dispatch=true and status not in ('NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY'))
);

-- An already-authorized release becomes stale if either hard gate cannot currently prove COMPLETE.
update hiring_dispatch_releases r set
 status='REVOKED',revoked_by='SYSTEM-CORRECTION01',revoked_at=now(),
 revoke_reason='Correction-01 hard federal Dispatch gate revalidation failed'
where r.status='AUTHORIZED'
  and exists(
    select 1 from hire_prerequisites p
    where p.hiring_cycle_id=r.hiring_cycle_id
      and scv_is_hard_federal_dispatch_gate_v1(p.item_code)
      and (p.status<>'COMPLETE' or not scv_hiring_evidence_reference_valid_v1(p.evidence_reference,p.hiring_cycle_id,p.item_code))
  );

update hiring_cycles c set dispatch_eligibility='BLOCKED',row_version=row_version+1,
 next_required_action='Resolve required federal Dispatch prerequisites',updated_at=now()
where exists(
 select 1 from hire_prerequisites p
 where p.hiring_cycle_id=c.hiring_cycle_id
   and scv_is_hard_federal_dispatch_gate_v1(p.item_code)
   and (p.status<>'COMPLETE' or not scv_hiring_evidence_reference_valid_v1(p.evidence_reference,p.hiring_cycle_id,p.item_code))
);

-- One helper defines Dispatch satisfaction for all SQL release/command decisions.
create or replace function scv_dispatch_prerequisite_satisfied_v1(p_hire_prerequisite_id uuid)
returns boolean language sql stable as $$
select case
  when scv_is_hard_federal_dispatch_gate_v1(p.item_code) then
    p.status='COMPLETE' and scv_hiring_evidence_reference_valid_v1(p.evidence_reference,p.hiring_cycle_id,p.item_code)
  when p.required_for_dispatch then p.status in ('COMPLETE','NOT_REQUIRED','WAIVED_BY_AUTHORIZED_POLICY')
  else true
end
from hire_prerequisites p where p.hire_prerequisite_id=p_hire_prerequisite_id;
$$;

-- ---------------------------------------------------------------------------
-- E. VERIFIED DOCUMENT CREATION — CANONICAL TYPE + VERIFIED LATEST VERSION + PROVENANCE
-- ---------------------------------------------------------------------------
create or replace function record_hiring_compliance_evidence_v1(
 p_hiring_cycle_id uuid,p_requirement_code text,p_evidence_type text,p_source_kind text,p_source_reference text,
 p_observed_at timestamptz,p_document_id uuid default null,p_provider_name text default null,p_metadata jsonb default '{}'::jsonb,p_actor_id text default null
) returns setof hiring_compliance_evidence_records language plpgsql as $$
declare
 c hiring_cycles%rowtype; d documents%rowtype; dv document_versions%rowtype; v_id uuid;
 v_source_kind text:=upper(trim(coalesce(p_source_kind,''))); v_metadata jsonb:=coalesce(p_metadata,'{}'::jsonb);
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if coalesce(trim(p_actor_id),'')='' then raise exception 'Authenticated evidence reviewer identity is required' using errcode='23514'; end if;
  if upper(coalesce(p_requirement_code,'')) in ('CLEARINGHOUSE','CLEARINGHOUSE_ELIGIBLE','DRUG_TEST','DRUG_TEST_NEGATIVE')
     and not scv_user_has_regulated_authority_v1(p_actor_id,c.carrier_id,'RECORD_RESTRICTED_EVIDENCE') then
    raise exception 'REGULATED_AUTHORITY_REQUIRED: restricted compliance evidence requires exact regulated authority' using errcode='42501';
  end if;
  if not scv_hiring_evidence_type_matches(p_requirement_code,p_evidence_type) then raise exception 'Evidence type does not match compliance requirement' using errcode='23514'; end if;
  if not scv_hiring_evidence_semantics_ok(p_requirement_code,p_evidence_type,v_metadata) then raise exception 'Evidence does not satisfy deterministic compliance semantics' using errcode='23514'; end if;
  if v_source_kind not in ('DOCUMENT','MANUAL_AUTHORITY','PROVIDER') then raise exception 'Invalid evidence source kind' using errcode='22023'; end if;
  if coalesce(trim(p_source_reference),'')='' then raise exception 'Evidence source reference is required' using errcode='23514'; end if;
  if p_observed_at is null then raise exception 'Evidence observed/received date is required' using errcode='23514'; end if;
  if v_source_kind='PROVIDER' and upper(coalesce(v_metadata->>'connectorState',v_metadata->>'connector_state',''))<>'CONNECTED' then
    raise exception 'Provider evidence cannot be authoritative while connector state is not CONNECTED' using errcode='23514';
  end if;
  if v_source_kind='DOCUMENT' then
    if p_document_id is null then raise exception 'Canonical document id is required for DOCUMENT evidence' using errcode='23514'; end if;
    select * into d from documents where document_id=p_document_id and tenant_id=c.tenant_id and carrier_id=c.carrier_id and status not in ('DELETED','VOID','REJECTED');
    if not found then raise exception 'Canonical document evidence is missing or outside carrier' using errcode='23514'; end if;
    if not scv_hiring_document_type_matches_v1(p_evidence_type,d.document_type) then
      raise exception 'EVIDENCE_DOCUMENT_TYPE_MISMATCH: canonical document type cannot prove requested evidence type' using errcode='23514';
    end if;
    if not exists(select 1 from document_entity_links l where l.document_id=d.document_id and l.entity_type='DRIVER' and l.entity_id=c.driver_id) then raise exception 'Document evidence is not bound to this Driver' using errcode='23514'; end if;
    if not exists(select 1 from document_entity_links l where l.document_id=d.document_id and ((l.entity_type='APPLICATION' and l.entity_id=c.application_id::text) or (l.entity_type='HIRING_CYCLE' and l.entity_id=c.hiring_cycle_id::text))) then raise exception 'Document evidence is not bound to this Application/Hiring Cycle' using errcode='23514'; end if;
    select * into dv from document_versions where document_id=d.document_id order by version_number desc,created_at desc limit 1;
    if not found or coalesce(trim(dv.verified_by),'')='' or dv.verified_at is null then
      raise exception 'EVIDENCE_DOCUMENT_NOT_VERIFIED: latest canonical document version must be verified' using errcode='23514';
    end if;
    v_metadata:=v_metadata || jsonb_build_object(
      'documentId',d.document_id::text,
      'documentType',upper(d.document_type),
      'documentVersionId',dv.document_version_id::text,
      'documentVersionNumber',dv.version_number,
      'documentVerifiedBy',dv.verified_by,
      'documentVerifiedAt',dv.verified_at
    );
  end if;
  insert into hiring_compliance_evidence_records(tenant_id,carrier_id,driver_id,application_id,hiring_cycle_id,requirement_code,evidence_type,source_kind,source_reference,document_id,provider_name,observed_at,status,recorded_by,verified_by,verified_at,metadata)
  values(c.tenant_id,c.carrier_id,c.driver_id,c.application_id,c.hiring_cycle_id,upper(p_requirement_code),upper(p_evidence_type),v_source_kind,trim(p_source_reference),p_document_id,nullif(trim(p_provider_name),''),p_observed_at,'VERIFIED',p_actor_id,p_actor_id,now(),v_metadata)
  returning evidence_id into v_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'COMPLIANCE_EVIDENCE_VERIFIED','VERIFIED',jsonb_build_object('actor_id',p_actor_id,'evidence_id',v_id,'requirement_code',upper(p_requirement_code),'evidence_type',upper(p_evidence_type),'source_kind',v_source_kind,'document_version_id',v_metadata->>'documentVersionId','document_version_number',v_metadata->>'documentVersionNumber','restricted',upper(p_requirement_code) in ('CLEARINGHOUSE','CLEARINGHOUSE_ELIGIBLE','DRUG_TEST','DRUG_TEST_NEGATIVE')));
  return query select * from hiring_compliance_evidence_records where evidence_id=v_id;
end; $$;

-- ---------------------------------------------------------------------------
-- F. HARD-GATE PREREQUISITE MUTATION — SERVER-INDEPENDENT SQL ENFORCEMENT
-- ---------------------------------------------------------------------------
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
    if not scv_user_has_regulated_authority_v1(p_actor_id,h.carrier_id,'UPDATE_RESTRICTED_PREREQUISITE') then
      raise exception 'REGULATED_AUTHORITY_REQUIRED: hard federal prerequisite requires exact regulated authority' using errcode='42501';
    end if;
    if upper(coalesce(p_status,'')) in ('WAIVED_BY_AUTHORIZED_POLICY','NOT_REQUIRED') then
      raise exception 'FEDERAL_DISPATCH_GATE_NOT_WAIVABLE: hard federal Dispatch gate cannot be waived or made not-required' using errcode='23514';
    end if;
  end if;
  if p_status not in ('PENDING','AWAITING_EXTERNAL','SOURCE_PENDING','COMPLETE','BLOCKED','WAIVED_BY_AUTHORIZED_POLICY') then raise exception 'Prerequisite status cannot override carrier configuration' using errcode='22023'; end if;
  v_requires_evidence := p_status='COMPLETE' and (h.provider_state<>'INTERNAL' or scv_is_hard_federal_dispatch_gate_v1(h.item_code));
  if v_requires_evidence then
    if coalesce(trim(p_evidence_reference),'')='' then raise exception 'Canonical evidence reference is required' using errcode='23514'; end if;
    begin v_evidence_id:=p_evidence_reference::uuid; exception when invalid_text_representation then raise exception 'Invalid evidence reference' using errcode='23514'; end;
    select * into e from hiring_compliance_evidence_records where evidence_id=v_evidence_id and tenant_id=h.tenant_id and carrier_id=h.carrier_id and driver_id=h.driver_id and hiring_cycle_id=h.hiring_cycle_id and status='VERIFIED';
    if not found then raise exception 'Invalid, cross-record, or unverified evidence reference' using errcode='23514'; end if;
    if not scv_hiring_evidence_type_matches(h.item_code,e.evidence_type) or not scv_hiring_evidence_semantics_ok(h.item_code,e.evidence_type,e.metadata) then raise exception 'Evidence cannot satisfy this hire prerequisite' using errcode='23514'; end if;
    if scv_is_hard_federal_dispatch_gate_v1(h.item_code) and not scv_hiring_compliance_evidence_valid_v1(v_evidence_id,h.hiring_cycle_id,h.item_code) then
      raise exception 'Hard federal Dispatch gate requires canonical currently-valid evidence' using errcode='23514';
    end if;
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
    completed_by=case when p_status='COMPLETE' then p_actor_id when p_status='WAIVED_BY_AUTHORIZED_POLICY' then p_actor_id else completed_by end,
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
  values(h.tenant_id,h.carrier_id,'HIRING_CYCLE',h.hiring_cycle_id::text,'HIRE_PREREQUISITE_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',h.item_code,'evidence_id',case when v_requires_evidence then v_evidence_id else null end,'waiver_reason',p_waiver_reason,'restricted',scv_is_hard_federal_dispatch_gate_v1(h.item_code)));
  return query select * from hire_prerequisites where hire_prerequisite_id=p_hire_prerequisite_id;
end; $$;

-- Restricted screening rows cannot use generic NOT_REQUIRED as a substitute for the federal evidence path.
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
  values(w.tenant_id,w.carrier_id,'HIRING_CYCLE',w.hiring_cycle_id::text,'SCREENING_ITEM_UPDATED',p_status,jsonb_build_object('actor_id',p_actor_id,'item_code',w.item_code,'evidence_id',case when v_requires_evidence then v_evidence_id else null end,'restricted',upper(w.item_code) in ('CLEARINGHOUSE','DRUG_TEST')));
  return query select * from screening_work_items where screening_work_item_id=p_screening_work_item_id;
end; $$;

-- ---------------------------------------------------------------------------
-- G. FINAL DISPATCH RELEASE — EXACT AUTHORITY + HARD-GATE EVIDENCE REVALIDATION
-- ---------------------------------------------------------------------------
create or replace function authorize_dispatch_release_v1(p_hiring_cycle_id uuid,p_actor_id text)
returns setof hiring_dispatch_releases language plpgsql as $$
declare c hiring_cycles%rowtype; v_blockers integer; v_release hiring_dispatch_releases%rowtype; v_versions jsonb; v_hard_count integer;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if coalesce(trim(p_actor_id),'')='' then raise exception 'Authenticated release actor is required' using errcode='23514'; end if;
  if not scv_user_has_regulated_authority_v1(p_actor_id,c.carrier_id,'AUTHORIZE_DISPATCH_RELEASE') then raise exception 'REGULATED_AUTHORITY_REQUIRED: Dispatch release requires exact regulated authority' using errcode='42501'; end if;
  if c.employment_status not in ('HIRED','EMPLOYED') or c.stage<>'HIRED' then raise exception 'Dispatch release requires a committed Hire/Employment transaction' using errcode='23514'; end if;
  select count(*) into v_hard_count from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and scv_is_hard_federal_dispatch_gate_v1(p.item_code);
  if v_hard_count<>2 then raise exception 'Dispatch eligibility remains blocked: required federal hard-gate rows are missing' using errcode='23514'; end if;
  select count(*) into v_blockers from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and (p.required_for_dispatch=true or scv_is_hard_federal_dispatch_gate_v1(p.item_code)) and not scv_dispatch_prerequisite_satisfied_v1(p.hire_prerequisite_id);
  if v_blockers>0 then raise exception 'Dispatch eligibility remains blocked by required prerequisites or invalid federal evidence' using errcode='23514'; end if;
  select * into v_release from hiring_dispatch_releases where hiring_cycle_id=c.hiring_cycle_id and status='AUTHORIZED' order by authorized_at desc limit 1;
  if found then return next v_release; return; end if;
  select coalesce(jsonb_object_agg(item_code,coalesce(updated_at::text,'')),'{}'::jsonb) into v_versions from hire_prerequisites where hiring_cycle_id=c.hiring_cycle_id;
  insert into hiring_dispatch_releases(tenant_id,carrier_id,driver_id,hiring_cycle_id,status,source_versions,authorized_by)
  values(c.tenant_id,c.carrier_id,c.driver_id,c.hiring_cycle_id,'AUTHORIZED',v_versions,p_actor_id) returning * into v_release;
  update hiring_cycles set dispatch_eligibility='READY',row_version=row_version+1,next_required_action='Employment active — dispatch eligible',updated_at=now() where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'DISPATCH_ELIGIBILITY_RELEASED','READY',jsonb_build_object('actor_id',p_actor_id,'dispatch_release_id',v_release.dispatch_release_id,'source_versions',v_versions,'hard_gate_revalidated',true));
  return next v_release;
end; $$;

-- Safety decisions are consequential regulated actions too; direct RPC calls must not bypass server RBAC.
create or replace function record_safety_decision_v1(
 p_hiring_cycle_id uuid,p_decision text,p_reason text,p_conditions text,p_evidence_refs jsonb,p_actor_id text
) returns setof hiring_cycles language plpgsql as $$
declare c hiring_cycles%rowtype; v_stage text;
begin
  select * into c from hiring_cycles where hiring_cycle_id=p_hiring_cycle_id for update;
  if not found then raise exception 'Hiring cycle not found' using errcode='P0002'; end if;
  if not scv_user_has_regulated_authority_v1(p_actor_id,c.carrier_id,'RECORD_SAFETY_DECISION') then raise exception 'REGULATED_AUTHORITY_REQUIRED: Safety decision requires exact regulated authority' using errcode='42501'; end if;
  if c.stage<>'SAFETY_REVIEW' then raise exception 'Safety decision requires SAFETY_REVIEW stage' using errcode='23514'; end if;
  if p_decision not in ('APPROVED','APPROVED_WITH_CONDITIONS','MORE_INFORMATION_REQUIRED','RETURN_TO_RECRUITING','SAFETY_HOLD','NOT_APPROVED') then raise exception 'Invalid Safety decision' using errcode='22023'; end if;
  if coalesce(trim(p_reason),'')='' then raise exception 'Safety decision reason is required' using errcode='22023'; end if;
  insert into safety_decisions(tenant_id,carrier_id,hiring_cycle_id,driver_id,application_id,decision,reason,conditions,evidence_refs,decided_by)
  values(c.tenant_id,c.carrier_id,c.hiring_cycle_id,c.driver_id,c.application_id,p_decision,p_reason,p_conditions,coalesce(p_evidence_refs,'[]'::jsonb),p_actor_id);
  v_stage:=case when p_decision in ('APPROVED','APPROVED_WITH_CONDITIONS') then 'OFFER_PENDING' when p_decision='RETURN_TO_RECRUITING' then 'RECRUITER_REVIEW' when p_decision='NOT_APPROVED' then 'NOT_APPROVED' else 'SAFETY_REVIEW' end;
  update hiring_cycles set stage=v_stage,safety_status=p_decision,row_version=row_version+1,next_required_action=case when v_stage='OFFER_PENDING' then 'Conditional offer ready to create' when v_stage='RECRUITER_REVIEW' then 'Safety returned Driver to Recruiting' when v_stage='NOT_APPROVED' then 'Hiring cycle closed: NOT_APPROVED' else 'Safety requires more information / hold resolution' end,updated_at=now(),closed_at=case when v_stage='NOT_APPROVED' then now() else closed_at end where hiring_cycle_id=c.hiring_cycle_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(c.tenant_id,c.carrier_id,'HIRING_CYCLE',c.hiring_cycle_id::text,'SAFETY_DECISION_RECORDED',p_decision,jsonb_build_object('actor_id',p_actor_id,'reason',p_reason,'conditions',p_conditions,'regulated_authority_checked',true));
  return query select * from hiring_cycles where hiring_cycle_id=c.hiring_cycle_id;
end; $$;

-- ---------------------------------------------------------------------------
-- H. COMMAND LIST — BYPASS STATES / INVALID HARD EVIDENCE NEVER APPEAR READY
-- ---------------------------------------------------------------------------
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
        coalesce(
          (select p.label||': '||p.status from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and (p.required_for_dispatch=true or scv_is_hard_federal_dispatch_gate_v1(p.item_code)) and not scv_dispatch_prerequisite_satisfied_v1(p.hire_prerequisite_id) order by case p.item_code when 'CLEARINGHOUSE_ELIGIBLE' then 1 when 'DRUG_TEST_NEGATIVE' then 2 else 3 end,p.updated_at,p.item_code limit 1),
          case when (select count(*) from hire_prerequisites hp where hp.hiring_cycle_id=c.hiring_cycle_id and scv_is_hard_federal_dispatch_gate_v1(hp.item_code))<>2 then 'Federal Dispatch gate configuration/evidence missing' end
        ) dispatch_blocker,
        (
          exists(select 1 from hire_prerequisites p where p.hiring_cycle_id=c.hiring_cycle_id and (p.required_for_dispatch=true or scv_is_hard_federal_dispatch_gate_v1(p.item_code)) and not scv_dispatch_prerequisite_satisfied_v1(p.hire_prerequisite_id))
          or (select count(*) from hire_prerequisites hp where hp.hiring_cycle_id=c.hiring_cycle_id and scv_is_hard_federal_dispatch_gate_v1(hp.item_code))<>2
        ) dispatch_blocked,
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
