#!/usr/bin/env bash
set -euo pipefail
: "${SCV_TEST_DATABASE_URL:?required}"
: "${SCV_TEST_CARRIER_ID:?required}"
: "${SCV_TEST_DRIVER_ID:?required}"
: "${SCV_TEST_FIRST_NAME:?required}"
: "${SCV_TEST_LAST_NAME:?required}"
: "${SCV_TEST_PHONE:?required}"

call_rpc(){
  local key="$1"
  psql "$SCV_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "select * from resolve_existing_driver_application_atomic_v2(
    '$SCV_TEST_CARRIER_ID','$SCV_TEST_DRIVER_ID','$key','','','CORRECTION_D_RACE','RUNTIME_TEST',
    '$SCV_TEST_FIRST_NAME','$SCV_TEST_LAST_NAME','$SCV_TEST_PHONE','','','','','','','','','','','','{}'::jsonb);"
}
call_rpc "CORR-D-RACE-A-$(date +%s%N)" > /tmp/scv-race-a.out & A=$!
call_rpc "CORR-D-RACE-B-$(date +%s%N)" > /tmp/scv-race-b.out & B=$!
wait "$A"; wait "$B"
psql "$SCV_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -Atc "select count(*) from applications where carrier_id='$SCV_TEST_CARRIER_ID' and driver_id='$SCV_TEST_DRIVER_ID' and status in ('DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW');" | grep -qx '1'
echo 'PASS: concurrent explicit resolver produced exactly one open application cycle'
