import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, BadgeCheck, BookOpenCheck, ClipboardCheck, Copy, Download, FileCheck2,
  FileText, IdCard, Link2, Printer, Send, ShieldCheck, Truck, UploadCloud
} from 'lucide-react';
import { Badge, Button, Table, Td, Th } from './components/UI';
import { driverMasters360 } from './phase4f';

const RECORDS_KEY='scv.phase4h.driverRecords.v1';
const APPS_KEY='scv.phase4h.driverApplications.v1';
const DOCS_KEY='scv.phase4h.documentIntake.v1';

function load<T>(key:string,fallback:T):T{try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback}catch{return fallback}}
function statusTone(v:string){if(/CURRENT|COMPLETE|APPROVED|READY|VERIFIED|ACTIVE/.test(v))return 'success';if(/HOLD|EXPIRED|BLOCK|MISSING/.test(v))return 'error';if(/DUE|REVIEW|PENDING|WATCH|CONDITIONAL/.test(v))return 'warning';return 'info'}

function findDriver(driverId:string){
  const staticDriver=driverMasters360.find(d=>d.id===driverId);
  if(staticDriver)return {id:staticDriver.id,name:staticDriver.name,carrier:staticDriver.carrier,carrierId:staticDriver.carrierId,terminal:staticDriver.terminal,status:staticDriver.status,qualification:staticDriver.qualification,dispatch:staticDriver.dispatch,medical:staticDriver.medical,cdl:staticDriver.cdl,source:'Driver 360'};
  const records=load<any[]>(RECORDS_KEY,[]);
  const r=records.find(x=>x.masterId===driverId||x.id===driverId);
  if(r)return {id:r.masterId||r.id,applicationRecordId:r.id,name:`${r.firstName||''} ${r.lastName||''}`.trim(),carrier:r.carrier,carrierId:r.carrierId,terminal:r.terminal,status:r.status||r.stage,qualification:r.safetyDecision||'PROCESSING',dispatch:r.operationsRelease==='APPROVED'?'READY':'HOLD',medical:'Pending source verification',cdl:r.cdlNumber||'Pending',source:'Recruiting lifecycle'};
  return {id:driverId,name:'Driver Record',carrier:'Carrier',carrierId:'CAR-500',terminal:'—',status:'REVIEW',qualification:'REVIEW',dispatch:'HOLD',medical:'—',cdl:'—',source:'Unknown'};
}

