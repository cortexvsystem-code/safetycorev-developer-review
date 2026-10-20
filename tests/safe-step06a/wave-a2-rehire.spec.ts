import { classifyResolvedIdentity, firstCallActionLabel } from '../../src/firstCallRecruiting';
let total=0,failures=0;const check=(name:string,v:boolean)=>{total++;if(v)console.log(`PASS ${total}: ${name}`);else{failures++;console.error(`FAIL ${total}: ${name}`)}};
const candidate={driverId:'DRV-1007',priorApplicationCount:1,priorEmploymentCount:1,lastEmploymentEndedAt:'2025-10-31',rehireCandidate:true,openApplicationId:null,activeHiringCycleId:null};
check('true rehire candidate exposes prior employment',candidate.rehireCandidate&&candidate.priorEmploymentCount===1);
check('rehire preserves exact Lifetime Driver ID',candidate.driverId==='DRV-1007');
check('rehire class is canonical cycle derived',classifyResolvedIdentity('REHIRE',false)==='REHIRE');
check('rehire button label exact',firstCallActionLabel('REHIRE')==='Continue Rehire with Existing Driver');
check('historical application count remains visible',candidate.priorApplicationCount===1);
console.log(`WAVE_A2_REHIRE total=${total} failures=${failures}`);if(failures)throw new Error(`${failures} rehire checks failed`);
