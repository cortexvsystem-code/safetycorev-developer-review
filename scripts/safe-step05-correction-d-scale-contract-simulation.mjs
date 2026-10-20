// Supporting executable scale-contract simulation for SAFE-STEP 05 / 05B.1 Correction-D.
// This deliberately does NOT claim PostgreSQL runtime proof. The real RPC/race SQL remains BLOCKED until a non-production DB is available.
let pass=0, fail=0;
const check=(name,ok,detail='')=>{console.log(`${ok?'PASS':'FAIL'} | ${name}${detail?` | ${detail}`:''}`); ok?pass++:fail++;};

const norm=s=>String(s||'').trim().toLowerCase();
const digits=s=>String(s||'').replace(/\D/g,'').slice(-10);
function score(d,q){
  let n=0;
  if(q.cdlNumber&&q.cdlState&&norm(d.cdlState)===norm(q.cdlState)&&norm(d.cdlNumber).replace(/[^a-z0-9]/g,'')===norm(q.cdlNumber).replace(/[^a-z0-9]/g,'')) n+=100;
  if(q.phone&&digits(d.phone)===digits(q.phone)) n+=40;
  if(q.email&&norm(d.email)===norm(q.email)) n+=40;
  if(q.firstName&&q.lastName&&norm(d.firstName)===norm(q.firstName)&&norm(d.lastName)===norm(q.lastName)) n+=20;
  if(q.dob&&d.dob===q.dob) n+=30;
  if(q.city&&q.state&&norm(d.city)===norm(q.city)&&norm(d.state)===norm(q.state)) n+=8;
  return Math.min(100,n);
}
function serverCandidateMirror(rows,q,limit=20){return rows.map(d=>({d,score:score(d,q)})).filter(x=>x.score>=20).sort((a,b)=>b.score-a.score||a.d.id.localeCompare(b.d.id)).slice(0,limit);}

const drivers=Array.from({length:1200},(_,i)=>({id:`DRV-${String(i+1).padStart(4,'0')}`,firstName:`Driver${i+1}`,lastName:'Example',phone:`956555${String(i).padStart(4,'0')}`,email:`d${i+1}@example.test`,dob:'1980-01-01',city:'Hidalgo',state:'TX',cdlState:'TX',cdlNumber:`X${i+1}`}));
drivers[741]={...drivers[741],firstName:'Miguel',lastName:'Garcia',phone:'202-555-0700',email:'review-fo3lpu@example.invalid',dob:'1985-04-12',city:'Mission',state:'TX',cdlNumber:'MG742'};
const candidates=serverCandidateMirror(drivers,{firstName:'Miguel',lastName:'Garcia',phone:'202-555-0700',dob:'1985-04-12',city:'Mission',state:'TX'});
check('A 1,000+ population candidate search reaches record beyond 500',candidates[0]?.d.id==='DRV-0742',`top=${candidates[0]?.d.id||'none'}`);
check('A weak identity search returns candidate for human resolution, not auto-merge',candidates.length>0&&candidates[0].score<100,`score=${candidates[0]?.score}`);
check('A scale fixture contains more than 1,000 Drivers',drivers.length>=1000,`drivers=${drivers.length}`);

const applications=Array.from({length:620},(_,i)=>({id:`APP-${String(i+1).padStart(4,'0')}`,updated:620-i}));
const pageSize=100;
const pages=[];
for(let page=1;;page++){
  const start=(page-1)*pageSize;
  const items=applications.slice(start,start+pageSize);
  if(!items.length) break;
  pages.push({page,items,total:applications.length,hasMore:start+items.length<applications.length});
}
const flattened=pages.flatMap(p=>p.items.map(x=>x.id));
check('B >250 applications require explicit continuation',applications.length>250&&pages.length>3,`apps=${applications.length} pages=${pages.length}`);
check('B page continuity returns every application exactly once',flattened.length===applications.length&&new Set(flattened).size===applications.length,`returned=${flattened.length}`);
check('B final page correctly clears hasMore',pages.at(-1)?.hasMore===false);
check('B middle page correctly keeps hasMore',pages[2]?.hasMore===true);

const aggregateState=(successes,failures)=>successes>0&&failures>0?'PARTIAL_SOURCE':successes>0?'READY':'SOURCE_UNAVAILABLE';
check('I ALL-carrier aggregate exposes PARTIAL_SOURCE',aggregateState(8,2)==='PARTIAL_SOURCE');
check('I ALL-carrier aggregate exposes READY only with no failures',aggregateState(10,0)==='READY');
check('I ALL-carrier aggregate exposes SOURCE_UNAVAILABLE when all fail',aggregateState(0,10)==='SOURCE_UNAVAILABLE');

const openStatuses=['DRAFT','IN_PROGRESS','CORRECTION_REQUIRED','RETURNED_FOR_CORRECTION','UNDER_REVIEW'];
check('G canonical open status fixture contains five states',openStatuses.length===5);
check('H UNDER_REVIEW is represented as active open work',openStatuses.includes('UNDER_REVIEW'));

console.log(`TOTAL | PASS=${pass} FAIL=${fail}`);
if(fail) throw new Error('Correction-D scale-contract simulation failed');
