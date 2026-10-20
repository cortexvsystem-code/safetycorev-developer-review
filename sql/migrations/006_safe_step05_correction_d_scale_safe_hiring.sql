-- SafetyCoreV SAFE-STEP 05 / 05B.1-CORRECTION-D
-- Scale-safe canonical hiring closure.
-- H1 signed submission and 05B.2 Carrier Command remain intentionally out of scope.

-- Canonical non-protected Driver/profile fields captured during recruiting.
alter table drivers add column if not exists date_of_birth date;
alter table drivers add column if not exists residence_address text;
alter table drivers add column if not exists residence_city text;
alter table drivers add column if not exists residence_state text;
alter table drivers add column if not exists residence_postal_code text;

-- Recruiting-only context must survive cross-device reopen without pretending browser state is production history.
alter table recruiting_leads add column if not exists application_id uuid references applications(application_id) on delete set null;
alter table recruiting_leads add column if not exists metadata jsonb not null default '{}'::jsonb;
create index if not exists recruiting_leads_application_idx on recruiting_leads(carrier_id, application_id);

-- Search indexes for carrier-scoped identity candidate lookup.
create index if not exists drivers_carrier_name_search_idx
  on drivers(home_carrier_id, lower(legal_last_name), lower(legal_first_name));
create index if not exists drivers_carrier_dob_idx
  on drivers(home_carrier_id, date_of_birth) where date_of_birth is not null;
create index if not exists drivers_carrier_email_search_idx
  on drivers(home_carrier_id, lower(email)) where email is not null;
create index if not exists drivers_carrier_phone_search_idx
  on drivers(home_carrier_id, right(regexp_replace(coalesce(phone,''),'[^0-9]','','g'),10)) where phone is not null;
create index if not exists drivers_carrier_cdl_search_idx
  on drivers(home_carrier_id, upper(cdl_state), upper(regexp_replace(coalesce(cdl_number,''),'[^A-Za-z0-9]','','g')))
  where cdl_number is not null;
create index if not exists application_versions_latest_idx
  on application_versions(application_id, version_number desc);
create index if not exists applications_carrier_updated_idx
  on applications(carrier_id, updated_at desc, application_id desc);

-- Controlled canonical DOB parser. Empty DOB is optional; non-empty DOB must be a real ISO calendar date.
-- SQLSTATE 22023 gives PostgREST/domain callers a controlled invalid-parameter failure instead of an uncontrolled date cast.
create or replace function scv_parse_canonical_optional_dob(p_value text)
returns date
language plpgsql immutable
as $$
declare
  v_value text := nullif(trim(coalesce(p_value,'')),'');
  v_date date;
begin
  if v_value is null then return null; end if;
  if v_value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'INVALID_DOB: expected YYYY-MM-DD' using errcode='22023';
  end if;
  begin
    v_date := v_value::date;
  exception when others then
    raise exception 'INVALID_DOB: invalid calendar date' using errcode='22023';
  end;
  if v_date::text <> v_value then
    raise exception 'INVALID_DOB: expected canonical YYYY-MM-DD' using errcode='22023';
  end if;
  return v_date;
end;
$$;

