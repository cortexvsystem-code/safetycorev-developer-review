import { classifyResolvedIdentity, firstCallActionLabel, normalizeFirstCallCdlNumber, normalizeFirstCallCdlState } from '../../src/firstCallRecruiting';
let total=0,failures=0;const check=(name:string,v:boolean)=>{total++;if(v)console.log(`PASS ${total}: ${name}`);else{failures++;console.error(`FAIL ${total}: ${name}`)}};
check('NEW derives from server created_driver truth',classifyResolvedIdentity('NEW_HIRE',true)==='NEW');
check('EXISTING derives from reused Driver when no prior separated employment',classifyResolvedIdentity('NEW_HIRE',false)==='EXISTING');
check('REHIRE derives from canonical Hiring Cycle type',classifyResolvedIdentity('REHIRE',false)==='REHIRE');
check('Same Driver label exact',firstCallActionLabel('EXISTING')==='Use Existing Driver & Continue');
check('CDL state canonicalizes uppercase',normalizeFirstCallCdlState(' tx ')==='TX');
check('CDL number canonicalizes punctuation/space',normalizeFirstCallCdlNumber(' tx-12 34 ')==='TX1234');
console.log(`WAVE_A2_IDENTITY total=${total} failures=${failures}`);if(failures)throw new Error(`${failures} identity checks failed`);
