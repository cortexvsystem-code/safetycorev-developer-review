import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const migrationPath = path.join(root, 'sql/migrations/006_safe_step05_correction_d_scale_safe_hiring.sql');
const serverPath = path.join(root, 'server/applicationTransaction.ts');
const runtimePath = path.join(root, 'tests/runtime/safe-step05-correction-d-scale-and-race.sql');
const sql = fs.readFileSync(migrationPath, 'utf8');
const server = fs.readFileSync(serverPath, 'utf8');
const runtime = fs.readFileSync(runtimePath, 'utf8');

function balancedSlice(text, openIndex) {
  if (text[openIndex] !== '(') throw new Error(`expected ( at ${openIndex}`);
  let depth = 0;
  let quote = null;
  for (let i=openIndex; i<text.length; i++) {
    const ch=text[i]; const prev=text[i-1];
    if (quote) {
      if (ch===quote && prev!=='\\') quote=null;
      continue;
    }
    if (ch==="'" || ch==='"') { quote=ch; continue; }
    if (ch==='(') depth++;
    if (ch===')') {
      depth--;
      if (depth===0) return {inner:text.slice(openIndex+1,i), end:i};
    }
  }
  throw new Error('unbalanced parentheses');
}

function splitTopLevel(inner) {
  const out=[]; let start=0; let depth=0; let quote=null;
  for (let i=0;i<inner.length;i++) {
    const ch=inner[i], prev=inner[i-1];
    if (quote) { if (ch===quote && prev!=='\\') quote=null; continue; }
    if (ch==="'" || ch==='"') { quote=ch; continue; }
    if (ch==='(' || ch==='[' || ch==='{') depth++;
    else if (ch===')' || ch===']' || ch==='}') depth--;
    else if (ch===',' && depth===0) { out.push(inner.slice(start,i).trim()); start=i+1; }
  }
  const tail=inner.slice(start).trim(); if (tail) out.push(tail);
  return out;
}

function functionSignature(text, name) {
  const marker = `create or replace function ${name}`;
  const start=text.toLowerCase().indexOf(marker.toLowerCase());
  if (start<0) throw new Error(`function ${name} not found`);
  const open=text.indexOf('(', start+marker.length);
  const {inner,end}=balancedSlice(text, open);
  const params=splitTopLevel(inner).map(part => {
    const m=part.match(/^([A-Za-z_][A-Za-z0-9_]*)\s+/);
    if (!m) throw new Error(`cannot parse parameter in ${name}: ${part}`);
    return {name:m[1], declaration:part};
  });
  return {params, start, signatureEnd:end};
}

function allFunctionSignatures(text) {
  const rx=/create\s+or\s+replace\s+function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/ig;
  const out=[]; let m;
  while ((m=rx.exec(text))) out.push({name:m[1], ...functionSignature(text,m[1])});
  return out;
}

function functionBody(text,name) {
  const sig=functionSignature(text,name);
  const as=text.indexOf('as $$',sig.signatureEnd);
  if (as<0) throw new Error(`AS $$ not found for ${name}`);
  const end=text.indexOf('$$;',as+5);
  if (end<0) throw new Error(`body end not found for ${name}`);
  return text.slice(as+5,end);
}

function firstCallArgs(text,name) {
  const idx=text.indexOf(`${name}(`);
  if (idx<0) throw new Error(`call ${name}(...) not found`);
  const open=text.indexOf('(',idx);
  return splitTopLevel(balancedSlice(text,open).inner).map(x=>x.trim());
}

const expectedSearch = [
  'p_carrier_id','p_first_name','p_last_name','p_phone','p_email',
  'p_dob','p_city','p_state','p_cdl_state','p_cdl_number','p_limit'
];
const expectedPositional = [
  'p_carrier_id','p_first_name','p_last_name','p_phone','p_email',
  'p_dob','p_city','p_state','p_cdl_state','p_cdl_number','20'
];

const checks=[];
function check(label, ok, detail='') { checks.push({label,ok,detail}); }

for (const sig of allFunctionSignatures(sql)) {
  const names=sig.params.map(p=>p.name);
  const dup=[...new Set(names.filter((n,i)=>names.indexOf(n)!==i))];
  check(`function ${sig.name} has no duplicate named parameters`, dup.length===0, dup.join(', '));
}

const searchSig=functionSignature(sql,'search_driver_identity_candidates_scale_safe').params.map(p=>p.name);
check('identity-search function signature exactly matches intended ordered contract', JSON.stringify(searchSig)===JSON.stringify(expectedSearch), JSON.stringify(searchSig));
check('identity-search expected parameters are all present exactly once', expectedSearch.every(n=>searchSig.filter(x=>x===n).length===1), JSON.stringify(searchSig));

for (const resolver of ['resolve_driver_application_atomic_v2','resolve_existing_driver_application_atomic_v2']) {
  const args=firstCallArgs(functionBody(sql,resolver),'search_driver_identity_candidates_scale_safe');
  check(`${resolver} positional identity-search call matches signature`, JSON.stringify(args)===JSON.stringify(expectedPositional), JSON.stringify(args));
}

const rpcMarker="'rpc/search_driver_identity_candidates_scale_safe'";
const rpcIdx=server.indexOf(rpcMarker);
if (rpcIdx<0) throw new Error('server identity-search RPC not found');
const bodyIdx=server.indexOf('body:',rpcIdx);
const bodyOpen=server.indexOf('{',bodyIdx);
let depth=0, bodyEnd=-1;
for (let i=bodyOpen;i<server.length;i++) { if(server[i]==='{') depth++; else if(server[i]==='}') { depth--; if(depth===0){bodyEnd=i;break;} } }
if(bodyEnd<0) throw new Error('server RPC body object not closed');
const body=server.slice(bodyOpen+1,bodyEnd);
const bodyKeys=[...body.matchAll(/\b(p_[A-Za-z0-9_]+)\s*:/g)].map(m=>m[1]);
check('server PostgREST RPC body names all exist in migration signature', bodyKeys.every(k=>expectedSearch.includes(k)), JSON.stringify(bodyKeys));
check('server PostgREST RPC body supplies every intended identity-search parameter', expectedSearch.every(k=>bodyKeys.includes(k)), JSON.stringify(bodyKeys));
check('server PostgREST RPC body has no duplicate parameter keys', new Set(bodyKeys).size===bodyKeys.length, JSON.stringify(bodyKeys));

const runtimeArgs=firstCallArgs(runtime,'search_driver_identity_candidates_scale_safe');
check('runtime scale SQL positional identity-search call matches signature', runtimeArgs.length===expectedSearch.length && runtimeArgs[0].includes('TEST-CARRIER') && runtimeArgs[runtimeArgs.length-1]==='20', JSON.stringify(runtimeArgs));

let pass=0;
for (const c of checks) {
  console.log(`${c.ok?'PASS':'FAIL'}: ${c.label}${c.detail?` :: ${c.detail}`:''}`);
  if(c.ok) pass++;
}
console.log(`TOTAL: ${pass}/${checks.length} PASS`);
if(pass!==checks.length) process.exit(1);