-- Full-population, carrier-scoped identity candidate search. The UI/server no longer downloads 500 Drivers
-- and performs per-Driver Application/Version requests. Weak matches are candidates only; they are never auto-merged.
create or replace function search_driver_identity_candidates_scale_safe(
  p_carrier_id text,
  p_first_name text default '',
  p_last_name text default '',
  p_phone text default '',
  p_email text default '',
  p_dob text default '',
  p_city text default '',
  p_state text default '',
  p_cdl_state text default '',
  p_cdl_number text default '',
  p_limit integer default 20
) returns table(
  driver_id text,
  legal_first_name text,
  legal_last_name text,
  phone_masked text,
  email_masked text,
  cdl_state text,
  cdl_masked text,
  lifecycle_status text,
  open_application_id uuid,
  open_application_status text,
  score integer,
  reasons text[]
)
language sql stable
as $$
with carrier_scope as (
  select c.tenant_id from carriers c where c.carrier_id=p_carrier_id and c.status='ACTIVE'
), prefiltered as (
  select d.*
  from drivers d, carrier_scope cs
  where d.tenant_id=cs.tenant_id
    and d.home_carrier_id=p_carrier_id
    and (
      (nullif(trim(p_cdl_number),'') is not null and nullif(trim(p_cdl_state),'') is not null
       and upper(coalesce(d.cdl_state,''))=upper(trim(p_cdl_state))
       and upper(regexp_replace(coalesce(d.cdl_number,''),'[^A-Za-z0-9]','','g'))=upper(regexp_replace(p_cdl_number,'[^A-Za-z0-9]','','g')))
      or (nullif(regexp_replace(p_phone,'[^0-9]','','g'),'') is not null
          and right(regexp_replace(coalesce(d.phone,''),'[^0-9]','','g'),10)=right(regexp_replace(p_phone,'[^0-9]','','g'),10))
      or (nullif(trim(p_email),'') is not null and lower(trim(coalesce(d.email,'')))=lower(trim(p_email)))
      or (nullif(trim(p_first_name),'') is not null and nullif(trim(p_last_name),'') is not null
          and lower(trim(coalesce(d.legal_first_name,'')))=lower(trim(p_first_name))
          and lower(trim(coalesce(d.legal_last_name,'')))=lower(trim(p_last_name)))
      or (nullif(trim(p_last_name),'') is not null and lower(trim(coalesce(d.legal_last_name,'')))=lower(trim(p_last_name)))
      or (nullif(trim(p_dob),'') is not null and d.date_of_birth = scv_parse_canonical_optional_dob(p_dob))
    )
), open_apps as (
  select distinct on (a.driver_id) a.driver_id,a.application_id,a.status
  from applications a
  where a.carrier_id=p_carrier_id
    and a.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW')
  order by a.driver_id,a.created_at desc,a.application_id desc
), latest_apps as (
  select distinct on (a.driver_id) a.driver_id,a.application_id,a.current_version
  from applications a
  where a.carrier_id=p_carrier_id
  order by a.driver_id,a.created_at desc,a.application_id desc
), latest_payloads as (
  select la.driver_id,av.payload
  from latest_apps la
  left join application_versions av
    on av.application_id=la.application_id and av.version_number=la.current_version
), enriched as (
  select d.*,oa.application_id as open_application_id,oa.status as open_application_status,lp.payload as latest_payload
  from prefiltered d
  left join open_apps oa on oa.driver_id=d.driver_id
  left join latest_payloads lp on lp.driver_id=d.driver_id
), scored as (
  select e.*,
    (case when nullif(trim(p_cdl_number),'') is not null and nullif(trim(p_cdl_state),'') is not null
       and upper(coalesce(e.cdl_state,''))=upper(trim(p_cdl_state))
       and upper(regexp_replace(coalesce(e.cdl_number,''),'[^A-Za-z0-9]','','g'))=upper(regexp_replace(p_cdl_number,'[^A-Za-z0-9]','','g')) then 100 else 0 end
     + case when nullif(regexp_replace(p_phone,'[^0-9]','','g'),'') is not null
       and right(regexp_replace(coalesce(e.phone,''),'[^0-9]','','g'),10)=right(regexp_replace(p_phone,'[^0-9]','','g'),10) then 40 else 0 end
     + case when nullif(trim(p_email),'') is not null and lower(trim(coalesce(e.email,'')))=lower(trim(p_email)) then 40 else 0 end
     + case when nullif(trim(p_first_name),'') is not null and nullif(trim(p_last_name),'') is not null
       and lower(trim(coalesce(e.legal_first_name,'')))=lower(trim(p_first_name))
       and lower(trim(coalesce(e.legal_last_name,'')))=lower(trim(p_last_name)) then 20 else 0 end
     + case when nullif(trim(p_dob),'') is not null and p_dob ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       and coalesce(e.date_of_birth::text,e.latest_payload->'fields'->>'dob','')=p_dob then 30 else 0 end
     + case when nullif(trim(p_city),'') is not null and nullif(trim(p_state),'') is not null
       and lower(trim(coalesce(e.residence_city,e.latest_payload->'fields'->>'city','')))=lower(trim(p_city))
       and upper(trim(coalesce(e.residence_state,e.latest_payload->'fields'->>'state','')))=upper(trim(p_state)) then 8 else 0 end
    )::integer as match_score,
    array_remove(array[
      case when nullif(trim(p_cdl_number),'') is not null and nullif(trim(p_cdl_state),'') is not null
       and upper(coalesce(e.cdl_state,''))=upper(trim(p_cdl_state))
       and upper(regexp_replace(coalesce(e.cdl_number,''),'[^A-Za-z0-9]','','g'))=upper(regexp_replace(p_cdl_number,'[^A-Za-z0-9]','','g')) then 'CDL state + number exact' end,
      case when nullif(regexp_replace(p_phone,'[^0-9]','','g'),'') is not null
       and right(regexp_replace(coalesce(e.phone,''),'[^0-9]','','g'),10)=right(regexp_replace(p_phone,'[^0-9]','','g'),10) then 'Phone exact' end,
      case when nullif(trim(p_email),'') is not null and lower(trim(coalesce(e.email,'')))=lower(trim(p_email)) then 'Email exact' end,
      case when nullif(trim(p_first_name),'') is not null and nullif(trim(p_last_name),'') is not null
       and lower(trim(coalesce(e.legal_first_name,'')))=lower(trim(p_first_name))
       and lower(trim(coalesce(e.legal_last_name,'')))=lower(trim(p_last_name)) then 'Legal name exact' end,
      case when nullif(trim(p_dob),'') is not null and p_dob ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       and coalesce(e.date_of_birth::text,e.latest_payload->'fields'->>'dob','')=p_dob then 'DOB exact' end,
      case when nullif(trim(p_city),'') is not null and nullif(trim(p_state),'') is not null
       and lower(trim(coalesce(e.residence_city,e.latest_payload->'fields'->>'city','')))=lower(trim(p_city))
       and upper(trim(coalesce(e.residence_state,e.latest_payload->'fields'->>'state','')))=upper(trim(p_state)) then 'City/state match' end
    ],null)::text[] as match_reasons
  from enriched e
)
select s.driver_id,s.legal_first_name,s.legal_last_name,
  case when nullif(regexp_replace(coalesce(s.phone,''),'[^0-9]','','g'),'') is null then '' else '***-***-'||right(regexp_replace(s.phone,'[^0-9]','','g'),4) end,
  case when position('@' in coalesce(s.email,''))>1 then left(s.email,1)||'***@'||split_part(s.email,'@',2) else case when coalesce(s.email,'')='' then '' else '***' end end,
  s.cdl_state,
  case when coalesce(s.cdl_number,'')='' then '' else '***'||right(regexp_replace(s.cdl_number,'[[:space:]]','','g'),4) end,
  s.lifecycle_status,s.open_application_id,s.open_application_status,
  least(100,s.match_score),s.match_reasons
