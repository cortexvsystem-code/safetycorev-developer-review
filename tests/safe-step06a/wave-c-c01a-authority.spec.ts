import { canUpdatePrerequisite, prerequisiteAllowedRoles } from '../../src/prerequisiteMutationBoundary';
let pass=0; const a=(c:boolean,m:string)=>{if(!c)throw new Error(m);pass++};
for(const role of ['DER','DER_RESTRICTED']) { a(canUpdatePrerequisite([role],'DRUG_TEST_NEGATIVE'),`${role} drug`); a(canUpdatePrerequisite([role],'CLEARINGHOUSE_ELIGIBLE'),`${role} clearinghouse`); a(!canUpdatePrerequisite([role],'MVR_REVIEW'),`${role} general denied`); }
a(canUpdatePrerequisite(['SAFETY'],'MVR_REVIEW'),'SAFETY MVR');
a(canUpdatePrerequisite(['DQ_PROCESSOR'],'MVR_REVIEW'),'DQ MVR');
a(!canUpdatePrerequisite(['RECRUITER'],'MVR_REVIEW'),'Recruiter MVR denied by item role');
a(canUpdatePrerequisite(['RECRUITER'],'PRIOR_EMPLOYER'),'Recruiter default general item allowed');
a(canUpdatePrerequisite(['HR'],'PAYROLL_HR_HANDOFF'),'HR payroll allowed');
a(!canUpdatePrerequisite(['OPERATIONS'],'PAYROLL_HR_HANDOFF'),'Operations payroll denied');
a(canUpdatePrerequisite(['OPERATIONS'],'EQUIPMENT_PLANNING'),'Operations equipment allowed');
a(!prerequisiteAllowedRoles('ORIENTATION_CHECKIN').includes('DER_RESTRICTED'),'DER not orientation role');
for(const role of ['RECRUIT_VIEWER','SAFETY_VIEWER','DQ_READONLY','NOT_ADMIN','MASTER_ADMIN_VIEWER']) a(!canUpdatePrerequisite([role],'ORIENTATION_CHECKIN'),`${role} denied`);
console.log(`WAVE C C01A AUTHORITY PASS ${pass}/19`);
