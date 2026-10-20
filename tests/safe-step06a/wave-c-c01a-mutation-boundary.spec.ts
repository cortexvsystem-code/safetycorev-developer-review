import { canUpdatePrerequisite, classifyPrerequisiteMutation, prerequisiteAllowedRoles } from '../../src/prerequisiteMutationBoundary';

let pass=0; const assert=(cond:boolean,msg:string)=>{if(!cond) throw new Error(msg); pass++};
assert(classifyPrerequisiteMutation('APPLICATION_FINAL')==='SOURCE_DERIVED','APPLICATION_FINAL lane');
assert(classifyPrerequisiteMutation('safety_approved')==='SOURCE_DERIVED','SAFETY_APPROVED lane');
assert(classifyPrerequisiteMutation('CLEARINGHOUSE_ELIGIBLE')==='RESTRICTED_REGULATED','Clearinghouse lane');
assert(classifyPrerequisiteMutation('DRUG_TEST_NEGATIVE')==='RESTRICTED_REGULATED','Drug lane');
assert(classifyPrerequisiteMutation('ORIENTATION_CHECKIN')==='GENERAL','general lane');
assert(canUpdatePrerequisite(['MASTER_ADMIN'],'APPLICATION_FINAL')===false,'source-derived admin denied');
assert(canUpdatePrerequisite(['SAFETY_DIRECTOR'],'SAFETY_APPROVED')===false,'source-derived safety denied');
assert(canUpdatePrerequisite(['DER_RESTRICTED'],'DRUG_TEST_NEGATIVE')===true,'DER_RESTRICTED drug allowed without general workflow');
assert(canUpdatePrerequisite(['DER_RESTRICTED'],'CLEARINGHOUSE_ELIGIBLE')===true,'DER_RESTRICTED clearinghouse allowed');
assert(canUpdatePrerequisite(['DER_RESTRICTED'],'ORIENTATION_CHECKIN')===false,'DER_RESTRICTED general denied');
assert(canUpdatePrerequisite(['ORIENTATION_COORDINATOR'],'ORIENTATION_CHECKIN')===true,'orientation exact role allowed');
assert(canUpdatePrerequisite(['SAFETY_VIEWER'],'MVR_REVIEW')===false,'viewer denied');
assert(canUpdatePrerequisite(['DQ_READONLY'],'MVR_REVIEW')===false,'readonly denied');
assert(canUpdatePrerequisite(['NOT_ADMIN'],'MVR_REVIEW')===false,'substring admin denied');
assert(prerequisiteAllowedRoles('APPLICATION_FINAL').length===0,'source-derived exposes no mutable roles');
console.log(`WAVE C C01A MUTATION BOUNDARY PASS ${pass}/15`);
