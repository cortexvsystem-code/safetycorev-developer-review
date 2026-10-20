import fs from 'node:fs';
const read=(p)=>fs.readFileSync(p,'utf8');
const layout=read('src/Layout.tsx');
const scope=read('src/scopeRouter.ts');
const os=read('src/r8OperatingSystems.tsx');
const companies=read('src/r3core.tsx');
const server=read('server.ts');
const pg=read('server/postgresRest.ts');
const firebaseToken=read('server/firebaseToken.ts');
const vercelState=read('api/r8/state.ts');
const migration=read('sql/migrations/001_r8_foundation.sql');
const vercel=read('vercel.json');
const checks=[];
const check=(name,ok)=>{checks.push([name,Boolean(ok)]);console.log(`${ok?'PASS':'FAIL'}  ${name}`)};

check('Carrier selector stays on current route',scope.includes('choosing a carrier changes SCOPE, never MODE') && !/function scopedModulePath[\s\S]{0,500}`\/carrier\/\$\{carrierId\}/.test(scope));
check('Global carrier switch only changes carrierId query',scope.includes("sp.set('carrierId',nextCarrierId)") && scope.includes("`${pathname}${q?`?${q}`:''}`"));
check('Layout has explicit Open Carrier Portal',layout.includes('Open Carrier Portal') && layout.includes('Open Portal in New Window'));
check('Search carrier result selects scope instead of portal',layout.includes("chooseCarrier(c.carrierId)") && !layout.includes("setSearch('');navigate(`/carrier/${c.carrierId}?tab=command`)"));
check('Carrier OS remembers admin return route',layout.includes('scv.returnToAdminRoute') && os.includes("sessionStorage.getItem('scv.returnToAdminRoute')"));
check('Portfolio carrier lane no longer double-click ejects to carrier OS',!companies.includes('onDoubleClick={()=>nav(`/carrier/${c.carrierId}?tab=${tabForDomain(domain)}`)}'));
check('Portfolio has explicit Select Scope action',companies.includes('Select Scope · Stay in Admin'));

// Critical R8 controls: no enabled JSX button should be rendered without an action.
const dead=[];
for(const tag of ['Button','button']){
  const rx=new RegExp(`<${tag}\\b([^>]*)>`,'g'); let m;
  while((m=rx.exec(os))){const a=m[1];if(!a.includes('onClick=')&&!a.includes('type="submit"')&&!a.includes("type='submit'")&&!a.includes('disabled')) dead.push({tag,at:m.index,text:m[0]});}
}
check('R8 operating-system control audit has zero dead buttons',dead.length===0);
check('New Lead is wired',os.includes('onClick={()=>setLeadOpen(true)}'));
check('Recruiting stage strip mutates workflow',os.includes('onClick={()=>setStage(x,i)}'));
check('Offer draft/save and signature actions are wired',os.includes('onClick={saveDraft}') && os.includes('onClick={send}'));
check('Referral eligibility review is wired',os.includes('onClick={()=>setReview(r)}'));
check('Training skill controls open detail',os.includes('onClick={()=>setSkill({label:l,value:v})}'));
check('Inspection Add/DataQs/CAP/RTS/Complete are wired',os.includes('onClick={()=>setAddOpen(true)}') && os.includes('DataQs Review') && os.includes('Create / Open CAP') && os.includes('Complete Review'));
check('Audit stages and KPI lenses are wired',os.includes('onClick={()=>setStage(x)}') && os.includes('onClick={()=>setEvidenceFilter(String(x[0]))}'));
check('Audit request/canonical/review actions are wired',os.includes('onClick={()=>setRequestOpen(true)}') && os.includes('Open Canonical Record') && os.includes('Mark Reviewed'));
check('Settings Preview is wired',os.includes('onClick={()=>setPreview(true)}'));
check('Carrier My Work contains interactive charts',os.includes('Open Work Composition') && os.includes('Operational Readiness Trend') && os.includes('onClick={(entry:any)=>entry?.workspace&&setWorkspace(entry.workspace)}'));

check('R8 PostgreSQL migration exists',migration.includes('create table if not exists r8_state_documents') && migration.includes('create table if not exists recruiting_leads') && migration.includes('create table if not exists roadside_inspections'));
check('Server exposes R8 state API',server.includes('/api/r8/state') && server.includes('upsertR8State'));
check('PostgreSQL bridge uses server-side service key',pg.includes('POSTGREST_SERVICE_KEY') && pg.includes('SUPABASE_SERVICE_ROLE_KEY') && !os.includes('SERVICE_ROLE_KEY'));
check('Client sends Firebase ID token for durable SQL calls',os.includes('currentUser?.getIdToken()') && os.includes('headers.Authorization=`Bearer ${token}`'));
check('Server verifies Firebase token signature and claims',firebaseToken.includes('createVerify') && firebaseToken.includes('securetoken.google.com') && firebaseToken.includes('claims.aud !== projectId'));
check('SQL API enforces carrier membership',pg.includes('assertCarrierAccess') && pg.includes('carrier_memberships?') && vercelState.includes('await assertCarrierAccess(user.uid, carrierId)'));
check('R8 UI hydrates and dual-writes durable state',os.includes('async function hydrate') && os.includes("fetch('/api/r8/state'"));
check('Vercel preserves API/functions before SPA fallback',vercel.includes('"handle": "filesystem"'));

const failed=checks.filter(([,ok])=>!ok);
console.log(`\n${checks.length-failed.length}/${checks.length} R8 workflow contract checks passed.`);
if(failed.length){console.log('Failed checks:',failed.map(([n])=>n).join(', '));process.exit(1)}
