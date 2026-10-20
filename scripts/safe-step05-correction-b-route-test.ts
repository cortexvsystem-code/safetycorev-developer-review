declare const process: { exitCode?: number };
import { applicantWorkspacePath, parseRouteForTest, staffApplicationPath } from '../src/applicationRoutes';
let pass=0,fail=0;function check(n:string,ok:boolean,d=''){if(ok){pass++;console.log(`PASS | ${n}${d?` | ${d}`:''}`)}else{fail++;console.error(`FAIL | ${n}${d?` | ${d}`:''}`)}}
const mvr=applicantWorkspacePath('CAR-UP','DRV-100',{part:'qualify',focus:'mvr'});let p=parseRouteForTest(mvr);
check('Open MVR preserves selected applicant pathname',p.pathname==='/carriers/CAR-UP/applicants/DRV-100',p.pathname);
check('Open MVR parses part=qualify',p.search.part==='qualify');check('Open MVR parses focus=mvr',p.search.focus==='mvr');
const rehire=applicantWorkspacePath('CAR-UP','DRV-100',{mode:'rehire'});p=parseRouteForTest(rehire);check('Rehire preserves selected applicant pathname',p.pathname==='/carriers/CAR-UP/applicants/DRV-100');check('Rehire parses mode=rehire',p.search.mode==='rehire');
const current=staffApplicationPath({carrierId:'CAR-UP',driverId:'DRV-100',origin:'driver360'});p=parseRouteForTest(current);check('Current staff application canonical route',p.pathname==='/carriers/CAR-UP/applicants/DRV-100/application');check('Current route marks staff=1',p.search.staff==='1');check('Current route omits applicationId for server resolve',!('applicationId' in p.search));
const history=staffApplicationPath({carrierId:'CAR-UP',driverId:'DRV-100',applicationId:'APP-2024',origin:'history'});p=parseRouteForTest(history);check('Historical application retains exact applicationId',p.search.applicationId==='APP-2024');check('Historical and current use same Driver pathname',p.pathname==='/carriers/CAR-UP/applicants/DRV-100/application');
const escaped=applicantWorkspacePath('CAR A','DRV/1',{focus:'mvr'});p=parseRouteForTest(escaped);check('Route segments are encoded',p.pathname==='/carriers/CAR%20A/applicants/DRV%2F1');
console.log(`TOTAL | PASS=${pass} FAIL=${fail}`);process.exitCode=fail?1:0;
