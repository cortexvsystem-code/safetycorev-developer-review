import { spawnSync } from 'node:child_process';

const commands = [
  'test:p0:api-deployment-contract',
  'test:p0:hiring-api-adapter',
  'test:p0:error-correlation',
  'test:safe-step06a:wave-c-c01a:all',
];
let failures = 0;
for (const script of commands) {
  console.log(`\n===== npm run ${script} =====`);
  const result = spawnSync('npm', ['run', script], { stdio: 'inherit', shell: false });
  if (result.status !== 0) failures++;
}
if (failures) {
  console.error(`P0_RUNTIME_SPINE FAIL ${failures}/${commands.length} command(s)`);
  process.exit(1);
}
console.log(`\nP0_RUNTIME_SPINE PASS ${commands.length}/${commands.length}`);
