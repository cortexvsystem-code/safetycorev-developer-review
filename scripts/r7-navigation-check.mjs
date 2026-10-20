import fs from 'node:fs';

const read=(p)=>fs.readFileSync(p,'utf8');
const layout=read('src/Layout.tsx');
const app=read('src/App.tsx');
const recruiting=read('src/phase4h.tsx');
const drivers=read('src/phase4f.tsx');
const recovery=read('src/recovery.tsx');
const scope=read('src/scopeRouter.ts');
const appRoutes=read('src/applicationRoutes.ts');

const checks=[];
const check=(name,ok)=>{checks.push([name,Boolean(ok)]);if(!ok)console.error(`FAIL: ${name}`);else console.log(`PASS: ${name}`)};

check('Sidebar uses Command group',layout.includes("label: 'Command'"));
check('Sidebar uses People & Drivers group',layout.includes("label: 'People & Drivers'"));
check('Sidebar uses Safety & Compliance group',layout.includes("label: 'Safety & Compliance'"));
check('Sidebar uses Fleet & Maintenance group',layout.includes("label: 'Fleet & Maintenance'"));
check('Sidebar uses Documents & Audit group',layout.includes("label: 'Documents & Audit'"));
check('Sidebar uses Administration group',layout.includes("label: 'Administration'"));
check('Recruiting is no longer buried under Driver Compliance',!layout.includes("label: 'Driver Compliance'"));
check('Locked carrier bar is imported',layout.includes("import { CarrierPortalLockBar }"));
check('Carrier command preserves carrier scope without forced portal routing',scope.includes("'/carrier-command':'command'")&&scope.includes('return withCarrierQuery(targetPath'));
check('Permit books are carrier scoped',scope.includes("'/permit-books':'permits'"));
check('Recruiting table exposes canonical staff Application one-click',recruiting.includes('Full Application · Staff Review')&&recruiting.includes('staffApplicationPath')&&appRoutes.includes("params.set('staff', '1')"));
check('Recruiting table exposes MVR one-click',recruiting.includes('<b>Open MVR</b>'));
check('Recruiting table exposes DQ one-click',recruiting.includes('<b>Open DQ</b>'));
check('Staff application action does not open Driver Portal token',!recruiting.match(/Full Application · Staff Review[^\n]+driver-portal/));
check('Applicant workspace has persistent record strip',recruiting.includes('ONE-CLICK STAFF RECORD ACCESS'));
check('MVR focus is routed into qualification work',recruiting.includes("focus==='mvr'")&&recruiting.includes("selectRowWithHistory(r,'mvr')")&&recruiting.includes('readRecruitingWorkspaceState'));
check('Driver 360 has seven domain groups',(drivers.match(/key:'(command|qualification|safety|corrective|fleet|records|employment)'/g)||[]).length===7);
check('Driver 360 has one-click record access',drivers.includes('ONE-CLICK RECORD ACCESS'));
check('Pre-hire applicants are excluded from Daily Drivers',drivers.includes("filter(r=>/ACTIVE|INACTIVE|SEPARATED|REHIRE|LEAVE/.test"));
check('Daily Drivers includes inactive and rehire filters',drivers.includes("['INACTIVE','Inactive / Separated']")&&drivers.includes("['REHIRE','Rehire']"));
check('Employment domain uses real separation workspace',drivers.includes("tab==='episodes'?<DriverSeparationWorkspace"));
check('DQ binder carrierBase defect is fixed',recovery.includes('const carrierBase=portalLocked?'));
check('Secure applicant application route can bypass staff authentication without legacy local Driver Portal',app.includes('publicDriverSurface')&&app.includes('/driver-application/:driverId')&&!app.includes('element={<DriverPortalV6 />}'));
check('Driver exit portal route exists',app.includes('/driver-exit/:driverId'));
check('Canonical carrier routes exist',app.includes('/carriers/:carrierId/recruiting')&&app.includes('/carriers/:carrierId/drivers/:driverId'));

const failed=checks.filter(([,ok])=>!ok);
console.log(`\n${checks.length-failed.length}/${checks.length} checks passed.`);
if(failed.length) process.exit(1);
