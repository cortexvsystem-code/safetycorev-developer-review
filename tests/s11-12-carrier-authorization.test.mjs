import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const source = readFileSync('server/postgresRest.ts','utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const carrierA={carrier_id:'C-A',tenant_id:'TNT-A',status:'ACTIVE'};
const carrierA2={carrier_id:'C-A2',tenant_id:'TNT-A',status:'ACTIVE'};
const carrierB={carrier_id:'C-B',tenant_id:'TNT-B',status:'ACTIVE'};
const fixture={carriers:[carrierA,carrierA2,carrierB],users:[{user_id:'U-1',firebase_uid:'firebase-U-1',status:'ACTIVE'}]};
const direct={membership_id:'M-A',user_id:'U-1',tenant_id:'TNT-A',carrier_id:'C-A',role_code:'SAFETY_DIRECTOR',active:true};
const wideA={...direct,membership_id:'M-WIDE-A',carrier_id:null};
const wideB={...direct,membership_id:'M-WIDE-B',tenant_id:'TNT-B',carrier_id:null};
const response=rows=>({ok:true,status:200,json:async()=>rows,text:async()=>JSON.stringify(rows)});
function guardFor({memberships=[direct],carriers=fixture.carriers,users=fixture.users,configured=true}={}){
  const calls=[];
  const mockedFetch=async url=>{
    const parsed=new URL(url);const table=parsed.pathname.split('/').pop();calls.push(table);
    const params=parsed.searchParams;
    if(table==='carriers')return response(carriers.filter(x=>params.get('carrier_id')===`eq.${x.carrier_id}`));
    if(table==='platform_users')return response(users.filter(x=>params.get('firebase_uid')===`eq.${x.firebase_uid}`));
    if(table==='carrier_memberships')return response(memberships.filter(x=>params.get('user_id')===`eq.${x.user_id}`&&x.active===true));
    throw Error('Unexpected REST route '+table);
  };
  const exports={},module={exports};
  runInNewContext(compiled,{exports,module,fetch:mockedFetch,process:{env:configured?{SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'MOCK-LOCAL-ONLY'}:{}},URL,encodeURIComponent,Error,Boolean,String,JSON});
  return {assertAccess:exports.assertCarrierAccess,calls};
}
let n=0;async function check(name,options,carrier,allowed,status=403){
  const {assertAccess,calls}=guardFor(options);
  if(allowed){await assertAccess('firebase-U-1',carrier);assert.deepEqual(calls,['carriers','platform_users','carrier_memberships'])}
  else {await assert.rejects(()=>assertAccess('firebase-U-1',carrier),err=>err.status===status&&!/TNT-A|TNT-B|C-A|C-B|MOCK-LOCAL-ONLY/.test(err.message));}
  console.log(`PASS ${++n}: ${name}`);
}
await check('direct carrier A allowed',{memberships:[direct]},'C-A',true);
await check('tenant-wide A grant allowed for same-tenant carrier A2',{memberships:[wideA]},'C-A2',true);
await check('tenant A wide scope cannot access tenant B',{memberships:[wideA]},'C-B',false);
await check('tenant B wide scope cannot access tenant A',{memberships:[wideB]},'C-A',false);
await check('separate A and B memberships authorize their respective carriers',{memberships:[wideA,wideB]},'C-B',true);
await check('carrier A direct grant cannot read carrier A2',{memberships:[direct]},'C-A2',false);
await check('inactive membership denied',{memberships:[{...direct,active:false}]},'C-A',false);
await check('unknown Firebase platform user denied',{users:[]},'C-A',false);
await check('inactive platform user denied',{users:[{...fixture.users[0],status:'INACTIVE'}]},'C-A',false);
await check('carrier nonexistent denied',{},'C-X',false);
await check('inactive carrier denied',{carriers:[{...carrierA,status:'INACTIVE'}]},'C-A',false);
await check('inconsistent membership tenant/carrier denied',{memberships:[{...direct,tenant_id:'TNT-B'}]},'C-A',false);
await check('empty role code denied',{memberships:[{...direct,role_code:''}]},'C-A',false);
await check('missing authoritative database fails closed',{configured:false},'C-A',false,503);
{
  const {assertAccess}=guardFor({memberships:[wideA]});
  await assert.rejects(()=>assertAccess('', 'C-A'),e=>e.status===403);
  await assert.rejects(()=>assertAccess('firebase-U-1', null),e=>e.status===403);
  console.log(`PASS ${++n}: missing identities denied without selecting fallback tenant`);
}
console.log(`S11.12 real guard behavioral regression PASS ${n}/${n}; mocked REST / no database access`);
