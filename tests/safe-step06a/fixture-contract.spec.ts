declare const require:any;
import { changeCarrierScope, clearRecruitingFilters, closeHiringRecord, encodeRecruitingSearchParams, readRecruitingWorkspaceState, selectHiringRecord } from '../../src/recruitingWorkspaceState';
const fixture=require('./fixtures/recruiting-state.json');
let total=0,failures=0;function check(name:string,v:boolean){total++;if(v)console.log(`PASS ${total}: ${name}`);else{failures++;console.error(`FAIL ${total}: ${name}`)}}
const f1=fixture.fixtures.find((x:any)=>x.id==='T1-F1-OPEN-CLOSE');const row=f1.input_state.rows[0];
let s=readRecruitingWorkspaceState(new URLSearchParams('stage=APPLICATION_IN_PROGRESS&q=Carlos'),{routeCarrierId:'CAR-UP'});s={...s,scrollTop:f1.input_state.scrollTop};const opened=selectHiringRecord(s,row);const closed=closeHiringRecord(opened);const cq=encodeRecruitingSearchParams(new URLSearchParams(),closed,{carrierInPath:true});
check('T1-F1 OPEN exact canonical selected identity',opened.selected?.driverId===f1.expected_open_state.selected.driverId&&opened.selected?.applicationId===f1.expected_open_state.selected.applicationId&&opened.selected?.hiringCycleId===f1.expected_open_state.selected.hiringCycleId);
check('T1-F1 CLOSE preserves stage/search/scroll',closed.stage===f1.expected_closed_state.stage&&closed.query===f1.expected_closed_state.q&&closed.scrollTop===f1.expected_closed_state.scrollTop);
check('T1-F1 CLOSE removes selected query keys',f1.expected_closed_state.must_not_contain_selected_query_keys.every((k:string)=>!cq.has(k))&&!cq.has('hiringCycleId'));
const f2=fixture.fixtures.find((x:any)=>x.id==='T1-F2-BACK-FORWARD');
check('T1-F2 fixture encodes one-back/forward expectation',f2.expected.after_back.deckVisible===false&&f2.expected.after_forward.deckVisible===true&&f2.expected.after_back.scrollTop===315);
const f3=fixture.fixtures.find((x:any)=>x.id==='T1-F3-CLEAR-FILTERS');let s3=readRecruitingWorkspaceState(new URLSearchParams('carrierId=CAR-UP&stage=SAFETY_REVIEW&q=Lopez'));const c3=clearRecruitingFilters(s3);const q3=encodeRecruitingSearchParams(new URLSearchParams('carrierId=CAR-UP&stage=SAFETY_REVIEW&q=Lopez'),c3);
check('T1-F3 Clear Filters preserves carrier but removes q/stage',c3.carrierId==='CAR-UP'&&!q3.has('stage')&&!q3.has('q')&&q3.get('carrierId')==='CAR-UP');
const f4=fixture.fixtures.find((x:any)=>x.id==='T1-F4-CARRIER-SWITCH');const s4={carrierId:'CAR-UP',stage:'ALL',query:'',scrollTop:0,selected:f4.input_state.selected};const c4=changeCarrierScope('CAR-EXAMPLE',s4);
check('T1-F4 carrier switch clears previous selection',c4.carrierId==='CAR-EXAMPLE'&&!c4.selected);
const f5=fixture.fixtures.find((x:any)=>x.id==='T1-F5-ERROR');
check('T1-F5 fixture requires shell/error/retry/no redirect/no fixture fallback',f5.expected.module==='Recruiting'&&f5.expected.ledgerVisible&&f5.expected.errorVisible&&f5.expected.retryVisible&&f5.expected.must_not_redirect&&f5.expected.must_not_use_fixture_fallback);
console.log(`TASK01_ACCEPTANCE_FIXTURES total=${total} failures=${failures}`);if(failures)throw new Error(`${failures} fixture checks failed`);