from scored s
where s.match_score >= 20
order by s.match_score desc, s.driver_id
limit greatest(1,least(coalesce(p_limit,20),50));
$$;

-- Joined, paginated canonical application queue. One RPC page replaces the 1 + 3N envelope list hydration.
create or replace function list_application_work_queue(
  p_carrier_id text,
  p_page integer default 1,
  p_page_size integer default 100
) returns table(
  application_id uuid,
  tenant_id text,
  carrier_id text,
  driver_id text,
  status text,
  current_version integer,
  created_at timestamptz,
  updated_at timestamptz,
  legal_first_name text,
  legal_last_name text,
  phone text,
  email text,
  cdl_number text,
  cdl_state text,
  carrier_legal_name text,
  carrier_dba_name text,
  carrier_timezone text,
  payload jsonb,
  readiness_state jsonb,
  completeness_percent integer,
  missing_requirements jsonb,
  total_count bigint
)
language sql stable
as $$
select a.application_id,a.tenant_id,a.carrier_id,a.driver_id,a.status,a.current_version,a.created_at,a.updated_at,
       d.legal_first_name,d.legal_last_name,d.phone,d.email,d.cdl_number,d.cdl_state,
       c.legal_name,c.dba_name,c.timezone,
       coalesce(v.payload,'{}'::jsonb),coalesce(a.readiness_state,'{}'::jsonb),a.completeness_percent,coalesce(a.missing_requirements,'[]'::jsonb),
       count(*) over() as total_count
from applications a
join drivers d on d.driver_id=a.driver_id and d.tenant_id=a.tenant_id
join carriers c on c.carrier_id=a.carrier_id and c.tenant_id=a.tenant_id
left join application_versions v
  on v.application_id=a.application_id and v.version_number=a.current_version
where a.carrier_id=p_carrier_id
order by a.updated_at desc,a.application_id desc
limit greatest(1,least(coalesce(p_page_size,100),250))
offset ((greatest(coalesce(p_page,1),1)-1) * greatest(1,least(coalesce(p_page_size,100),250)));
$$;

