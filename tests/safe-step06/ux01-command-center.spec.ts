import { ux01RailStage, ux01RailStates, ux01QueueMetrics, ux01FormatDuration } from '../../src/recruitingCommandCenterModel';
let total=0;let fail=0;
function eq(actual:unknown,expected:unknown,label:string){total++;if(JSON.stringify(actual)!==JSON.stringify(expected)){fail++;console.error('FAIL',label,{actual,expected})}else console.log('PASS',label)}
eq(ux01RailStage('LEAD'),'LEAD','lead rail');
eq(ux01RailStage('PREQUALIFIED'),'SCREENING','prequalified rail');
eq(ux01RailStage('APPLICATION_IN_PROGRESS'),'APPLICATION','application rail');
eq(ux01RailStage('SCREENING'),'PROCESSING','processing rail');
eq(ux01RailStage('SAFETY_REVIEW'),'DQ_SAFETY','safety rail');
eq(ux01RailStage('READY_TO_HIRE'),'ONBOARDING','onboarding rail');
eq(ux01RailStage('HIRED','HIRED','BLOCKED'),'HIRED','hire separate from dispatch');
eq(ux01RailStage('HIRED','HIRED','READY'),'DISPATCH_READY','dispatch ready independent');
const rail=ux01RailStates('SAFETY_REVIEW','NOT_EMPLOYED','BLOCKED');
eq(rail.filter(x=>x.state==='COMPLETE').length,4,'completed stages before DQ/Safety');
eq(rail.find(x=>x.state==='IN_PROGRESS')?.key,'DQ_SAFETY','current DQ/Safety');
const m=ux01QueueMetrics([{stage:'SCREENING',next_required_action:'Finish VOE',due_at:'2026-09-10T12:00:00Z'},{stage:'READY_TO_HIRE',next_required_action:'Commit hire'},{stage:'HIRED',employment_status:'HIRED',dispatch_eligibility:'READY'}],Date.parse('2026-09-12T12:00:00Z'));
eq(m,{active:2,needAction:2,overSla:1,readyToday:2},'queue metrics');
eq(ux01FormatDuration('2026-09-12T10:00:00Z','2026-09-12T11:18:00Z'),'1h 18m','duration formatting');
console.log(`UX01_COMMAND_CENTER_MODEL total=${total} failures=${fail}`);if(fail)throw new Error(`${fail} UX01 model check(s) failed`);
