-- SafetyCoreV SAFE-STEP 05 / 05B.1-CORRECTION-C
-- Canonical hiring-workspace closure.
-- H1 signed submission and 05B.2 Carrier Command are intentionally NOT implemented.

-- Concurrency-safe open-application invariant: every insert/update that can create an
-- open cycle serializes on carrier + Driver before checking for another open cycle.
-- This closes the MVCC race left by a check-only trigger while remaining safe for
-- repositories that may already contain historical duplicates requiring repair.
create or replace function scv_enforce_one_open_application()
returns trigger language plpgsql as $$
begin
  if new.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW') then
    perform pg_advisory_xact_lock(hashtextextended('scv-open-app:'||new.carrier_id||':'||new.driver_id,0));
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

-- Human-resolved identity path. Weak identity candidates are searched server-side,
-- shown to authorized staff, and only reused when the human explicitly chooses the
-- existing Driver. This RPC preserves one lifetime Driver Master without silently
-- merging weak phone/email/name signals.
create or replace function resolve_existing_driver_application_atomic(
  p_carrier_id text,
  p_driver_id text,
  p_idempotency_key text,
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
  v_existing_count integer;
  v_created_app boolean := false;
  v_initial_payload jsonb;
  d drivers%rowtype;
begin
  if coalesce(trim(p_idempotency_key),'') = '' then raise exception 'idempotency key is required' using errcode='22023'; end if;
  if coalesce(trim(p_driver_id),'') = '' then raise exception 'driver id is required' using errcode='22023'; end if;

  select tenant_id into v_tenant from carriers where carrier_id=p_carrier_id and status='ACTIVE';
  if v_tenant is null then raise exception 'carrier not found or inactive' using errcode='P0002'; end if;

  perform pg_advisory_xact_lock(hashtextextended('scv-resolve-request:'||p_carrier_id||':'||p_idempotency_key,0));
  select r.driver_id,r.application_id into v_driver,v_app
  from application_resolve_requests r
  where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;
  if v_driver is not null then
    return query select v_driver,v_app,false,false;
    return;
  end if;

  select * into d from drivers
  where drivers.driver_id=p_driver_id
    and drivers.tenant_id=v_tenant
    and drivers.home_carrier_id=p_carrier_id
  for update;
  if not found then
    raise exception 'Selected Driver is not available in this authorized carrier scope' using errcode='P0002';
  end if;
  v_driver := d.driver_id;

  -- Explicit lifecycle-cycle lock. The trigger uses the same lock key so direct inserts
  -- and resolver inserts serialize on the same invariant.
  perform pg_advisory_xact_lock(hashtextextended('scv-open-app:'||p_carrier_id||':'||v_driver,0));

  select count(*), min(a.application_id) into v_existing_count,v_app
  from applications a
  where a.carrier_id=p_carrier_id and a.driver_id=v_driver
    and a.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW');
  if v_existing_count > 1 then
    raise exception 'Multiple open application cycles require data repair' using errcode='P0003';
  end if;

  if v_app is null then
    insert into applications(tenant_id,carrier_id,driver_id,status,current_version,completeness_percent,completeness_complete,missing_requirements,readiness_state)
    values(v_tenant,p_carrier_id,v_driver,'DRAFT',1,0,false,'[]'::jsonb,'{}'::jsonb)
    returning applications.application_id into v_app;
    v_created_app := true;
    v_initial_payload := jsonb_build_object(
      'driverId',v_driver,'applicationId',v_app::text,'lastSection','cdl-capture','completed',jsonb_build_array(),
      'submitted',false,'signedName','','signedAt','',
      'fields',jsonb_build_object('firstName',coalesce(d.legal_first_name,''),'lastName',coalesce(d.legal_last_name,''),'phone',coalesce(d.phone,''),'email',coalesce(d.email,''),'cdlNumber',coalesce(d.cdl_number,''),'cdlState',coalesce(d.cdl_state,''),'position',coalesce(p_position,''),'terminal',coalesce(p_terminal,'')),
      'residences',jsonb_build_array(),'employers',jsonb_build_array(),'accidents',jsonb_build_array(),'violations',jsonb_build_array(),'documents',jsonb_build_array(),'evidence',jsonb_build_array()
    );
    insert into application_versions(application_id,version_number,payload,created_by)
    values(v_app,1,v_initial_payload,p_actor_id);
    insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(v_tenant,p_carrier_id,'APPLICATION',v_app::text,'APPLICATION_CREATED_HUMAN_IDENTITY_REUSED','DRAFT',jsonb_build_object('driver_id',v_driver,'identity_reused',true,'source',coalesce(p_source,'RECRUITING')));
  else
    insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
    values(v_tenant,p_carrier_id,'APPLICATION',v_app::text,'APPLICATION_RESOLVED_HUMAN_IDENTITY_REUSED','OPEN',jsonb_build_object('driver_id',v_driver,'identity_reused',true,'source',coalesce(p_source,'RECRUITING')));
  end if;

  insert into application_resolve_requests(tenant_id,carrier_id,idempotency_key,driver_id,application_id,actor_id)
  values(v_tenant,p_carrier_id,p_idempotency_key,v_driver,v_app,p_actor_id)
  on conflict (carrier_id,idempotency_key) do nothing;

  select r.driver_id,r.application_id into v_driver,v_app
  from application_resolve_requests r
  where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;

  return query select v_driver,v_app,false,v_created_app;
end;
$$;