-- Helper keeps recruiting context and human identity disposition auditable in the same DB transaction.
create or replace function scv_record_recruiting_resolution(
  p_tenant_id text,
  p_carrier_id text,
  p_driver_id text,
  p_application_id uuid,
  p_actor_id text,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
  p_source text,
  p_recruiter text,
  p_campaign text,
  p_referral_by text,
  p_referral_code text,
  p_screening jsonb,
  p_identity_disposition text,
  p_candidate_summary jsonb
) returns void
language plpgsql
as $$
declare
  v_lead_id text := 'LEAD-'||replace(p_application_id::text,'-','');
begin
  insert into recruiting_leads(lead_id,tenant_id,carrier_id,driver_id,application_id,display_name,phone,email,stage,progress,next_action,source,metadata,updated_at)
  values(v_lead_id,p_tenant_id,p_carrier_id,p_driver_id,p_application_id,trim(coalesce(p_first_name,'')||' '||coalesce(p_last_name,'')),nullif(trim(p_phone),''),nullif(trim(p_email),''),'APPLICATION',0,'Complete canonical Driver Application',coalesce(nullif(trim(p_source),''),'RECRUITING'),
    jsonb_build_object('recruiter',coalesce(p_recruiter,''),'campaign',coalesce(p_campaign,''),'referralBy',coalesce(p_referral_by,''),'referralCode',coalesce(p_referral_code,''),'screening',coalesce(p_screening,'{}'::jsonb)),now())
  on conflict (lead_id) do update set
    driver_id=excluded.driver_id,application_id=excluded.application_id,display_name=excluded.display_name,phone=excluded.phone,email=excluded.email,
    stage=excluded.stage,next_action=excluded.next_action,source=excluded.source,metadata=excluded.metadata,updated_at=now();

  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(p_tenant_id,p_carrier_id,'DRIVER',p_driver_id,'DRIVER_IDENTITY_DISPOSITION',coalesce(nullif(p_identity_disposition,''),'CLEAR'),
    jsonb_build_object('actor_id',p_actor_id,'application_id',p_application_id,'disposition',coalesce(nullif(p_identity_disposition,''),'CLEAR'),'candidates',coalesce(p_candidate_summary,'[]'::jsonb),'source',coalesce(p_source,'RECRUITING')));
end;
$$;

-- Scale-safe normal resolver. It repeats candidate discovery inside PostgreSQL so a caller cannot bypass
-- human weak-signal resolution by skipping the UI search. It also acquires the open-cycle lock BEFORE check/create.
create or replace function resolve_driver_application_atomic_v2(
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
  p_actor_id text,
  p_dob text default '',
  p_address text default '',
  p_city text default '',
  p_state text default '',
  p_zip text default '',
  p_recruiter text default '',
  p_campaign text default '',
  p_referral_by text default '',
  p_referral_code text default '',
  p_screening jsonb default '{}'::jsonb,
  p_identity_disposition text default 'CLEAR'
) returns table(driver_id text, application_id uuid, created_driver boolean, created_application boolean)
language plpgsql
as $$
declare
  v_tenant text; v_driver text; v_app uuid; v_identity text; v_existing_count integer;
  v_created_driver boolean := false; v_created_app boolean := false; v_initial_payload jsonb;
  v_candidate_summary jsonb := '[]'::jsonb; v_candidate_count integer := 0;
