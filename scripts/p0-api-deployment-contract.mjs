import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const required = ['/api/application', '/api/hiring', '/api/platform/capabilities', '/api/r8/state'];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist'].includes(entry.name) || entry.name.startsWith('.tmp-')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function handlerPath(endpoint) {
  return path.join(root, `${endpoint.replace(/^\/api\//, 'api/')}.ts`);
}

function explicitRewriteExists(endpoint) {
  const vercelPath = path.join(root, 'vercel.json');
  if (!fs.existsSync(vercelPath)) return false;
  const config = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
  const routes = Array.isArray(config.routes) ? config.routes : [];
  return routes.some(route => route?.src === endpoint && typeof route?.dest === 'string' && route.dest !== '/index.html');
}

function endpointDeployable(endpoint, exists = fs.existsSync) {
  return exists(handlerPath(endpoint)) || explicitRewriteExists(endpoint);
}

const discovered = new Set(required);
for (const file of walk(path.join(root, 'src'))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const match of text.matchAll(/\/api\/[A-Za-z0-9_./-]+/g)) discovered.add(match[0].replace(/\/$/, ''));
}

let failures = 0;
let checks = 0;
for (const endpoint of [...discovered].sort()) {
  checks++;
  if (!endpointDeployable(endpoint)) {
    failures++;
    console.error(`FAIL ${checks}: ${endpoint} has no deployable handler or explicit rewrite contract`);
  } else {
    console.log(`PASS ${checks}: ${endpoint} resolves to deployable handler/rewrite`);
  }
}
checks++;
const simulatedMissing = endpointDeployable('/api/hiring', candidate => candidate !== handlerPath('/api/hiring') && fs.existsSync(candidate));
if (simulatedMissing) {
  failures++;
  console.error(`FAIL ${checks}: simulated missing /api/hiring handler was not detected`);
} else {
  console.log(`PASS ${checks}: simulated missing /api/hiring handler fails deployment contract`);
}
console.log(`P0_API_DEPLOYMENT_CONTRACT total=${checks} failures=${failures}`);
if (failures) process.exit(1);
