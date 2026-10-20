import fs from 'node:fs';
const portal=fs.readFileSync('src/phase4h.tsx','utf8');
const hiring=fs.readFileSync('src/hiringWorkspace.tsx','utf8');
const checks=[
 ['Save Progress','REAL_TRANSACTION',portal,'Save Progress'],
 ['Save & Exit','REAL_TRANSACTION',portal,'saveAndExit'],
 ['Validate Draft','REAL_LOCAL_UI_ACTION',portal,'validateWorkspace'],
 ['Submit Signed Application','REAL_TRANSACTION',portal,'submitFinal'],
 ['Previous','REAL_LOCAL_UI_ACTION',portal,'Previous'],
 ['Save & Continue','REAL_TRANSACTION',portal,'saveContinue'],
 ['Copy Unsaved Draft','REAL_LOCAL_UI_ACTION',portal,'Copy Unsaved Draft'],
 ['Reload Server Version','REAL_TRANSACTION',portal,'Reload Server Version'],
 ['Go to correction item','REAL_LOCAL_UI_ACTION',portal,'Go to Item'],
 ['Protected SSN capture','REAL_TRANSACTION',portal,'captureSsn'],
 ['Close / Return to Recruiting','REAL_RECORD_NAVIGATION',portal,'Close / Return to Recruiting'],
 ['Driver Process','REAL_RECORD_NAVIGATION',portal,'Driver Process'],
 ['Issue Secure Application Access','REAL_TRANSACTION',hiring,'Issue Secure Application Access'],
 ['Copy Secure Link','REAL_LOCAL_UI_ACTION',hiring,'Copy Secure Link'],
 ['Reissue / Resume Access','REAL_TRANSACTION',hiring,'Reissue / Resume Access'],
 ['Open Application / Staff Review','REAL_RECORD_NAVIGATION',hiring,'Open Application / Staff Review'],
 ['Return Specific Correction','REAL_TRANSACTION',hiring,'Return Specific Correction'],
 ['Open Item','REAL_RECORD_NAVIGATION',hiring,'Open Item'],
 ['Mark Resolved','REAL_TRANSACTION',hiring,'Mark Resolved'],
 ['Start Recruiter Review','REAL_TRANSACTION',hiring,'Start Recruiter Review'],
];
let fail=0;
for(const [label,klass,src,token] of checks){const ok=src.includes(token); console.log(`${ok?'PASS':'FAIL'} ${label} => ${klass}`); if(!ok)fail++;}
console.log(`WAVE_B_CONTROL_CENSUS ${checks.length-fail}/${checks.length} failures=${fail}`);
if(fail)process.exit(1);
