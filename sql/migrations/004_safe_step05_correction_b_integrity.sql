-- SafetyCoreV SAFE-STEP 05 / CORRECTION-B / 05B.1
-- Transaction integrity, idempotent identity/application resolution, atomic invitation exchange,
-- named readiness state, and draft-only persistence. H1 final signed submission is intentionally NOT implemented.

alter table applications add column if not exists readiness_state jsonb not null default '{}'::jsonb;

create table if not exists driver_identity_keys (
  driver_identity_key_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  identity_type text not null check (identity_type in ('CDL')),
  identity_value text not null,
  created_at timestamptz not null default now(),
  unique(carrier_id, identity_type, identity_value)
);
create index if not exists driver_identity_keys_driver_idx on driver_identity_keys(carrier_id, driver_id);

create table if not exists application_resolve_requests (
  application_resolve_request_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  idempotency_key text not null,
  driver_id text not null references drivers(driver_id) on delete cascade,
  application_id uuid not null references applications(application_id) on delete cascade,
  actor_id text,
  created_at timestamptz not null default now(),
  unique(carrier_id, idempotency_key)
);

-- Enforce one logically-open application cycle for future writes without requiring a destructive cleanup
-- of any historical duplicate rows that may already exist before this migration.
create or replace function scv_enforce_one_open_application()
returns trigger language plpgsql as $$
begin
  if new.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW') then
    if exists (
      select 1 from applications a
      where a.carrier_id = new.carrier_id
        and a.driver_id = new.driver_id
        and a.application_id <> new.application_id
        and a.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW')
    ) then
      raise exception 'An open application already exists for this carrier and Driver' using errcode='23505';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists applications_one_open_cycle_guard on applications;
create trigger applications_one_open_cycle_guard
before insert or update of status, carrier_id, driver_id on applications
for each row execute function scv_enforce_one_open_application();

create or replace function resolve_driver_application_atomic(
  p_carrier_id text,
  p_idempotency_key text,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
  p_cdl_state text,
  p_cdl_number text,
  p_position text,
  p_terminal text,
  p_source text,
  p_actor_id text
) returns table(driver_id text, application_id uuid, created_driver boolean, created_application boolean)
language plpgsql
as $$
declare
  v_tenant text;
  v_driver text;
  v_app uuid;
  v_identity text;
  v_existing_count integer;
  v_created_driver boolean := false;
  v_created_app boolean := false;
  v_initial_payload jsonb;
