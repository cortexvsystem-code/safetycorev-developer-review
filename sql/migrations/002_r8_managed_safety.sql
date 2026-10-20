-- SafetyCoreV R8.1 managed-safety / multi-carrier operating layer
-- Depends on 001_r8_foundation.sql.
-- Purpose: consultant carrier assignments, remote-service evidence, hard holds,
-- application/DQ requirement instances, VOE attempts, auditable rollups and safe outbox work.

create table if not exists carrier_service_assignments (
  service_assignment_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  user_id text not null references platform_users(user_id) on delete cascade,
  service_role text not null default 'SAFETY_CONSULTANT',
  priority_rank integer not null default 100,
  effective_from date not null default current_date,
  effective_to date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(carrier_id, user_id, service_role, effective_from)
);
create index if not exists carrier_service_assignments_user_active_idx
  on carrier_service_assignments(user_id, active, priority_rank);

create table if not exists managed_service_cases (
  service_case_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text references drivers(driver_id) on delete cascade,
  domain text not null,
  case_type text not null,
  title text not null,
  severity text not null default 'ATTENTION',
  priority_score integer not null default 0,
  blocker boolean not null default false,
  status text not null default 'OPEN',
  owner_user_id text references platform_users(user_id),
  due_at timestamptz,
  source_entity_type text,
  source_entity_id text,
  next_action text,
  opened_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists managed_service_cases_attention_idx
  on managed_service_cases(carrier_id, status, blocker desc, priority_score desc, due_at);
create index if not exists managed_service_cases_driver_idx
  on managed_service_cases(driver_id, status, created_at desc);

create table if not exists communication_events (
  communication_event_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text references drivers(driver_id) on delete cascade,
  service_case_id uuid references managed_service_cases(service_case_id) on delete set null,
  target_type text not null check (target_type in ('DRIVER','CARRIER','BOTH','INTERNAL')),
  channel text not null,
  direction text not null default 'OUTBOUND',
  subject text,
  body_summary text,
  delivery_status text not null default 'LOGGED',
  provider_name text,
  provider_message_id text,
  recipient_address text,
  occurred_at timestamptz not null default now(),
  created_by text references platform_users(user_id),
  evidence jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists communication_events_driver_idx
  on communication_events(carrier_id, driver_id, occurred_at desc);

create table if not exists driver_holds (
  driver_hold_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  hold_type text not null default 'SAFETY',
  reason_code text,
  reason_text text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','RELEASED','VOID')),
  source_entity_type text,
  source_entity_id text,
  placed_by text references platform_users(user_id),
  placed_at timestamptz not null default now(),
  release_requirements jsonb not null default '[]'::jsonb,
  released_by text references platform_users(user_id),
  released_at timestamptz,
  release_evidence jsonb not null default '{}'::jsonb
);
create index if not exists driver_holds_active_idx on driver_holds(carrier_id, driver_id, status);

create table if not exists application_requirement_definitions (
  application_requirement_definition_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  requirement_code text not null,
  section_code text not null,
  field_or_entity text not null,
  applicability_rule jsonb not null default '{}'::jsonb,
  satisfaction_rule jsonb not null default '{}'::jsonb,
  blocker_level text not null default 'REQUIRED',
  evidence_required boolean not null default false,
  source_required boolean not null default false,
  authority_source text,
  effective_from date not null default current_date,
  effective_to date,
  active boolean not null default true,
  unique(carrier_id, requirement_code, effective_from)
);

create table if not exists application_requirement_instances (
  application_requirement_instance_id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(application_id) on delete cascade,
  application_requirement_definition_id uuid not null references application_requirement_definitions(application_requirement_definition_id),
  applicable boolean not null default true,
  status text not null default 'MISSING',
  percent_complete integer not null default 0 check (percent_complete between 0 and 100),
  blocker boolean not null default false,
  source_entity_type text,
  source_entity_id text,
  evidence_document_id uuid references documents(document_id),
  verified_by text references platform_users(user_id),
  verified_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(application_id, application_requirement_definition_id)
);

create table if not exists paper_application_sources (
  paper_application_source_id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(application_id) on delete cascade,
  original_document_id uuid not null references documents(document_id),
  transcription_status text not null default 'PENDING',
  transcription_payload jsonb not null default '{}'::jsonb,
  transcribed_by text references platform_users(user_id),
  transcribed_at timestamptz,
  verification_status text not null default 'UNVERIFIED',
  verified_by text references platform_users(user_id),
  verified_at timestamptz,
  source_signature_method text,
  created_at timestamptz not null default now(),
  unique(application_id, original_document_id)
);

create table if not exists dq_requirement_definitions (
  dq_requirement_definition_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text references carriers(carrier_id) on delete cascade,
  requirement_code text not null,
  requirement_name text not null,
  applicability_rule jsonb not null default '{}'::jsonb,
  satisfaction_rule jsonb not null default '{}'::jsonb,
  critical boolean not null default false,
  evidence_required boolean not null default true,
  source_required boolean not null default true,
  authority_source text,
  effective_from date not null default current_date,
  effective_to date,
  active boolean not null default true,
  unique(carrier_id, requirement_code, effective_from)
);

create table if not exists dq_requirement_instances (
  dq_requirement_instance_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  employment_episode_id uuid references driver_employment_episodes(employment_episode_id) on delete set null,
  dq_requirement_definition_id uuid not null references dq_requirement_definitions(dq_requirement_definition_id),
  applicable boolean not null default true,
  status text not null default 'MISSING',
  percent_complete integer not null default 0 check (percent_complete between 0 and 100),
  critical_blocker boolean not null default false,
  source_name text,
  source_reference text,
  evidence_document_id uuid references documents(document_id),
  issue_date date,
  effective_date date,
  expiry_date date,
  reviewer_user_id text references platform_users(user_id),
  verified_at timestamptz,
  next_action text,
  updated_at timestamptz not null default now(),
  unique(driver_id, employment_episode_id, dq_requirement_definition_id)
);
create index if not exists dq_requirement_instances_attention_idx
  on dq_requirement_instances(carrier_id, status, critical_blocker desc, expiry_date);

create table if not exists voe_cases (
  voe_case_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  application_id uuid references applications(application_id) on delete cascade,
  employer_name text not null,
  employer_start_date date,
  employer_end_date date,
  applicable boolean not null default true,
  authorization_status text not null default 'PENDING',
  status text not null default 'NOT_STARTED',
  percent_complete integer not null default 0 check (percent_complete between 0 and 100),
  response_disposition text,
  discrepancy_status text,
  reviewer_user_id text references platform_users(user_id),
  reviewed_at timestamptz,
  next_action text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists voe_cases_driver_idx on voe_cases(carrier_id, driver_id, status);

create table if not exists voe_attempts (
  voe_attempt_id uuid primary key default gen_random_uuid(),
  voe_case_id uuid not null references voe_cases(voe_case_id) on delete cascade,
  attempt_number integer not null,
  method text not null,
  recipient text,
  attempted_at timestamptz not null default now(),
  delivery_status text,
  result text,
  evidence_document_id uuid references documents(document_id),
  created_by text references platform_users(user_id),
  unique(voe_case_id, attempt_number)
);

create table if not exists compliance_progress_snapshots (
  compliance_progress_snapshot_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  metric_code text not null,
  numerator numeric,
  denominator numeric,
  percent_value numeric(5,2),
  hard_block_count integer not null default 0,
  calculation_detail jsonb not null default '{}'::jsonb,
  source_freshness_at timestamptz,
  calculated_at timestamptz not null default now()
);
create index if not exists compliance_progress_snapshots_entity_idx
  on compliance_progress_snapshots(carrier_id, entity_type, entity_id, metric_code, calculated_at desc);

create table if not exists dispatch_readiness_decisions (
  dispatch_readiness_decision_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  driver_id text not null references drivers(driver_id) on delete cascade,
  employment_episode_id uuid references driver_employment_episodes(employment_episode_id) on delete set null,
  expected_dq_count integer not null default 0,
  satisfied_critical_count integer not null default 0,
  critical_blocker_count integer not null default 0,
  onboarding_evidence_complete boolean not null default false,
  active_hold_count integer not null default 0,
  decision text not null check (decision in ('READY','BLOCKED','REVIEW')),
  reasons jsonb not null default '[]'::jsonb,
  decided_by text references platform_users(user_id),
  decided_at timestamptz not null default now(),
  check (not (decision='READY' and expected_dq_count=0)),
  check (not (decision='READY' and critical_blocker_count>0)),
  check (not (decision='READY' and active_hold_count>0))
);

create table if not exists integration_outbox (
  outbox_id uuid primary key default gen_random_uuid(),
  tenant_id text not null references tenants(tenant_id) on delete cascade,
  carrier_id text not null references carriers(carrier_id) on delete cascade,
  event_type text not null,
  aggregate_type text not null,
  aggregate_id text not null,
  payload jsonb not null,
  idempotency_key text not null unique,
  status text not null default 'PENDING',
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index if not exists integration_outbox_pending_idx
  on integration_outbox(status, available_at, created_at);
