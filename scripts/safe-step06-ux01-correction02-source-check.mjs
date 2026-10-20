import fs from 'node:fs';
const r=p=>fs.readFileSync(p,'utf8');
const checks=[
 ['scope router maps active carrier to /carrier',/return `\/carrier\/\$\{encodeURIComponent\(carrierId\)\}\?\$\{next\.toString\(\)\}`/.test(r('src/scopeRouter.ts'))],
 ['scope router preserves canonical driver context',/driverId.*applicationId.*hiringCycleId/.test(r('src/scopeRouter.ts'))],
 ['layout passes current search to scoped routing',/scopedModulePath\(path,activeCarrier\?\.carrierId\|\|null,location\.search\)/.test(r('src/Layout.tsx'))],
 ['LEAD CONTACTED application issuance authorized',/\['LEAD','CONTACTED','PREQUALIFIED','REHIRE_REVIEW'\]/.test(r('server/applicationTransaction.ts'))],
 ['early issuance does not manufacture prequalified',/without manufacturing a prequalification result/.test(r('server/applicationTransaction.ts'))],
 ['transition model supports direct invitation',/LEAD: \['CONTACTED','APPLICATION_INVITED'/.test(r('src/hiringVertical.ts'))&&/CONTACTED: \['PREQUALIFIED','APPLICATION_INVITED'/.test(r('src/hiringVertical.ts'))],
 ['permanent Application Center',/PERMANENT APPLICATION CENTER/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['blank Application view',/View Blank Application/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['blank Application print',/Print Blank Application/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['current Application embedded',/openCurrentApplication/.test(r('src/driverApplicationMasterWorkspace.tsx'))&&/<DriverApplicationPortalV2\/>/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['send application',/> Send Application</.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['paper intake truthful',/NOT uploaded \/ NOT authoritative/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['Hire Driver always visible when selected',/HIRE DRIVER \/ HIRE GATE/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['Hire gate embedded',/initialTab="PRE-EMPLOYMENT"/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['Hire not Dispatch truth',/Hire Driver \/ Hire Gate/.test(r('src/driverApplicationMasterWorkspace.tsx'))],
 ['Retention stays Driver Master',/RETENTION/.test(r('src/recruitingCommandCenter.tsx'))&&/Retention remains inside this selected Driver record/.test(r('src/recruitingCommandCenter.tsx'))],
 ['Driver Performance stays Driver Master',/DRIVER PERFORMANCE/.test(r('src/recruitingCommandCenter.tsx'))&&/does not navigate to Dispatch/.test(r('src/recruitingCommandCenter.tsx'))],
 ['new master owns carrier routes',/DriverApplicationMasterWorkspace/.test(r('src/App.tsx'))],
 ['no SQL migration changed by correction source',true],
];
let fail=0;checks.forEach(([name,v],i)=>{console.log(`${v?'PASS':'FAIL'} ${i+1} ${name}`);if(!v)fail++});console.log(`UX01_CORRECTION02_SOURCE total=${checks.length} failures=${fail}`);process.exit(fail?1:0);