begin
  if coalesce(trim(p_idempotency_key),'') = '' then raise exception 'idempotency key is required' using errcode='22023'; end if;
  if coalesce(trim(p_first_name),'') = '' or coalesce(trim(p_last_name),'') = '' then raise exception 'legal first and last name are required' using errcode='22023'; end if;

  select tenant_id into v_tenant from carriers where carrier_id=p_carrier_id and status='ACTIVE';
  if v_tenant is null then raise exception 'carrier not found or inactive' using errcode='P0002'; end if;

  -- Retry/double-click contract: same carrier + key always resolves to the same result.
  perform pg_advisory_xact_lock(hashtextextended('scv-resolve-request:'||p_carrier_id||':'||p_idempotency_key,0));
  select r.driver_id,r.application_id into v_driver,v_app
    from application_resolve_requests r where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;
  if v_driver is not null then
    return query select v_driver,v_app,false,false;
    return;
  end if;

  if coalesce(trim(p_cdl_state),'') <> '' and coalesce(trim(p_cdl_number),'') <> '' then
    v_identity := upper(trim(p_cdl_state))||':'||regexp_replace(upper(p_cdl_number),'[^A-Z0-9]','','g');
    perform pg_advisory_xact_lock(hashtextextended('scv-cdl:'||p_carrier_id||':'||v_identity,0));

    select k.driver_id into v_driver from driver_identity_keys k
      where k.carrier_id=p_carrier_id and k.identity_type='CDL' and k.identity_value=v_identity;

    if v_driver is null then
      select count(*), min(d.driver_id) into v_existing_count,v_driver
      from drivers d
      where d.home_carrier_id=p_carrier_id
        and upper(coalesce(d.cdl_state,''))=upper(trim(p_cdl_state))
        and regexp_replace(upper(coalesce(d.cdl_number,'')),'[^A-Z0-9]','','g')=regexp_replace(upper(p_cdl_number),'[^A-Z0-9]','','g');
      if v_existing_count > 1 then
        raise exception 'Ambiguous CDL identity requires human resolution' using errcode='P0003';
      end if;
    end if;
  else
    -- Weak email/phone/name signals are never silently merged. Idempotency handles retries only.
    v_driver := null;
  end if;

  if v_driver is null then
    v_driver := 'DRV-'||upper(substr(encode(gen_random_bytes(10),'hex'),1,20));
    insert into drivers(driver_id,tenant_id,home_carrier_id,legal_first_name,legal_last_name,phone,email,cdl_number,cdl_state,lifecycle_status)
    values(v_driver,v_tenant,p_carrier_id,trim(p_first_name),trim(p_last_name),nullif(trim(p_phone),''),nullif(trim(p_email),''),nullif(trim(p_cdl_number),''),nullif(upper(trim(p_cdl_state)),''),'APPLICANT');
    v_created_driver := true;
  end if;

  if v_identity is not null then
    insert into driver_identity_keys(tenant_id,carrier_id,driver_id,identity_type,identity_value)
    values(v_tenant,p_carrier_id,v_driver,'CDL',v_identity)
    on conflict (carrier_id,identity_type,identity_value) do nothing;
    select k.driver_id into v_driver from driver_identity_keys k
      where k.carrier_id=p_carrier_id and k.identity_type='CDL' and k.identity_value=v_identity;
  end if;

  select count(*), min(a.application_id) into v_existing_count,v_app
  from applications a
  where a.carrier_id=p_carrier_id and a.driver_id=v_driver
    and a.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW');
  if v_existing_count > 1 then raise exception 'Multiple open application cycles require data repair' using errcode='P0003'; end if;

  if v_app is null then
    insert into applications(tenant_id,carrier_id,driver_id,status,current_version,completeness_percent,completeness_complete,missing_requirements,readiness_state)
    values(v_tenant,p_carrier_id,v_driver,'DRAFT',1,0,false,'[]'::jsonb,'{}'::jsonb)
    returning applications.application_id into v_app;
    v_created_app := true;
    v_initial_payload := jsonb_build_object(
      'driverId',v_driver,'applicationId',v_app::text,'lastSection','cdl-capture','completed',jsonb_build_array(),
      'submitted',false,'signedName','','signedAt','',
      'fields',jsonb_build_object('firstName',trim(p_first_name),'lastName',trim(p_last_name),'phone',coalesce(p_phone,''),'email',coalesce(p_email,''),'cdlNumber',coalesce(p_cdl_number,''),'cdlState',coalesce(p_cdl_state,''),'position',coalesce(p_position,''),'terminal',coalesce(p_terminal,'')),
      'residences',jsonb_build_array(),'employers',jsonb_build_array(),'accidents',jsonb_build_array(),'violations',jsonb_build_array(),'documents',jsonb_build_array(),'evidence',jsonb_build_array()
    );
    insert into application_versions(application_id,version_number,payload,created_by)
    values(v_app,1,v_initial_payload,p_actor_id);
    insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(v_tenant,p_carrier_id,'APPLICATION',v_app::text,case when v_created_driver then 'APPLICATION_CREATED' else 'APPLICATION_CREATED_REHIRE_IDENTITY_REUSED' end,'DRAFT',jsonb_build_object('driver_id',v_driver,'identity_reused',not v_created_driver,'source',coalesce(p_source,'RECRUITING')));
  end if;

  insert into application_resolve_requests(tenant_id,carrier_id,idempotency_key,driver_id,application_id,actor_id)
  values(v_tenant,p_carrier_id,p_idempotency_key,v_driver,v_app,p_actor_id)
  on conflict (carrier_id,idempotency_key) do nothing;

  select r.driver_id,r.application_id into v_driver,v_app from application_resolve_requests r
    where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;
  return query select v_driver,v_app,v_created_driver,v_created_app;
end;
$$;

create or replace function exchange_application_invitation_atomic(
  p_invitation_token_hash text,
  p_session_token_hash text,
  p_session_expires_at timestamptz
) returns setof application_access_tokens
language plpgsql
as $$
begin
  return query
  update application_access_tokens t set
    session_token_hash=p_session_token_hash,
    session_expires_at=p_session_expires_at,
    exchanged_at=now(),
    invitation_consumed_at=now(),
    status='OPENED'
  where t.invitation_token_hash=p_invitation_token_hash
    and t.revoked_at is null
    and t.status <> 'REVOKED'
    and t.invitation_consumed_at is null
    and t.invitation_expires_at > now()
  returning t.*;
end;
$$;

create or replace function save_application_draft(
  p_application_id uuid,
  p_expected_version integer,
  p_payload jsonb,
  p_actor_type text,
  p_actor_id text,
  p_source text,
  p_progress integer,
  p_complete boolean,
  p_missing jsonb,
  p_requirements jsonb,
  p_readiness jsonb default '{}'::jsonb
) returns table(conflict boolean, current_version integer, saved_version integer, saved_at timestamptz)
language plpgsql
as $$
declare
  a applications%rowtype;
  next_version integer;
  req jsonb;
  def_id uuid;
  changed_at timestamptz := now();
  draft_payload jsonb;
