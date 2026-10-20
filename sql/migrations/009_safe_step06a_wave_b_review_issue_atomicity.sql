-- SafetyCoreV SAFE-STEP 06 / 06A WAVE-B
-- Atomic recruiter review-issue resolution against the exact current Application revision.
-- Additive only: preserves 007 v1 function for prior callers while Wave-B server uses v2.

create or replace function update_application_review_issue_v2(
  p_carrier_id text,
  p_hiring_cycle_id uuid,
  p_application_id uuid,
  p_application_review_issue_id uuid,
  p_reviewed_version integer,
  p_status text,
  p_actor_id text,
  p_detail text default null
) returns setof application_review_issues language plpgsql as $$
declare
  a applications%rowtype;
  i application_review_issues%rowtype;
begin
  if p_reviewed_version is null or p_reviewed_version < 1 then
    raise exception 'Reviewed Application revision is required' using errcode='22023';
  end if;
  if p_status not in ('PASS','MISSING','CONFLICT','NEEDS_DRIVER','NEEDS_SAFETY','SOURCE_PENDING','RESOLVED') then
    raise exception 'Invalid application review issue status' using errcode='22023';
  end if;

  -- Lock the Application first so the reviewed revision cannot change between validation and issue update.
  select * into a
    from applications
   where application_id=p_application_id
     and carrier_id=p_carrier_id
   for update;
  if not found then
    raise exception 'Application/carrier binding mismatch' using errcode='42501';
  end if;
  if a.current_version<>p_reviewed_version then
    raise exception 'Recruiter must review the current canonical Application revision before resolving this issue' using errcode='40001';
  end if;

  select * into i
    from application_review_issues
   where application_review_issue_id=p_application_review_issue_id
   for update;
  if not found then
    raise exception 'Application review issue not found' using errcode='P0002';
  end if;
  if i.carrier_id<>p_carrier_id or i.hiring_cycle_id<>p_hiring_cycle_id or i.application_id<>p_application_id then
    raise exception 'Application review issue binding mismatch' using errcode='42501';
  end if;

  update application_review_issues
     set status=p_status,
         detail=coalesce(nullif(trim(p_detail),''),detail),
         resolved_by=case when p_status in ('PASS','RESOLVED') then p_actor_id else null end,
         resolved_at=case when p_status in ('PASS','RESOLVED') then now() else null end,
         updated_at=now()
   where application_review_issue_id=p_application_review_issue_id;

  insert into workflow_events(tenant_id,carrier_id,entity_type,entity_id,event_type,event_status,details)
  values(i.tenant_id,i.carrier_id,'APPLICATION',i.application_id::text,'APPLICATION_REVIEW_ISSUE_UPDATED',p_status,
    jsonb_build_object(
      'actor_id',p_actor_id,
      'issue_id',i.application_review_issue_id,
      'issue_code',i.issue_code,
      'prior_status',i.status,
      'reviewed_revision',p_reviewed_version,
      'hiring_cycle_id',p_hiring_cycle_id,
      'application_id',p_application_id
    ));

  return query
    select * from application_review_issues
     where application_review_issue_id=p_application_review_issue_id;
end; $$;
