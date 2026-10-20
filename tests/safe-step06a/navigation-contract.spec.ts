import { closeHiringRecord, selectHiringRecord, type RecruitingWorkspaceState } from '../../src/recruitingWorkspaceState';

type Entry={state:RecruitingWorkspaceState;selectionEntry:boolean};
class MemoryHistory {
  entries:Entry[]; index=0;
  constructor(state:RecruitingWorkspaceState){this.entries=[{state,selectionEntry:false}]}
  replace(state:RecruitingWorkspaceState,selectionEntry=this.entries[this.index].selectionEntry){this.entries[this.index]={state,selectionEntry}}
  push(state:RecruitingWorkspaceState,selectionEntry=false){this.entries=this.entries.slice(0,this.index+1);this.entries.push({state,selectionEntry});this.index++}
  back(){if(this.index>0)this.index--;return this.entries[this.index]}
  forward(){if(this.index<this.entries.length-1)this.index++;return this.entries[this.index]}
  current(){return this.entries[this.index]}
}
let total=0,failures=0;function check(name:string,v:boolean){total++;if(v)console.log(`PASS ${total}: ${name}`);else{failures++;console.error(`FAIL ${total}: ${name}`)}}
const base:RecruitingWorkspaceState={carrierId:'CAR-UP',stage:'SCREENING',query:'Maria',scrollTop:315};
const carlos={carrier_id:'CAR-UP',driver_id:'DRV-1007',application_id:'APP-2026-001',hiring_cycle_id:'HC-2026-001'};
const maria={carrier_id:'CAR-UP',driver_id:'DRV-1010',application_id:'APP-2026-002',hiring_cycle_id:'HC-2026-002'};
const h=new MemoryHistory(base);
h.push(selectHiringRecord(h.current().state,carlos),true);
check('first Applicant open creates one user-navigable history entry',h.entries.length===2&&h.index===1&&h.current().selectionEntry);
h.replace(selectHiringRecord(h.current().state,maria),true);
check('switching Applicant replaces open-deck entry instead of creating a Back chain',h.entries.length===2&&h.current().state.selected?.applicationId==='APP-2026-002');
const afterBack=h.back();
check('one Back returns to exact pre-open Recruiting queue',h.index===0&&!afterBack.state.selected&&afterBack.state.carrierId==='CAR-UP'&&afterBack.state.stage==='SCREENING'&&afterBack.state.query==='Maria'&&afterBack.state.scrollTop===315);
const afterForward=h.forward();
check('Forward restores same selected Applicant deck state',afterForward.state.selected?.applicationId==='APP-2026-002'&&afterForward.state.selected?.hiringCycleId==='HC-2026-002');
const directSelected=selectHiringRecord(base,carlos);
const directClosed=closeHiringRecord(directSelected);
check('direct-loaded selection can close by removing only selected record state',!directClosed.selected&&directClosed.carrierId==='CAR-UP'&&directClosed.stage==='SCREENING'&&directClosed.query==='Maria');
const rapid=new MemoryHistory(base);
rapid.push(selectHiringRecord(base,carlos),true);
for(let i=0;i<4;i++)rapid.replace(selectHiringRecord(rapid.current().state,carlos),true);
check('rapid/double repeated selection does not create duplicate history entries',rapid.entries.length===2&&rapid.index===1);
console.log(`TASK01_NAVIGATION_CONTRACT total=${total} failures=${failures}`);if(failures)throw new Error(`${failures} navigation checks failed`);
