-- SafetyCoreV SAFE-STEP 06 / UX-01 / Correction-03
-- Preview/staging-only additive canonical carrier application-profile persistence.
-- DO NOT apply to Production during Correction-03.

create table if not exists carrier_application_profiles (
  carrier_id text primary key references carriers(carrier_id) on delete cascade,
  physical_address_line1 text,
  physical_address_line2 text,
  physical_city text,
  physical_state text,
  physical_postal_code text,
  mailing_same_as_physical boolean not null default true,
  mailing_address_line1 text,
  mailing_address_line2 text,
  mailing_city text,
  mailing_state text,
  mailing_postal_code text,
  phone text,
  email text,
  application_address_kind text not null default 'PHYSICAL'
    check (application_address_kind in ('PHYSICAL', 'MAILING')),
  updated_by_uid text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table carrier_application_profiles is
  'Canonical carrier-owned identity/contact profile used by Driver Employment Application surfaces. Readiness is derived server-side.';
