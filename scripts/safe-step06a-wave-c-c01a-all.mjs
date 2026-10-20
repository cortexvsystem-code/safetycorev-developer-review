import { spawnSync } from 'child_process';
const commands=[
 'test:safe-step06a:source','test:safe-step06a:domain','test:safe-step06a:sql','test:safe-step06a:e2e',
 'test:safe-step06a:task01:interaction','test:safe-step06a:task01:navigation','test:safe-step06a:task01:fixtures','test:safe-step06a:task01:source',
 'test:safe-step06a:wave-a2:first-call','test:safe-step06a:wave-a2:identity','test:safe-step06a:wave-a2:rehire','test:safe-step06a:wave-a2:fixtures','test:safe-step06a:wave-a2:source','test:safe-step06a:wave-a2:sql',
 'test:safe-step06a:wave-b:registry','test:safe-step06a:wave-b:access','test:safe-step06a:wave-b:save-resume','test:safe-step06a:wave-b:submit','test:safe-step06a:wave-b:correction','test:safe-step06a:wave-b:navigation','test:safe-step06a:wave-b:fixtures','test:safe-step06a:wave-b:source','test:safe-step06a:wave-b:sql','test:safe-step06a:wave-b:controls',
 'test:safe-step06a:addendum:domain','test:safe-step06a:addendum:source','test:safe-step06a:addendum:sql','test:safe-step06a:addendum:fixtures',
 'test:safe-step06a:correction01:domain','test:safe-step06a:correction01:sql','test:safe-step06a:correction01:security','test:safe-step06a:correction01:fixtures',
 'test:safe-step06a:wave-c:screening','test:safe-step06a:wave-c:safety','test:safe-step06a:wave-c:offer','test:safe-step06a:wave-c:preemployment','test:safe-step06a:wave-c:hire','test:safe-step06a:wave-c:rehire','test:safe-step06a:wave-c:navigation','test:safe-step06a:wave-c:fixtures','test:safe-step06a:wave-c:sql','test:safe-step06a:wave-c:source',
 'test:safe-step06a:wave-c-c01:handoff','test:safe-step06a:wave-c-c01:provenance','test:safe-step06a:wave-c-c01:authority','test:safe-step06a:wave-c-c01:sql','test:safe-step06a:wave-c-c01:fixtures','test:safe-step06a:wave-c-c01:source',
 'test:safe-step06a:wave-c-c01a:mutation-boundary','test:safe-step06a:wave-c-c01a:authority','test:safe-step06a:wave-c-c01a:sql','test:safe-step06a:wave-c-c01a:fixtures','test:safe-step06a:wave-c-c01a:source'
];
let passed=0;
for(const c of commands){ console.log(`\n===== npm run ${c} =====`); const r=spawnSync('npm',['run',c],{stdio:'inherit'}); if(r.status!==0){console.error(`CUMULATIVE PROOF FAIL at ${c}`);process.exit(r.status||1)} passed++; }
console.log(`\nWAVE C C01A CUMULATIVE PROOF PASS ${passed}/${commands.length}`);