begin
  if coalesce(trim(p_idempotency_key),'')='' then raise exception 'idempotency key is required' using errcode='22023'; end if;
  if coalesce(trim(p_first_name),'')='' or coalesce(trim(p_last_name),'')='' then raise exception 'legal first and last name are required' using errcode='22023'; end if;
  select tenant_id into v_tenant from carriers where carrier_id=p_carrier_id and status='ACTIVE';
  if v_tenant is null then raise exception 'carrier not found or inactive' using errcode='P0002'; end if;

  perform pg_advisory_xact_lock(hashtextextended('scv-resolve-request:'||p_carrier_id||':'||p_idempotency_key,0));
  select r.driver_id,r.application_id into v_driver,v_app from application_resolve_requests r where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;
  if v_driver is not null then return query select v_driver,v_app,false,false; return; end if;

  select count(*),coalesce(jsonb_agg(jsonb_build_object('driverId',s.driver_id,'score',s.score,'reasons',s.reasons)),'[]'::jsonb)
    into v_candidate_count,v_candidate_summary
  from search_driver_identity_candidates_scale_safe(p_carrier_id,p_first_name,p_last_name,p_phone,p_email,p_dob,p_city,p_state,p_cdl_state,p_cdl_number,20) s;

  if upper(coalesce(p_identity_disposition,'CLEAR')) in ('CLEAR','NEEDS_REVIEW') and v_candidate_count>0 then
    raise exception 'Possible existing Driver Master requires human Same Driver / Different Person resolution' using errcode='P0003';
  end if;

  if coalesce(trim(p_cdl_state),'')<>'' and coalesce(trim(p_cdl_number),'')<>'' then
    v_identity := upper(trim(p_cdl_state))||':'||regexp_replace(upper(p_cdl_number),'[^A-Z0-9]','','g');
    perform pg_advisory_xact_lock(hashtextextended('scv-cdl:'||p_carrier_id||':'||v_identity,0));
    select k.driver_id into v_driver from driver_identity_keys k where k.carrier_id=p_carrier_id and k.identity_type='CDL' and k.identity_value=v_identity;
    if v_driver is null then
      select count(*),min(d.driver_id) into v_existing_count,v_driver from drivers d
      where d.home_carrier_id=p_carrier_id and upper(coalesce(d.cdl_state,''))=upper(trim(p_cdl_state))
        and regexp_replace(upper(coalesce(d.cdl_number,'')),'[^A-Z0-9]','','g')=regexp_replace(upper(p_cdl_number),'[^A-Z0-9]','','g');
      if v_existing_count>1 then raise exception 'Ambiguous CDL identity requires human resolution' using errcode='P0003'; end if;
    end if;
    if v_driver is not null and upper(coalesce(p_identity_disposition,''))='DIFFERENT_PERSON' then
      raise exception 'Strong CDL identity conflicts with Different Person disposition; explicit data-conflict review required' using errcode='P0003';
    end if;
  else
    v_driver := null;
  end if;

  if v_driver is null then
    v_driver := 'DRV-'||upper(substr(encode(gen_random_bytes(10),'hex'),1,20));
    insert into drivers(driver_id,tenant_id,home_carrier_id,legal_first_name,legal_last_name,phone,email,cdl_number,cdl_state,lifecycle_status,date_of_birth,residence_address,residence_city,residence_state,residence_postal_code)
    values(v_driver,v_tenant,p_carrier_id,trim(p_first_name),trim(p_last_name),nullif(trim(p_phone),''),nullif(trim(p_email),''),nullif(trim(p_cdl_number),''),nullif(upper(trim(p_cdl_state)),''),'APPLICANT',
      scv_parse_canonical_optional_dob(p_dob),nullif(trim(p_address),''),nullif(trim(p_city),''),nullif(upper(trim(p_state)),''),nullif(trim(p_zip),''));
    v_created_driver := true;
  else
    update drivers set
      date_of_birth=coalesce(date_of_birth,scv_parse_canonical_optional_dob(p_dob)),
      residence_address=coalesce(residence_address,nullif(trim(p_address),'')),residence_city=coalesce(residence_city,nullif(trim(p_city),'')),
      residence_state=coalesce(residence_state,nullif(upper(trim(p_state)),'')),residence_postal_code=coalesce(residence_postal_code,nullif(trim(p_zip),'')),updated_at=now()
    where drivers.driver_id=v_driver and drivers.home_carrier_id=p_carrier_id;
  end if;

  if v_identity is not null then
    insert into driver_identity_keys(tenant_id,carrier_id,driver_id,identity_type,identity_value)
    values(v_tenant,p_carrier_id,v_driver,'CDL',v_identity) on conflict (carrier_id,identity_type,identity_value) do nothing;
    select k.driver_id into v_driver from driver_identity_keys k where k.carrier_id=p_carrier_id and k.identity_type='CDL' and k.identity_value=v_identity;
  end if;

  -- Required Correction-D ordering: both resolver paths take the SAME lock before open-cycle check/create.
  perform pg_advisory_xact_lock(hashtextextended('scv-open-app:'||p_carrier_id||':'||v_driver,0));
  select count(*),min(a.application_id) into v_existing_count,v_app from applications a
   where a.carrier_id=p_carrier_id and a.driver_id=v_driver
     and a.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW');
  if v_existing_count>1 then raise exception 'Multiple open application cycles require data repair' using errcode='P0003'; end if;

  if v_app is null then
    insert into applications(tenant_id,carrier_id,driver_id,status,current_version,completeness_percent,completeness_complete,missing_requirements,readiness_state)
    values(v_tenant,p_carrier_id,v_driver,'DRAFT',1,0,false,'[]'::jsonb,'{}'::jsonb) returning applications.application_id into v_app;
    v_created_app := true;
    v_initial_payload := jsonb_build_object(
      'driverId',v_driver,'applicationId',v_app::text,'lastSection','cdl-capture','completed',jsonb_build_array(),'submitted',false,'signedName','','signedAt','',
      'fields',jsonb_build_object('firstName',trim(p_first_name),'lastName',trim(p_last_name),'phone',coalesce(p_phone,''),'email',coalesce(p_email,''),'dob',coalesce(p_dob,''),'address',coalesce(p_address,''),'city',coalesce(p_city,''),'state',coalesce(p_state,''),'zip',coalesce(p_zip,''),'cdlNumber',coalesce(p_cdl_number,''),'cdlState',coalesce(p_cdl_state,''),'position',coalesce(p_position,''),'terminal',coalesce(p_terminal,'')),
      'residences',jsonb_build_array(),'employers',jsonb_build_array(),'accidents',jsonb_build_array(),'violations',jsonb_build_array(),'documents',jsonb_build_array(),'evidence',jsonb_build_array());
    insert into application_versions(application_id,version_number,payload,created_by) values(v_app,1,v_initial_payload,p_actor_id);
    insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
      values(v_tenant,p_carrier_id,'APPLICATION',v_app::text,case when v_created_driver then 'APPLICATION_CREATED' else 'APPLICATION_CREATED_STRONG_IDENTITY_REUSED' end,'DRAFT',jsonb_build_object('driver_id',v_driver,'identity_reused',not v_created_driver,'source',coalesce(p_source,'RECRUITING')));
  end if;

  perform scv_record_recruiting_resolution(v_tenant,p_carrier_id,v_driver,v_app,p_actor_id,p_first_name,p_last_name,p_phone,p_email,p_source,p_recruiter,p_campaign,p_referral_by,p_referral_code,p_screening,
    case when not v_created_driver and v_identity is not null then 'SAME_DRIVER' else upper(coalesce(nullif(p_identity_disposition,''),'CLEAR')) end,v_candidate_summary);

  insert into application_resolve_requests(tenant_id,carrier_id,idempotency_key,driver_id,application_id,actor_id)
  values(v_tenant,p_carrier_id,p_idempotency_key,v_driver,v_app,p_actor_id) on conflict (carrier_id,idempotency_key) do nothing;
  select r.driver_id,r.application_id into v_driver,v_app from application_resolve_requests r where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;
  return query select v_driver,v_app,v_created_driver,v_created_app;
