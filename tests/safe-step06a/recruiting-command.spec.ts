import {
  buildRecruitingDqPath, changeCarrierScope, clearRecruitingFilters, closeHiringRecord,
  encodeRecruitingSearchParams, readRecruitingWorkspaceState, recruitingQueueScrollKey,
  recruitingSelectionHistoryMode, rowMatchesRecruitingWorkspace, sameRecruitingSelection,
  selectHiringRecord,
} from '../../src/recruitingWorkspaceState';

let total=0, failures=0;
function check(name:string, value:boolean, detail=''){total++;if(value)console.log(`PASS ${total}: ${name}`);else{failures++;console.error(`FAIL ${total}: ${name}${detail?` :: ${detail}`:''}`)}}
const carlos={carrier_id:'CAR-UP',driver_id:'DRV-1007',application_id:'APP-2026-001',hiring_cycle_id:'HC-2026-001',driver_name:'Carlos Ramirez',stage:'APPLICATION_IN_PROGRESS',position_title:'OTR Driver',recruiter:'Maria',source:'Inbound Call',current_blocker:'Application incomplete',next_required_action:'Driver completes application'};
const maria={carrier_id:'CAR-UP',driver_id:'DRV-1010',application_id:'APP-2026-002',hiring_cycle_id:'HC-2026-002',driver_name:'Maria Lopez',stage:'SCREENING',position_title:'Regional Driver'};

const initial=readRecruitingWorkspaceState(new URLSearchParams('stage=APPLICATION_IN_PROGRESS&q=Carlos'),{routeCarrierId:'CAR-UP'});
check('initial route reconstructs carrier/stage/search',initial.carrierId==='CAR-UP'&&initial.stage==='APPLICATION_IN_PROGRESS'&&initial.query==='Carlos'&&initial.selectionStatus==='NONE');
check('Carlos matches current filtered queue',rowMatchesRecruitingWorkspace(carlos,initial));
const opened=selectHiringRecord(initial,carlos);
check('first selection binds exact four canonical IDs',opened.selected?.carrierId==='CAR-UP'&&opened.selected.driverId==='DRV-1007'&&opened.selected.applicationId==='APP-2026-001'&&opened.selected.hiringCycleId==='HC-2026-001');
check('first deck open requests a push history entry',recruitingSelectionHistoryMode(initial)==='push');
check('in-deck selection requests replace history behavior',recruitingSelectionHistoryMode(opened)==='replace');
const openQs=encodeRecruitingSearchParams(new URLSearchParams(),opened,{carrierInPath:true});
check('selected route includes hiring cycle identity',openQs.get('hiringCycleId')==='HC-2026-001'&&openQs.get('driverId')==='DRV-1007'&&openQs.get('applicationId')==='APP-2026-001'&&openQs.get('selectedCarrier')==='CAR-UP');
check('selected route preserves filter/search',openQs.get('stage')==='APPLICATION_IN_PROGRESS'&&openQs.get('q')==='Carlos');
const closed=closeHiringRecord(opened);const closedQs=encodeRecruitingSearchParams(openQs,closed,{carrierInPath:true});
check('close removes every active selected-record query field',['driverId','applicationId','selectedCarrier','hiringCycleId','focus'].every(k=>!closedQs.has(k)));
check('close preserves carrier-stage-search queue state',closed.carrierId==='CAR-UP'&&closed.stage==='APPLICATION_IN_PROGRESS'&&closed.query==='Carlos');
const cleared=clearRecruitingFilters(opened);const clearQs=encodeRecruitingSearchParams(openQs,cleared,{carrierInPath:true});
check('Clear Filters removes q and stage from reloadable URL',cleared.query===''&&cleared.stage==='ALL'&&!clearQs.has('q')&&!clearQs.has('stage'));
const switched=changeCarrierScope('CAR-EXAMPLE',opened);
check('carrier switch clears old selected Driver/Application/cycle',switched.carrierId==='CAR-EXAMPLE'&&!switched.selected&&!switched.focus);
const switchedQs=encodeRecruitingSearchParams(openQs,switched,{carrierInPath:true});
check('carrier switch route query cannot retain CAR-UP selected identifiers',['driverId','applicationId','selectedCarrier','hiringCycleId','focus'].every(k=>!switchedQs.has(k)));
check('row identity comparison includes hiring cycle',sameRecruitingSelection(carlos,opened.selected)&&!sameRecruitingSelection({...carlos,hiring_cycle_id:'HC-OTHER'},opened.selected));
const malformed=readRecruitingWorkspaceState(new URLSearchParams('driverId=../../bad&applicationId=&selectedCarrier=CAR-UP&hiringCycleId=HC-1'),{routeCarrierId:'CAR-UP'});
check('malformed/incomplete selected IDs fail closed',malformed.selectionStatus==='INVALID'&&!malformed.selected);
const crossCarrier=readRecruitingWorkspaceState(new URLSearchParams('driverId=DRV-OTHER&applicationId=APP-OTHER&selectedCarrier=CAR-OTHER&hiringCycleId=HC-OTHER'),{routeCarrierId:'CAR-UP',portalLock:'CAR-UP'});
check('portal-locked cross-carrier query is rejected before rendering',crossCarrier.selectionStatus==='OUT_OF_SCOPE'&&!crossCarrier.selected&&crossCarrier.carrierId==='CAR-UP');
const focused=selectHiringRecord(opened,carlos,'mvr');
check('MVR focus keeps same canonical selection',focused.focus==='mvr'&&focused.selected?.hiringCycleId==='HC-2026-001');
const dq=buildRecruitingDqPath(opened.selected!, '/carriers/CAR-UP/recruiting?stage=APPLICATION_IN_PROGRESS&q=Carlos&driverId=DRV-1007');
const dqUrl=new URL(dq,'https://safetycorev.example');
check('DQ route carries exact Driver/Application/Hiring Cycle context',dqUrl.pathname==='/carriers/CAR-UP/drivers/DRV-1007/dq'&&dqUrl.searchParams.get('applicationId')==='APP-2026-001'&&dqUrl.searchParams.get('hiringCycleId')==='HC-2026-001');
check('DQ route preserves Recruiting origin/return state',dqUrl.searchParams.get('origin')==='recruiting-command'&&dqUrl.searchParams.get('returnTo')?.includes('/carriers/CAR-UP/recruiting')===true);
check('scroll persistence key contains only workspace UI dimensions',recruitingQueueScrollKey(initial).includes('CAR-UP')&&recruitingQueueScrollKey(initial).includes('APPLICATION_IN_PROGRESS')&&!recruitingQueueScrollKey(initial).includes('DRV-1007'));
const searchState={...initial,query:'Lopez'};
check('search filtering can remove selected row without module navigation',!rowMatchesRecruitingWorkspace(carlos,searchState)&&rowMatchesRecruitingWorkspace(maria,{...searchState,stage:'ALL'}));
console.log(`TASK01_RECRUITING_COMMAND total=${total} failures=${failures}`);if(failures)throw new Error(`${failures} recruiting-command checks failed`);
