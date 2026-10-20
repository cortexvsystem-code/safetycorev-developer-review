/**
 * SafetyCoreV SAFE-STEP 05 / 05B.1 real runtime transaction probe.
 * Requires a configured NON-PRODUCTION deployment. It intentionally fails fast when required
 * credentials are absent. It never fabricates provider or database success.
 */
const need = name => { const v=process.env[name]; if(!v) throw new Error(`BLOCKED_MISSING_ENV:${name}`); return v; };
const base=need('SAFE_STEP05_BASE_URL').replace(/\/$/,'');
const staffToken=need('SAFE_STEP05_STAFF_FIREBASE_ID_TOKEN');
const carrierId=need('SAFE_STEP05_CARRIER_ID');
const wrongCarrierId=need('SAFE_STEP05_WRONG_CARRIER_ID');
const stamp=Date.now().toString(36);
const strong={firstName:'Runtime',lastName:`Applicant-${stamp}`,phone:'(202-555-5500',email:`runtime.${stamp}@example.invalid`,cdlState:need('SAFE_STEP05_TEST_CDL_STATE'),cdlNumber:`${need('SAFE_STEP05_TEST_CDL_NUMBER')}-${stamp}`};
const results=[];
const record=(id,ok,detail)=>{results.push({id,status:ok?'PASS':'FAIL',detail}); console.log(`${ok?'PASS':'FAIL'} | ${id} | ${detail}`); if(!ok) process.exitCode=1};
const h={Authorization:`Bearer ${staffToken}`,'Content-Type':'application/json'};
async function req(action,{method='GET',body,headers={},cookie,query={}}={}){
  const u=new URL(`${base}/api/application`); u.searchParams.set('action',action); Object.entries(query).forEach(([k,v])=>u.searchParams.set(k,String(v)));
  const res=await fetch(u,{method,headers:{...headers,...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body),redirect:'manual'});
  const text=await res.text(); let json={}; try{json=text?JSON.parse(text):{}}catch{json={raw:text}}
  const setCookie=res.headers.get('set-cookie')||''; return {res,json,setCookie};
}
const staff=(a,o={})=>req(a,{...o,headers:{...h,...(o.headers||{})}});
try{
  // C/D: concurrent resolve with different retry keys but the same strong carrier-scoped CDL.
  const payload={carrierId,...strong,position:'CDL-A Driver',terminal:'TEST',source:'SAFE_STEP05_RUNTIME',recruiter:'Runtime'};
  const [r1,r2]=await Promise.all([
    staff('staff-resolve',{method:'POST',body:{...payload,idempotencyKey:`rt-${stamp}-AAAAAAAAAAAA`}}),
    staff('staff-resolve',{method:'POST',body:{...payload,idempotencyKey:`rt-${stamp}-BBBBBBBBBBBB`}}),
  ]);
  record('S02/S03 concurrent resolver HTTP',r1.res.ok&&r2.res.ok,`${r1.res.status}/${r2.res.status}`);
  const appId=r1.json?.application?.application_id, driverId=r1.json?.application?.driver_id;
  record('S02/S03 one canonical Driver/Application',appId&&driverId&&appId===r2.json?.application?.application_id&&driverId===r2.json?.application?.driver_id,`${driverId}/${appId}`);

  // A: invitation exchange race; exactly one wins.
  const invite=await staff('invite-create',{method:'POST',body:{applicationId:appId,carrierId}});
  record('S08 invitation READY_TO_SEND/MANUAL_PATH',invite.res.ok&&invite.json?.status==='READY_TO_SEND'&&invite.json?.deliveryState==='MANUAL_PATH',`${invite.res.status} ${invite.json?.status}/${invite.json?.deliveryState}`);
  const raw=invite.json?.token;
  const [x1,x2]=await Promise.all([req('applicant-exchange',{method:'POST',body:{token:raw},headers:{'Content-Type':'application/json'}}),req('applicant-exchange',{method:'POST',body:{token:raw},headers:{'Content-Type':'application/json'}})]);
  const winners=[x1,x2].filter(x=>x.res.ok), losers=[x1,x2].filter(x=>!x.res.ok);
  record('S09 atomic invitation exchange exactly one wins',winners.length===1&&losers.length===1,`${x1.res.status}/${x2.res.status}`);
  let cookie=(winners[0]?.setCookie||'').split(';')[0];
  record('S08 applicant HttpOnly session cookie returned',Boolean(cookie&&/scv_app_session=/.test(cookie)),cookie?'cookie present':'missing');

  // A5/A11/A12 recovery: emulate response/session loss, staff reissues same application.
  const reissue=await staff('invite-reissue',{method:'POST',body:{applicationId:appId,carrierId}});
  record('S10/S11/S12 controlled reissue targets same application',reissue.res.ok&&reissue.json?.applicationId===appId&&reissue.json?.driverId===driverId,`${reissue.res.status} ${reissue.json?.applicationId}`);
  const oldSession=await req('applicant-read',{cookie});
  record('Reissue revokes prior applicant session',oldSession.res.status===401,`${oldSession.res.status} ${oldSession.json?.code||''}`);
  const nx=await req('applicant-exchange',{method:'POST',body:{token:reissue.json?.token},headers:{'Content-Type':'application/json'}});
  cookie=(nx.setCookie||'').split(';')[0];
  record('S10/S11/S12 replacement access establishes same application',nx.res.ok&&nx.json?.applicationId===appId&&nx.json?.driverId===driverId,`${nx.res.status}`);

  // Canonical read/save/reopen and malicious draft sanitization.
  const read0=await req('applicant-read',{cookie});
  record('S22 canonical applicant read',read0.res.ok&&read0.json?.application?.application_id===appId,`${read0.res.status}`);
  const rev=read0.json?.revision;
  const malicious={...(read0.json?.payload||{}),submitted:true,fields:{...(read0.json?.payload?.fields||{}),firstName:'Runtime-Edited'},nested:{profile:{ssn:'111-22-3333',socialSecurityNumber:'111223333'}}};
  const save1=await req('applicant-save',{method:'POST',cookie,headers:{'Content-Type':'application/json'},body:{expectedRevision:rev,payload:malicious}});
  record('S19 malicious submitted=true cannot submit',save1.res.ok&&save1.json?.application?.status!=='SUBMITTED'&&save1.json?.payload?.submitted===false,`${save1.res.status} ${save1.json?.application?.status}`);
  const serialized=JSON.stringify(save1.json?.payload||{}).toLowerCase();
  record('S20 protected SSN-like keys do not persist',!serialized.includes('111-22-3333')&&!serialized.includes('111223333')&&!serialized.includes('socialsecurity')&&!/"ssn"/.test(serialized),'payload scrubbed');
  const read1=await req('applicant-read',{cookie});
  record('S22/S23 save-refresh-reopen same canonical application',read1.res.ok&&read1.json?.application?.application_id===appId&&read1.json?.application?.driver_id===driverId&&read1.json?.payload?.fields?.firstName==='Runtime-Edited',`${read1.res.status} rev=${read1.json?.revision}`);

  // D stale save: same revision, first succeeds, second must conflict and not overwrite.
  const n=read1.json?.revision;
  const pA={...read1.json.payload,fields:{...read1.json.payload.fields,city:'Conflict-A'}};
  const pB={...read1.json.payload,fields:{...read1.json.payload.fields,city:'Conflict-B'}};
  const a=await req('applicant-save',{method:'POST',cookie,headers:{'Content-Type':'application/json'},body:{expectedRevision:n,payload:pA}});
  const b=await req('applicant-save',{method:'POST',cookie,headers:{'Content-Type':'application/json'},body:{expectedRevision:n,payload:pB}});
  record('S27 stale write receives 409',a.res.ok&&b.res.status===409&&b.json?.code==='STALE_REVISION',`${a.res.status}/${b.res.status} ${b.json?.code||''}`);
  const after=await req('applicant-read',{cookie});
  record('S27 stale write does not overwrite newer server value',after.json?.payload?.fields?.city==='Conflict-A',String(after.json?.payload?.fields?.city));

  // Security negatives.
  const unauth=await req('staff-read',{query:{applicationId:appId,carrierId}});
  record('S17 unauthenticated staff call rejected',unauth.res.status===401,`${unauth.res.status}`);
  const wrong=await staff('staff-read',{query:{applicationId:appId,carrierId:wrongCarrierId}});
  record('S16/S30 wrong-carrier staff route/save boundary fails closed',[401,403,404].includes(wrong.res.status),`${wrong.res.status}`);
  const applicantToStaff=await req('staff-read',{cookie,query:{applicationId:appId,carrierId}});
  record('S18 applicant session cannot call staff endpoint',applicantToStaff.res.status===401,`${applicantToStaff.res.status}`);
  const invalid=await req('applicant-exchange',{method:'POST',body:{token:'not-a-valid-applicant-token-at-all'},headers:{'Content-Type':'application/json'}});
  record('S15 invalid invitation rejected',[400,401].includes(invalid.res.status),`${invalid.res.status}`);
  const malformed=await req('applicant-save',{method:'POST',cookie,headers:{'Content-Type':'application/json'},body:{expectedRevision:'nope',payload:[]}});
  record('S21 malformed revision/shape rejected',malformed.res.status===400,`${malformed.res.status}`);

  console.log(`RUNTIME_TOTAL PASS=${results.filter(x=>x.status==='PASS').length} FAIL=${results.filter(x=>x.status==='FAIL').length}`);
} catch(error){
  console.error(error?.stack||error);
  process.exitCode=2;
}
