-- SafetyCoreV 05B.1 Correction-D runtime DB proof source.
-- EXECUTION STATUS IN THIS CHAT: BLOCKED until a configured non-production PostgreSQL/PostgREST environment is provided.
-- Run after migrations 001..006 in a disposable test tenant/carrier.

-- TEST A: 1,000+ Driver identity search. Seed at least 1,001 carrier-scoped Drivers, put the real weak-signal
-- match beyond insertion/order position 500, then assert the RPC returns it without any client scan.
-- select * from search_driver_identity_candidates_scale_safe('TEST-CARRIER','Maria','Garcia','(202-555-8600','', '1985-05-01','','TX','','',20);

-- TEST B: >250 application pagination. Seed >300 applications and assert pages are continuous, non-overlapping,
-- and total_count remains the full carrier total.
-- select * from list_application_work_queue('TEST-CARRIER',1,100);
-- select * from list_application_work_queue('TEST-CARRIER',2,100);
-- select * from list_application_work_queue('TEST-CARRIER',3,100);
-- select * from list_application_work_queue('TEST-CARRIER',4,100);

-- TEST C: concurrent open-cycle race. In two DB sessions, call resolve_driver_application_atomic_v2 or
-- resolve_existing_driver_application_atomic_v2 simultaneously for the same carrier+Driver. Exactly one open
-- application cycle must exist afterward. Both resolver paths use pg_advisory_xact_lock(hashtextextended(
-- 'scv-open-app:'||carrier||':'||driver,0)) BEFORE the open-cycle check/create sequence; migration 005 trigger
-- remains defense in depth.
-- select carrier_id,driver_id,count(*) from applications
-- where carrier_id='TEST-CARRIER' and status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW')
-- group by carrier_id,driver_id having count(*)>1;

-- TEST D: tenant/carrier isolation. An authenticated user without TEST-CARRIER membership must be rejected by
-- the HTTP/server authorization boundary before either scale RPC is invoked.