export function DriverDqBinderView(){
  const {driverId='',carrierId:routeCarrierId}=useParams(); const nav=useNavigate(); const [sp]=useSearchParams(); const driver=findDriver(driverId); const carrierId=routeCarrierId||sp.get('carrierId')||driver.carrierId; const portalLocked=sessionStorage.getItem('scv.carrierPortalLock')===carrierId; const carrierBase=portalLocked?`/carrier-portal/${carrierId}`:`/carrier/${carrierId}`; const printMode=sp.get('print')==='1'; React.useEffect(()=>{if(printMode){const t=window.setTimeout(()=>window.print(),350);return()=>window.clearTimeout(t)}},[printMode]);
  const docs=load<any[]>(DOCS_KEY,[]).filter(d=>d.driverId===driverId||d.driverId===driver.applicationRecordId);
  const apps=load<Record<string,any>>(APPS_KEY,{}); const app=driver.applicationRecordId?apps[driver.applicationRecordId]:undefined;
  const requirements=[
    ['Employment Application',app?.submitted?'COMPLETE':'REVIEW',app?.submitted?'Signed application snapshot':'Application / Driver Portal','49 CFR 391.21'],
    ['Initial MVR','PENDING','MVR / licensing source','49 CFR 391.23'],
    ['Previous Employer / VOE','REVIEW','Investigation history / attempts','49 CFR 391.23 / 391.53'],
    ['CDL / License','CURRENT',driver.cdl,'49 CFR 391.11 / 391.51'],
    ['Medical Qualification','WATCH',driver.medical,'49 CFR 391.41 / 391.51'],
    ['Road Test / Equivalent','PENDING','Safety qualification record','49 CFR 391.31 / 391.33'],
    ['Pre-employment D&A','PENDING','Restricted D&A program','49 CFR 382.301'],
    ['Clearinghouse Pre-employment','PENDING','Restricted D&A program','49 CFR 382.701(a)'],
    ['Annual MVR / Review','DUE','Rolling annual control','49 CFR 391.25'],
    ['Annual Clearinghouse','PENDING','Rolling annual control','49 CFR 382.701(b)'],
  ];
  return <div className="rcv-print-page">
    <div className="rcv-toolbar no-print"><Button variant="outline" onClick={()=>nav(carrierId?`/carrier/${carrierId}?tab=dq`:'/drivers')}><ArrowLeft size={13}/> {carrierId?'Back to Carrier DQ':'Back to Drivers'}</Button><Button variant="outline" onClick={()=>nav(`${carrierBase}?tab=command`)}>Carrier Command</Button><div className="grow"/><Button variant="outline" onClick={()=>window.print()}><Printer size={13}/> Open PDF / Print Packet</Button><Button onClick={()=>navigator.clipboard?.writeText(window.location.href.replace('&print=1','').replace('?print=1',''))}><Copy size={13}/> Copy Secure View Link</Button></div>
    <header className="rcv-binder-hero"><div className="rcv-binder-icon"><IdCard/></div><div><span>COMPLETE DRIVER QUALIFICATION BINDER</span><h1>{driver.name}</h1><p>{driver.id} · {driver.carrier} · {driver.terminal}</p></div><div className="rcv-binder-status"><span>QUALIFICATION</span><Badge variant={statusTone(driver.qualification) as any}>{driver.qualification}</Badge><span>DISPATCH</span><Badge variant={statusTone(driver.dispatch) as any}>{driver.dispatch}</Badge></div></header>
    <section className="rcv-summary-grid"><div><span>Requirement Controls</span><b>{requirements.length}</b><small>entire binder on one page</small></div><div><span>Uploaded Evidence</span><b>{docs.length}</b><small>active + review history</small></div><div><span>Application</span><b>{app?.submitted?'SUBMITTED':'REVIEW'}</b><small>{app?.applicationId||'lifecycle linked'}</small></div><div><span>Audit State</span><b>VERSIONED</b><small>no folder-by-folder hunt</small></div></section>
    <section className="rcv-sheet"><div className="rcv-sheet-head"><div><ShieldCheck/><span><b>DQ Requirement Ledger</b><small>Requirement, evidence, status and regulatory/program basis together</small></span></div></div><Table><thead><tr><Th>Requirement</Th><Th>Status</Th><Th>Evidence / Source</Th><Th>Basis</Th><Th>Action</Th></tr></thead><tbody>{requirements.map(r=><tr key={r[0]}><Td><b>{r[0]}</b></Td><Td><Badge variant={statusTone(r[1]) as any}>{r[1]}</Badge></Td><Td>{r[2]}</Td><Td><small>{r[3]}</small></Td><Td><Button size="sm" variant="outline" className="no-print" onClick={()=>nav(`/driver-intake?driverId=${encodeURIComponent(driver.applicationRecordId||driver.id)}`)}>Open Evidence</Button></Td></tr>)}</tbody></Table></section>
    <section className="rcv-sheet"><div className="rcv-sheet-head"><div><FileCheck2/><span><b>All DQ Evidence</b><small>One printable/readable evidence index instead of opening every folder</small></span></div><Button className="no-print" variant="outline" onClick={()=>nav(`/driver-intake?driverId=${encodeURIComponent(driver.applicationRecordId||driver.id)}`)}><UploadCloud size={12}/> Upload / Update</Button></div>{docs.length?<Table><thead><tr><Th>Document</Th><Th>Type / Folder</Th><Th>Version</Th><Th>Review</Th><Th>Verification</Th><Th>Source</Th></tr></thead><tbody>{docs.map((d:any)=><tr key={d.id}><Td><b>{d.name}</b></Td><Td>{d.candidateType}<small>{d.folder}</small></Td><Td>v{d.version||1}</Td><Td><Badge variant={statusTone(d.reviewStatus||'REVIEW') as any}>{d.reviewStatus||'REVIEW'}</Badge></Td><Td><small>{d.verificationStatus||'Human/source validation'}</small></Td><Td>{d.sourceActor||'Uploaded evidence'}</Td></tr>)}</tbody></Table>:<div className="rcv-empty"><FileText/><b>No uploaded evidence in this browser prototype yet.</b><p>The binder still shows all applicable requirement controls so missing evidence is visible rather than hidden by empty folders.</p></div>}</section>
    <footer className="rcv-print-foot">SafetyCoreV · Driver DQ Binder · generated {new Date().toLocaleString()} · document presence does not automatically equal qualification.</footer>
  </div>
}

