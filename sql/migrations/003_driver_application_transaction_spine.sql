-- SafetyCoreV SAFE-STEP 05-CORRECTION-A
-- Driver Application transaction spine. Does not implement compensation/offer expansion.

create table if not exists application_access_tokens (
  application_access_token_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  application_id uuid not null references applications(application_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  invitation_token_hash text not null unique,
  invitation_expires_at timestamptz not null,
  session_token_hash text unique,
  session_expires_at timestamptz,
  exchanged_at timestamptz,
  invitation_consumed_at timestamptz,
  revoked_at timestamptz,
  status text not null default 'READY_TO_SEND' check (status in ('READY_TO_SEND','OPENED','REVOKED')),
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists application_access_tokens_application_idx on application_access_tokens(application_id, status, invitation_expires_at desc);
create index if not exists application_access_tokens_session_idx on application_access_tokens(session_token_hash) where session_token_hash is not null;

alter table applications add column if not exists completeness_percent integer not null default 0 check (completeness_percent between 0 and 100);
alter table applications add column if not exists completeness_complete boolean not null default false;
alter table applications add column if not exists missing_requirements jsonb not null default '[]'::jsonb;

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
  p_requirements jsonb
) returns table(conflict boolean, current_version integer, saved_version integer, saved_at timestamptz)
language plpgsql
as $$
declare
  a applications%rowtype;
  next_version integer;
  req jsonb;
  def_id uuid;
  changed_at timestamptz := now();
begin
  select * into a from applications where application_id = p_application_id for update;
  if not found then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if a.current_version <> p_expected_version then
    return query select true, a.current_version, a.current_version, a.updated_at;
    return;
  end if;
  next_version := a.current_version + 1;
  insert into application_versions(application_id, version_number, payload, created_by, created_at)
  values (a.application_id, next_version, p_payload, p_actor_id, changed_at);
  -- Persist the exact completeness math into the existing normalized R8 requirement model.
  for req in select value from jsonb_array_elements(coalesce(p_requirements,'[]'::jsonb)) loop
    insert into application_requirement_definitions(tenant_id,carrier_id,requirement_code,section_code,field_or_entity,blocker_level,evidence_required,source_required,authority_source,effective_from,active)
    values (a.tenant_id,a.carrier_id,req->>'code','APPLICATION',req->>'code',case when coalesce((req->>'critical')::boolean,false) then 'CRITICAL' else 'REQUIRED' end,false,false,'APPLICATION_PAYLOAD',current_date,true)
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
    status = case when coalesce((p_payload->>'submitted')::boolean,false) then 'SUBMITTED' else 'IN_PROGRESS' end,
    submitted_at = case when coalesce((p_payload->>'submitted')::boolean,false) then coalesce(submitted_at, changed_at) else submitted_at end,
    completeness_percent = greatest(0,least(100,p_progress)),
    completeness_complete = (p_complete and p_progress = 100),
    missing_requirements = coalesce(p_missing,'[]'::jsonb),
    updated_at = changed_at
  where application_id = a.application_id;
  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details,created_at)
  values (a.tenant_id,a.carrier_id,'APPLICATION',a.application_id::text,'APPLICATION_REVISION_SAVED',case when p_complete and p_progress=100 then 'COMPLETE' else 'IN_PROGRESS' end,
    jsonb_build_object('actor_type',p_actor_type,'actor_id',p_actor_id,'source',p_source,'from_version',a.current_version,'to_version',next_version,'progress',p_progress,'missing_requirements',coalesce(p_missing,'[]'::jsonb)),changed_at);
  return query select false, next_version, next_version, changed_at;
end;
$$;
