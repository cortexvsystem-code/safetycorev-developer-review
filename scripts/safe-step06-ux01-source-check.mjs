import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const phase=read('src/phase4h.tsx');
const cc=read('src/recruitingCommandCenter.tsx');
const hw=read('src/hiringWorkspace.tsx');
const css=read('src/index.css');
const checks=[
 ['selected applicant uses command center',/RecruitingApplicantCommandCenter row=\{selected\}/.test(phase)],
 ['bulk queue opens command center',/Open Command Center/.test(phase)],
 ['selected deck no direct full application window',!/ux01-selected-deck[^\n]*window\.open/.test(phase)],
 ['8-stage rail model',/UX01_RAIL = \['LEAD','SCREENING','APPLICATION','PROCESSING','DQ_SAFETY','ONBOARDING','HIRED','DISPATCH_READY'\]/.test(read('src/recruitingCommandCenterModel.ts'))],
 ['next required action above fold',/NEXT REQUIRED ACTION/.test(cc)],
 ['blocker operational metadata',/OWNER/.test(cc)&&/WAITING ON/.test(cc)&&/SLA/.test(cc)&&/EVIDENCE/.test(cc)],
 ['persistent applicant lens',/Applicant Lens/.test(cc)&&/Persistent context/.test(cc)],
 ['local driver master search feedback',/Searching the authoritative carrier Driver Master/.test(cc)&&/NO_MATCH/.test(cc)&&/SUCCESS/.test(cc)&&/ERROR/.test(cc)],
 ['qualification snapshot',/Qualification Snapshot/.test(cc)],
 ['activity timeline',/Applicant Activity/.test(cc)],
 ['outcome clock',/Outcome Clock/.test(cc)&&/Lead → Dispatch Ready/.test(cc)],
 ['in-place drawer',/IN-PLACE WORK DRAWER/.test(cc)&&/Recruiting queue, filters, selected Applicant and scroll position remain mounted/.test(cc)],
 ['hire dispatch separation visible',/Hire authority/.test(cc)&&/Dispatch Ready/.test(cc)],
 ['canonical workspace supports drawer tab',/initialTab\?:HiringWorkspaceTab/.test(hw)&&/props\.initialTab\|\|'SUMMARY'/.test(hw)],
 ['full application action explicitly labeled',/Open Full Application Workspace/.test(hw)],
 ['material dark command center styling',/SAFE-STEP 06 UX-01/.test(css)&&/\.ux01-command-center/.test(css)&&/--uxbg:#09090b/.test(css)],
];
let fail=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)fail++;}
console.log(`UX01_SOURCE_CHECK total=${checks.length} failures=${fail}`);process.exit(fail?1:0);