const permitDocs=[
  ['VEHICLE','Cab Card / Vehicle Registration','Current registration','CURRENT','Truck / tractor registration'],
  ['VEHICLE','IRP Apportioned Cab Card','Current registration year','CURRENT','If apportioned / applicable'],
  ['FUEL','IFTA License / In-Cab Credential','Current license year','CURRENT','If IFTA applies'],
  ['INSURANCE','Proof of Auto Liability Insurance','Current policy term','CURRENT','In-vehicle proof / state or operating requirement'],
  ['INSPECTION','Periodic / Annual Inspection Evidence','Current annual inspection','CURRENT','49 CFR 396.17(c) proof on vehicle'],
  ['PERMIT','State / Weight-Distance / Fuel Permits','By operating jurisdiction','REVIEW','Only when applicable to route / jurisdiction'],
  ['ELD','ELD Driver User Manual','Current ELD version','CURRENT','49 CFR 395.22(h)(1)'],
  ['ELD','ELD Data Transfer / Safety Official Instructions','Current ELD version','CURRENT','49 CFR 395.22(h)(2)'],
  ['ELD','ELD Malfunction Reporting & Recordkeeping Instructions','Current ELD version','CURRENT','49 CFR 395.22(h)(3)'],
  ['ELD','Blank RODS Graph-Grids — minimum 8 days','8-day supply','CURRENT','49 CFR 395.22(h)(4)'],
  ['CONDITIONAL','Lease / Operating Document','Current version','REVIEW','Include only when legally/operationally applicable'],
];
const officeOnlyDocs=[
  ['UCR Registration / Receipt','Carrier compliance record — no UCR credential is required in the truck'],
  ['Form MCS-90','Insurance-policy endorsement; not an individual vehicle permit-book document for ordinary U.S.-domiciled operations'],
  ['Form 2290 / Schedule 1','Tax / registration support record; keep in carrier compliance files unless a specific operation/jurisdiction requires proof'],
  ['MCS-150 / Operating authority administration','Carrier registration / back-office compliance'],
  ['CAP / training / maintenance follow-ups','Operational work queues — NEVER part of the truck permit book'],
];

