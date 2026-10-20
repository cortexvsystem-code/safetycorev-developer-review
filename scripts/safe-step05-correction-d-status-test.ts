import { applicationCycleClass, applicationWorkOwner, isOpenApplicationStatus, OPEN_APPLICATION_STATUSES } from '../src/applicationStatus';
const tests:[string,boolean][]=[];
for(const status of ['DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW']){
  tests.push([`${status} is open`,isOpenApplicationStatus(status)]);
  tests.push([`${status} classifies APPLICATION`,applicationCycleClass(status)==='APPLICATION']);
}
tests.push(['UNDER_REVIEW waits on Safety',applicationWorkOwner('UNDER_REVIEW')==='SAFETY']);
for(const status of ['DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION']) tests.push([`${status} waits on Driver`,applicationWorkOwner(status)==='DRIVER']);
for(const status of ['SUBMITTED','WITHDRAWN','CLOSED','HIRED']){
  tests.push([`${status} historical`,applicationCycleClass(status)==='HISTORY']);
  tests.push([`${status} has no H0 owner`,applicationWorkOwner(status)==='NONE']);
}
tests.push(['canonical open status set has exactly five states',OPEN_APPLICATION_STATUSES.length===5]);
let pass=0;for(const [name,ok] of tests){console.log(`${ok?'PASS':'FAIL'} | ${name}`);if(ok)pass++;}
console.log(`TOTAL | PASS=${pass} FAIL=${tests.length-pass}`);if(pass!==tests.length)throw new Error('Correction-D status tests failed');
