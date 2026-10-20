-- SafetyCoreV SAFE-STEP 06 / 06A WAVE-A2
-- First Call + Lifetime Driver Identity + Rehire atomic closure.
-- Depends on migrations 001 -> 007.
-- Scope: atomically resolve Driver/Application and ensure exactly one active Hiring Cycle.

-- Refuse to hide pre-existing duplicate active cycles. Repair data before applying if this raises.
do $$
begin
  if exists (
    select 1
      from hiring_cycles
     where closed_at is null
     group by carrier_id, driver_id
    having count(*) > 1
  ) then
    raise exception 'Multiple active Hiring Cycles exist for the same carrier/Driver; repair data before Wave-A2 migration'
      using errcode='23505';
  end if;
end $$;

create unique index if not exists hiring_cycles_one_active_per_carrier_driver_idx
  on hiring_cycles(carrier_id, driver_id)
  where closed_at is null;

create or replace function resolve_recruiting_identity_wave_a2(
  p_carrier_id text,
  p_idempotency_key text,
  p_existing_driver_id text default '',
  p_identity_disposition text default 'CLEAR',
  p_position text default '',
  p_terminal text default '',
  p_source text default 'RECRUITING',
  p_actor_id text default '',
  p_first_name text default '',
  p_last_name text default '',
  p_phone text default '',
  p_email text default '',
  p_cdl_state text default '',
  p_cdl_number text default '',
  p_dob text default '',
  p_address text default '',
  p_city text default '',
  p_state text default '',
  p_zip text default '',
  p_recruiter text default '',
  p_campaign text default '',
  p_referral_by text default '',
  p_referral_code text default '',
  p_screening jsonb default '{}'::jsonb
) returns table(
  driver_id text,
  application_id uuid,
  hiring_cycle_id uuid,
  identity_class text,
  application_status text,
  hiring_stage text,
  next_required_action text,
  created_driver boolean,
  created_application boolean
)
language plpgsql
as $$
declare
  v_res record;
  v_cycle_id uuid;
  v_cycle hiring_cycles%rowtype;
  v_app applications%rowtype;
begin
  if coalesce(trim(p_carrier_id),'')='' then
    raise exception 'carrierId is required' using errcode='22023';
  end if;
  if coalesce(trim(p_idempotency_key),'')='' then
    raise exception 'idempotency key is required' using errcode='22023';
  end if;

  -- Compose the already-accepted identity resolvers inside THIS PostgreSQL transaction.
  -- If Hiring Cycle creation fails, the resolver mutation is rolled back with it.
  if coalesce(trim(p_existing_driver_id),'')<>'' then
    select * into v_res
      from resolve_existing_driver_application_atomic_v2(
        p_carrier_id=>p_carrier_id,
        p_driver_id=>p_existing_driver_id,
        p_idempotency_key=>p_idempotency_key,
        p_position=>p_position,
        p_terminal=>p_terminal,
        p_source=>p_source,
        p_actor_id=>p_actor_id,
        p_first_name=>p_first_name,
        p_last_name=>p_last_name,
        p_phone=>p_phone,
        p_email=>p_email,
        p_cdl_state=>p_cdl_state,
        p_cdl_number=>p_cdl_number,
        p_dob=>p_dob,
        p_address=>p_address,
        p_city=>p_city,
        p_state=>p_state,
        p_zip=>p_zip,
        p_recruiter=>p_recruiter,
        p_campaign=>p_campaign,
        p_referral_by=>p_referral_by,
        p_referral_code=>p_referral_code,
        p_screening=>p_screening
      );
  else
    select * into v_res
      from resolve_driver_application_atomic_v2(
        p_carrier_id=>p_carrier_id,
        p_idempotency_key=>p_idempotency_key,
        p_first_name=>p_first_name,
        p_last_name=>p_last_name,
        p_phone=>p_phone,
        p_email=>p_email,
        p_cdl_state=>p_cdl_state,
        p_cdl_number=>p_cdl_number,
        p_position=>p_position,
        p_terminal=>p_terminal,
        p_source=>p_source,
        p_actor_id=>p_actor_id,
        p_dob=>p_dob,
        p_address=>p_address,
        p_city=>p_city,
        p_state=>p_state,
        p_zip=>p_zip,
        p_recruiter=>p_recruiter,
        p_campaign=>p_campaign,
        p_referral_by=>p_referral_by,
        p_referral_code=>p_referral_code,
        p_screening=>p_screening,
        p_identity_disposition=>p_identity_disposition
      );
  end if;

  if v_res.driver_id is null or v_res.application_id is null then
    raise exception 'Driver/Application resolver returned no canonical record' using errcode='P0002';
  end if;

  -- Same carrier+Driver lock as the active-cycle invariant, before ensure/read.
  perform pg_advisory_xact_lock(hashtextextended('scv-active-hiring-cycle:'||p_carrier_id||':'||v_res.driver_id,0));

  v_cycle_id := ensure_hiring_cycle_v1(v_res.application_id,p_actor_id);
  select * into v_cycle
    from hiring_cycles
   where hiring_cycle_id=v_cycle_id
     and carrier_id=p_carrier_id
     and driver_id=v_res.driver_id
     and application_id=v_res.application_id;
  if not found then
    raise exception 'Hiring Cycle binding mismatch after resolution' using errcode='23503';
  end if;

  select * into v_app
    from applications
   where application_id=v_res.application_id
     and carrier_id=p_carrier_id
     and driver_id=v_res.driver_id;
  if not found then
    raise exception 'Application binding mismatch after resolution' using errcode='23503';
  end if;

  return query select
    v_res.driver_id,
    v_res.application_id,
    v_cycle.hiring_cycle_id,
    case when v_cycle.cycle_type='REHIRE' then 'REHIRE'
         when coalesce(v_res.created_driver,false) then 'NEW'
         else 'EXISTING' end,
    v_app.status,
    v_cycle.stage,
    v_cycle.next_required_action,
    coalesce(v_res.created_driver,false),
    coalesce(v_res.created_application,false);
end;
$$;