export function UnitPermitBookView(){
  const {unitId='ATL-204'}=useParams(); const nav=useNavigate(); const [sp]=useSearchParams(); const carrierId=sp.get('carrierId')||'CAR-500'; const portalLocked=sessionStorage.getItem('scv.carrierPortalLock')===carrierId; const carrierBase=portalLocked?`/carrier-portal/${carrierId}`:`/carrier/${carrierId}`; const printMode=sp.get('print')==='1'; const [sent,setSent]=React.useState(false); const [copied,setCopied]=React.useState(false); React.useEffect(()=>{if(printMode){const t=window.setTimeout(()=>window.print(),350);return()=>window.clearTimeout(t)}},[printMode]);
  const link=`${window.location.origin}/unit-permit-book/${unitId}?view=driver&token=DEMO-${unitId}`;
  return <div className="rcv-print-page"><div className="rcv-toolbar no-print"><Button variant="outline" onClick={()=>nav(`${carrierBase}?tab=permits`)}><ArrowLeft size={13}/> Back to Carrier Permit Books</Button><Button variant="outline" onClick={()=>nav(`${carrierBase}?tab=command`)}>Carrier Command</Button><div className="grow"/><Button variant="outline" onClick={()=>window.print()}><Download size={13}/> Open PDF / Print Packet</Button><Button variant="outline" onClick={()=>{navigator.clipboard?.writeText(link);setCopied(true)}}><Link2 size={13}/>{copied?'Link Copied':'Copy Driver Link'}</Button><Button onClick={()=>setSent(true)}><Send size={13}/> Send to Driver</Button></div>
    <header className="rcv-permit-hero"><div className="rcv-unit-icon"><Truck/></div><div><span>DIGITAL TRUCK PERMIT BOOK</span><h1>{unitId}</h1><p>Current approved operating documents · driver-specific secure package</p></div><Badge variant="success">READY</Badge></header>
    {sent&&<div className="rcv-success no-print"><BadgeCheck/><span><b>Permit book package prepared for driver delivery.</b><small>Prototype delivery event created. Production SMS/email/provider remains to be connected.</small><code>{link}</code></span></div>}
    <section className="rcv-sheet"><div className="rcv-sheet-head"><div><BookOpenCheck/><span><b>Driver / Officer In-Cab Permit Book</b><small>Vehicle credentials + route permits + required ELD information packet. No CAP/training/follow-up work belongs here.</small></span></div></div><Table><thead><tr><Th>Category</Th><Th>Document</Th><Th>Valid Through / Version</Th><Th>Status</Th><Th>Basis / Use</Th><Th>Driver Copy</Th></tr></thead><tbody>{permitDocs.map(r=><tr key={r[1]}><Td><Badge variant={r[0]==='ELD'?'info':r[0]==='CONDITIONAL'?'warning':'neutral'}>{r[0]}</Badge></Td><Td><b>{r[1]}</b></Td><Td>{r[2]}</Td><Td><Badge variant={statusTone(r[3]) as any}>{r[3]}</Badge></Td><Td><small>{r[4]}</small></Td><Td><Badge variant={r[3]==='CURRENT'?'success':'warning'}>{r[3]==='CURRENT'?'IN PACKAGE':'REVIEW'}</Badge></Td></tr>)}</tbody></Table></section><section className="rcv-sheet r5-office-only no-print"><div className="rcv-sheet-head"><div><AlertTriangle/><span><b>Carrier Compliance Records — NOT Truck Permit-Book Contents</b><small>These stay in the carrier back office unless a specific jurisdiction/operation creates a separate in-cab requirement.</small></span></div></div><Table><thead><tr><Th>Record</Th><Th>Disposition</Th></tr></thead><tbody>{officeOnlyDocs.map(r=><tr key={r[0]}><Td><b>{r[0]}</b></Td><Td>{r[1]}</Td></tr>)}</tbody></Table></section>
    <section className="rcv-sheet no-print"><div className="rcv-sheet-head"><div><Send/><span><b>Distribution</b><small>Carrier can prepare driver access any time without waiting for SafetyCoreV staff</small></span></div></div><div className="rcv-distribution"><div><span>Delivery</span><b>Driver Portal + secure SMS/email link</b></div><div><span>Link expiration</span><b>When unit assignment or approved document set changes</b></div><div><span>Managed review</span><b>Carrier submission can be reviewed by SafetyCoreV next business cycle</b></div></div></section>
    <footer className="rcv-print-foot">SafetyCoreV · Digital Permit Book · {unitId} · generated {new Date().toLocaleString()}</footer>
  </div>
}