begin
  select * into a from applications where application_id = p_application_id for update;
  if not found then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if a.status not in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW') then
    raise exception 'Historical/closed application is read-only' using errcode='55000';
  end if;
  if a.current_version <> p_expected_version then
    return query select true, a.current_version, a.current_version, a.updated_at;
    return;
  end if;

  -- Defense in depth: draft persistence can never transition the application to SUBMITTED.
  draft_payload := jsonb_set(coalesce(p_payload,'{}'::jsonb),'{submitted}','false'::jsonb,true);
  next_version := a.current_version + 1;
  insert into application_versions(application_id, version_number, payload, created_by, created_at)
  values (a.application_id, next_version, draft_payload, p_actor_id, changed_at);

  for req in select value from jsonb_array_elements(coalesce(p_requirements,'[]'::jsonb)) loop
    insert into application_requirement_definitions(tenant_id,carrier_id,requirement_code,section_code,field_or_entity,blocker_level,evidence_required,source_required,authority_source,effective_from,active)
    values (a.tenant_id,a.carrier_id,req->>'code',coalesce(req->>'family','APPLICATION'),req->>'code',case when coalesce((req->>'critical')::boolean,false) then 'CRITICAL' else 'REQUIRED' end,(req->>'family')='EVIDENCE',(req->>'family') in ('EVIDENCE','PROTECTED_SSN'),'APPLICATION_READINESS_V1',current_date,true)
    on conflict (carrier_id,requirement_code,effective_from) do nothing;
    select application_requirement_definition_id into def_id from application_requirement_definitions
      where carrier_id=a.carrier_id and requirement_code=req->>'code' and active=true order by effective_from desc limit 1;
    insert into application_requirement_instances(application_id,application_requirement_definition_id,applicable,status,percent_complete,blocker,source_entity_type,source_entity_id,updated_at)
    values (a.application_id,def_id,true,case when coalesce((req->>'satisfied')::boolean,false) then 'COMPLETE' else 'MISSING' end,case when coalesce((req->>'satisfied')::boolean,false) then 100 else 0 end,coalesce((req->>'critical')::boolean,false) and not coalesce((req->>'satisfied')::boolean,false),'APPLICATION_VERSION',next_version::text,changed_at)
    on conflict (application_id,application_requirement_definition_id) do update set
      status=excluded.status,percent_complete=excluded.percent_complete,blocker=excluded.blocker,source_entity_type=excluded.source_entity_type,source_entity_id=excluded.source_entity_id,updated_at=excluded.updated_at;
  end loop;

  update applications set
    current_version = next_version,
    status = 'IN_PROGRESS',
    completeness_percent = greatest(0,least(100,p_progress)),
    completeness_complete = (p_complete and p_progress = 100),
    missing_requirements = coalesce(p_missing,'[]'::jsonb),
    readiness_state = coalesce(p_readiness,'{}'::jsonb),
    updated_at = changed_at
  where application_id = a.application_id;

  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details,created_at)
  values (a.tenant_id,a.carrier_id,'APPLICATION',a.application_id::text,'APPLICATION_DRAFT_REVISION_SAVED',case when p_complete and p_progress=100 then 'DATA_COMPLETE' else 'IN_PROGRESS' end,
    jsonb_build_object('actor_type',p_actor_type,'actor_id',p_actor_id,'source',p_source,'from_version',a.current_version,'to_version',next_version,'data_progress',p_progress,'missing_requirements',coalesce(p_missing,'[]'::jsonb),'submitted_forced_false',true),changed_at);
  return query select false, next_version, next_version, changed_at;
end;
$$;

-- Controlled access issuance/reissue. Serialize by application, revoke older unconsumed links,
-- and optionally revoke older sessions when staff explicitly reissues resume access.
create or replace function issue_application_invitation_atomic(
  p_application_id uuid,
  p_tenant_id text,
  p_carrier_id text,
  p_driver_id text,
  p_invitation_token_hash text,
  p_invitation_expires_at timestamptz,
  p_created_by text,
  p_revoke_existing_sessions boolean default false
) returns setof application_access_tokens
language plpgsql
as $$
declare
  a applications%rowtype;
  issued application_access_tokens%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(p_application_id::text));
  select * into a from applications where application_id=p_application_id for update;
  if not found then raise exception 'Application not found' using errcode='P0002'; end if;
  if a.tenant_id<>p_tenant_id or a.carrier_id<>p_carrier_id or a.driver_id<>p_driver_id then
    raise exception 'Application access binding mismatch' using errcode='42501';
  end if;
  if a.status not in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW') then
    raise exception 'Historical/closed application cannot receive applicant access' using errcode='23514';
  end if;

  update application_access_tokens
     set status='REVOKED', revoked_at=coalesce(revoked_at,now())
   where application_id=p_application_id
     and revoked_at is null
     and (
       p_revoke_existing_sessions
       or (invitation_consumed_at is null and invitation_expires_at>now())
     );

  insert into application_access_tokens(
    tenant_id,carrier_id,application_id,driver_id,invitation_token_hash,
    invitation_expires_at,status,created_by
  ) values (
    p_tenant_id,p_carrier_id,p_application_id,p_driver_id,p_invitation_token_hash,
    p_invitation_expires_at,'READY_TO_SEND',p_created_by
  ) returning * into issued;

  return next issued;
end;
$$;
