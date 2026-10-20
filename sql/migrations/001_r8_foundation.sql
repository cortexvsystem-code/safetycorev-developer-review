-- SafetyCoreV R8 PostgreSQL foundation
-- Idempotent where practical. Run in a dedicated SafetyCoreV database/schema.

create extension if not exists pgcrypto;

create table if not exists tenants (
  tenant_id text primary key,
  tenant_name text not null,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists carriers (
  carrier_id text primary key,
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  legal_name text not null,
  dba_name text,
  usdot_number text,
  mc_number text,
  status text not null default 'ACTIVE',
  timezone text not null default 'America/Chicago',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists carriers_usdot_uq on carriers(usdot_number) where usdot_number is not null;

create table if not exists platform_users (
  user_id text primary key,
  firebase_uid text unique,
  email text,
  display_name text,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists carrier_memberships (
  membership_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  user_id text not null references platform_users(user_id) on delete cascade,
  role_code text not null,
  permissions jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  unique(user_id, carrier_id, role_code)
);

create table if not exists drivers (
  driver_id text primary key,
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  home_carrier_id text references carriers(carrier_id),
  legal_first_name text,
  legal_middle_name text,
  legal_last_name text,
  preferred_name text,
  phone text,
  email text,
  cdl_number text,
  cdl_state text,
  lifecycle_status text not null default 'LEAD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists drivers_tenant_carrier_idx on drivers(tenant_id, home_carrier_id);

create table if not exists driver_employment_episodes (
  employment_episode_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  episode_number integer not null default 1,
  start_date date,
  end_date date,
  position_title text,
  separation_reason text,
  rehire_eligible boolean,
  status text not null default 'PENDING',
  created_at timestamptz not null default now(),
  unique(carrier_id, driver_id, episode_number)
);

create table if not exists recruiting_leads (
  lead_id text primary key,
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text references drivers(driver_id),
  display_name text not null,
  phone text,
  email text,
  stage text not null default 'LEAD',
  progress integer not null default 0 check (progress between 0 and 100),
  owner_user_id text references platform_users(user_id),
  next_action text,
  next_action_at timestamptz,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists recruiting_leads_carrier_stage_idx on recruiting_leads(carrier_id, stage);

create table if not exists applications (
  application_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  status text not null default 'DRAFT',
  current_version integer not null default 1,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists application_versions (
  application_version_id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(application_id) on delete cascade,
  version_number integer not null,
  payload jsonb not null,
  content_hash text,
  created_by text,
  created_at timestamptz not null default now(),
  unique(application_id, version_number)
);

create table if not exists workflow_events (
  workflow_event_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  event_type text not null,
  event_status text,
  owner_user_id text references platform_users(user_id),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists workflow_events_entity_idx on workflow_events(tenant_id, carrier_id, entity_type, entity_id, created_at desc);

create table if not exists notes (
  note_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  visibility text not null default 'INTERNAL',
  note_type text not null default 'NOTE',
  body text not null,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists tasks (
  task_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  title text not null,
  status text not null default 'OPEN',
  priority text not null default 'NORMAL',
  owner_user_id text references platform_users(user_id),
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists conditional_offers (
  offer_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text references drivers(driver_id),
  recruiting_lead_id text references recruiting_leads(lead_id),
  status text not null default 'DRAFT',
  current_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists conditional_offer_versions (
  offer_version_id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references conditional_offers(offer_id) on delete cascade,
  version_number integer not null,
  terms jsonb not null,
  generated_at timestamptz not null default now(),
  sent_at timestamptz,
  signed_at timestamptz,
  signature_metadata jsonb,
  unique(offer_id, version_number)
);

create table if not exists referrals (
  referral_id text primary key,
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  referrer_driver_id text references drivers(driver_id),
  referred_driver_id text references drivers(driver_id),
  active_date date,
  status text not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table if not exists referral_milestones (
  referral_milestone_id uuid primary key default gen_random_uuid(),
  referral_id text not null references referrals(referral_id) on delete cascade,
  milestone_days integer not null,
  amount_cents integer not null,
  eligibility_date date,
  status text not null default 'PENDING',
  approved_at timestamptz,
  paid_at timestamptz,
  unique(referral_id, milestone_days)
);

create table if not exists training_program_versions (
  training_program_version_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  version_number integer not null,
  program_name text not null,
  configuration jsonb not null,
  published_at timestamptz not null default now(),
  unique(carrier_id, version_number)
);

create table if not exists training_enrollments (
  training_enrollment_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  training_program_version_id uuid references training_program_versions(training_program_version_id),
  instructor_user_id text references platform_users(user_id),
  status text not null default 'IN_TRAINING',
  progress integer not null default 0 check (progress between 0 and 100),
  started_on date,
  target_completion_on date,
  completed_at timestamptz,
  unique(carrier_id, driver_id, training_program_version_id)
);

create table if not exists training_evaluations (
  training_evaluation_id uuid primary key default gen_random_uuid(),
  training_enrollment_id uuid not null references training_enrollments(training_enrollment_id) on delete cascade,
  competency_code text not null,
  score integer check (score between 0 and 100),
  status text not null default 'OPEN',
  notes text,
  evaluated_by text references platform_users(user_id),
  evaluated_at timestamptz not null default now()
);

create table if not exists tractors (
  tractor_id text primary key,
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  unit_number text not null,
  vin text,
  status text not null default 'ACTIVE',
  unique(carrier_id, unit_number)
);

create table if not exists trailers (
  trailer_id text primary key,
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  unit_number text not null,
  vin text,
  status text not null default 'ACTIVE',
  unique(carrier_id, unit_number)
);

create table if not exists roadside_inspections (
  inspection_id text primary key,
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text references drivers(driver_id),
  tractor_id text references tractors(tractor_id),
  trailer_id text references trailers(trailer_id),
  inspection_date date not null,
  inspection_level text,
  state_code text,
  status text not null default 'REVIEW',
  out_of_service boolean not null default false,
  source_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists roadside_violations (
  roadside_violation_id uuid primary key default gen_random_uuid(),
  inspection_id text not null references roadside_inspections(inspection_id) on delete cascade,
  basic_category text,
  regulation_code text,
  description text,
  out_of_service boolean not null default false,
  repair_status text,
  corrective_action_id text
);

create table if not exists audit_cases (
  audit_case_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  audit_type text not null,
  stage text not null default 'NOTICE_APPOINTMENT',
  status text not null default 'OPEN',
  appointment_at timestamptz,
  investigator_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists audit_evidence_requests (
  audit_evidence_request_id uuid primary key default gen_random_uuid(),
  audit_case_id uuid not null references audit_cases(audit_case_id) on delete cascade,
  domain text not null,
  entity_type text,
  entity_id text,
  request_text text,
  status text not null default 'REQUESTED',
  owner_user_id text references platform_users(user_id),
  due_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists documents (
  document_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  storage_provider text not null default 'FIREBASE_STORAGE',
  storage_path text not null,
  document_type text,
  original_filename text,
  mime_type text,
  content_hash text,
  status text not null default 'UPLOADED',
  created_at timestamptz not null default now()
);

create table if not exists document_versions (
  document_version_id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(document_id) on delete cascade,
  version_number integer not null,
  storage_path text not null,
  extracted_facts jsonb,
  human_corrections jsonb,
  verified_by text references platform_users(user_id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(document_id, version_number)
);

create table if not exists document_entity_links (
  document_entity_link_id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(document_id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  relationship text not null default 'EVIDENCE',
  created_at timestamptz not null default now()
);

create table if not exists immutable_audit_log (
  audit_log_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  actor_user_id text,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_value jsonb,
  after_value jsonb,
  request_id text,
  created_at timestamptz not null default now()
);
create index if not exists immutable_audit_log_entity_idx on immutable_audit_log(tenant_id, carrier_id, entity_type, entity_id, created_at desc);

-- R8 compatibility bridge. The active UI can durable-sync its current workflow payloads
-- immediately while normalized repositories are migrated one domain at a time.
create table if not exists r8_state_documents (
  state_key text primary key,
  carrier_id text references carriers(carrier_id) on delete cascade,
  domain text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists r8_state_documents_carrier_domain_idx on r8_state_documents(carrier_id, domain);