end;
$$;

-- Explicit human SAME_DRIVER resolver with the same early open-cycle lock and auditable disposition.
create or replace function resolve_existing_driver_application_atomic_v2(
  p_carrier_id text,
  p_driver_id text,
  p_idempotency_key text,
  p_position text,
  p_terminal text,
  p_source text,
  p_actor_id text,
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
) returns table(driver_id text, application_id uuid, created_driver boolean, created_application boolean)
language plpgsql
as $$
declare
  v_tenant text; v_driver text; v_app uuid; v_existing_count integer; v_created_app boolean := false; v_initial_payload jsonb; d drivers%rowtype;
  v_candidate_summary jsonb := '[]'::jsonb; v_selected_candidate boolean := false;
begin
  if coalesce(trim(p_idempotency_key),'')='' then raise exception 'idempotency key is required' using errcode='22023'; end if;
  if coalesce(trim(p_driver_id),'')='' then raise exception 'driver id is required' using errcode='22023'; end if;
  select tenant_id into v_tenant from carriers where carrier_id=p_carrier_id and status='ACTIVE';
  if v_tenant is null then raise exception 'carrier not found or inactive' using errcode='P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('scv-resolve-request:'||p_carrier_id||':'||p_idempotency_key,0));
  select r.driver_id,r.application_id into v_driver,v_app from application_resolve_requests r where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;
  if v_driver is not null then return query select v_driver,v_app,false,false; return; end if;

  select * into d from drivers where drivers.driver_id=p_driver_id and drivers.tenant_id=v_tenant and drivers.home_carrier_id=p_carrier_id for update;
  if not found then raise exception 'Selected Driver is not available in this authorized carrier scope' using errcode='P0002'; end if;
  v_driver := d.driver_id;

  select coalesce(jsonb_agg(jsonb_build_object('driverId',s.driver_id,'score',s.score,'reasons',s.reasons)),'[]'::jsonb),
         coalesce(bool_or(s.driver_id=p_driver_id),false)
    into v_candidate_summary,v_selected_candidate
  from search_driver_identity_candidates_scale_safe(p_carrier_id,p_first_name,p_last_name,p_phone,p_email,p_dob,p_city,p_state,p_cdl_state,p_cdl_number,20) s;
  if not v_selected_candidate then
    raise exception 'Selected Same Driver is not among current authoritative identity candidates' using errcode='P0003';
  end if;

  update drivers set
    date_of_birth=coalesce(date_of_birth,scv_parse_canonical_optional_dob(p_dob)),
    residence_address=coalesce(residence_address,nullif(trim(p_address),'')),residence_city=coalesce(residence_city,nullif(trim(p_city),'')),
    residence_state=coalesce(residence_state,nullif(upper(trim(p_state)),'')),residence_postal_code=coalesce(residence_postal_code,nullif(trim(p_zip),'')),updated_at=now()
  where drivers.driver_id=v_driver;

  perform pg_advisory_xact_lock(hashtextextended('scv-open-app:'||p_carrier_id||':'||v_driver,0));
  select count(*),min(a.application_id) into v_existing_count,v_app from applications a where a.carrier_id=p_carrier_id and a.driver_id=v_driver
    and a.status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW');
  if v_existing_count>1 then raise exception 'Multiple open application cycles require data repair' using errcode='P0003'; end if;

  if v_app is null then
    insert into applications(tenant_id,carrier_id,driver_id,status,current_version,completeness_percent,completeness_complete,missing_requirements,readiness_state)
      values(v_tenant,p_carrier_id,v_driver,'DRAFT',1,0,false,'[]'::jsonb,'{}'::jsonb) returning applications.application_id into v_app;
    v_created_app := true;
    v_initial_payload := jsonb_build_object('driverId',v_driver,'applicationId',v_app::text,'lastSection','cdl-capture','completed',jsonb_build_array(),'submitted',false,'signedName','','signedAt','',
      'fields',jsonb_build_object('firstName',coalesce(nullif(trim(p_first_name),''),d.legal_first_name,''),'lastName',coalesce(nullif(trim(p_last_name),''),d.legal_last_name,''),'phone',coalesce(nullif(trim(p_phone),''),d.phone,''),'email',coalesce(nullif(trim(p_email),''),d.email,''),'dob',coalesce(p_dob,''),'address',coalesce(p_address,''),'city',coalesce(p_city,''),'state',coalesce(p_state,''),'zip',coalesce(p_zip,''),'cdlNumber',coalesce(d.cdl_number,''),'cdlState',coalesce(d.cdl_state,''),'position',coalesce(p_position,''),'terminal',coalesce(p_terminal,'')),
      'residences',jsonb_build_array(),'employers',jsonb_build_array(),'accidents',jsonb_build_array(),'violations',jsonb_build_array(),'documents',jsonb_build_array(),'evidence',jsonb_build_array());
    insert into application_versions(application_id,version_number,payload,created_by) values(v_app,1,v_initial_payload,p_actor_id);
  end if;

  perform scv_record_recruiting_resolution(v_tenant,p_carrier_id,v_driver,v_app,p_actor_id,coalesce(nullif(trim(p_first_name),''),d.legal_first_name,''),coalesce(nullif(trim(p_last_name),''),d.legal_last_name,''),coalesce(nullif(trim(p_phone),''),d.phone,''),coalesce(nullif(trim(p_email),''),d.email,''),p_source,p_recruiter,p_campaign,p_referral_by,p_referral_code,p_screening,'SAME_DRIVER',v_candidate_summary);

  insert into application_resolve_requests(tenant_id,carrier_id,idempotency_key,driver_id,application_id,actor_id)
    values(v_tenant,p_carrier_id,p_idempotency_key,v_driver,v_app,p_actor_id) on conflict (carrier_id,idempotency_key) do nothing;
  select r.driver_id,r.application_id into v_driver,v_app from application_resolve_requests r where r.carrier_id=p_carrier_id and r.idempotency_key=p_idempotency_key;
  return query select v_driver,v_app,false,v_created_app;
end;
$$;
