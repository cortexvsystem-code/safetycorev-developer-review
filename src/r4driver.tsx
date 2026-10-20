import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, BadgeCheck, BookOpenCheck, BriefcaseBusiness, CheckCircle2,
  ChevronRight, ClipboardCheck, FileCheck2, FileText, GraduationCap, History, IdCard,
  MonitorUp, RefreshCw, Route, ShieldAlert, ShieldCheck, Stethoscope, TimerReset,
  Truck, UploadCloud, UserCheck, Users, Zap
} from 'lucide-react';
import { Badge, Button } from './components/UI';

type R4MenuState={x:number;y:number;title:string;actions:Array<[string,()=>void]>}|null;
function R4ContextMenu({menu,onClose}:{menu:R4MenuState;onClose:()=>void}){
  React.useEffect(()=>{if(!menu)return;const close=()=>onClose();const esc=(e:KeyboardEvent)=>e.key==='Escape'&&onClose();window.addEventListener('click',close);window.addEventListener('keydown',esc);window.addEventListener('scroll',close,true);return()=>{window.removeEventListener('click',close);window.removeEventListener('keydown',esc);window.removeEventListener('scroll',close,true)}},[menu,onClose]);
  if(!menu)return null;
  return <div className="r4-context-menu" style={{left:Math.min(menu.x,window.innerWidth-260),top:Math.min(menu.y,window.innerHeight-340)}} onClick={e=>e.stopPropagation()}><header><b>{menu.title}</b><small>Right-click actions</small></header>{menu.actions.map(([label,fn])=><button key={label} onClick={()=>{fn();onClose()}}>{label}</button>)}</div>
}

export const R4_LIFECYCLE_STAGES = [
  ['lead','Lead / First Contact'],['application','Application'],['screening','Screening / Verifications'],
  ['qualification','DQ / Safety'],['offer','Conditional Offer'],['orientation','Orientation'],
  ['hire','Final Hire'],['active','Active Driver'],['continuous','Continuous Compliance']
] as const;

function normalizeStage(stage?:string){
  const s=(stage||'').toUpperCase();
  if(/LEAD|NEW/.test(s))return 'lead';
  if(/APPLICATION/.test(s))return 'application';
  if(/PROCESSING/.test(s))return 'screening';
  if(/SAFETY|QUAL/.test(s))return 'qualification';
  if(/OFFER/.test(s))return 'offer';
  if(/ORIENTATION|ONBOARD/.test(s))return 'orientation';
  if(/HIRED|RELEASE/.test(s))return 'hire';
  if(/ACTIVE/.test(s))return 'active';
  return 'application';
}

export function DriverLifecycleRibbon({stage,onStage}:{stage?:string;onStage?:(stage:string)=>void}){
  const current=normalizeStage(stage); const idx=R4_LIFECYCLE_STAGES.findIndex(x=>x[0]===current);
  return <div className="r4-lifecycle-ribbon" aria-label="Driver lifecycle">
    {R4_LIFECYCLE_STAGES.map(([k,l],i)=><button key={k} className={`${i<idx?'done':''} ${i===idx?'active':''}`} onClick={()=>onStage?.(k)}>
      <i>{i<idx?<CheckCircle2 size={11}/>:String(i+1).padStart(2,'0')}</i><span>{l}</span>
    </button>)}
  </div>
}

const ACTIVE_DOMAINS = [
  ['DQ / Annuals','92%','Medical renewal + annual MVR','dq',IdCard],
  ['MVR / License','WATCH','Continuous-monitoring provider ready','mvr',ShieldCheck],
  ['HOS / ELD','96%','1 Personal Conveyance review','hos',TimerReset],
  ['Roadside','3','2 clean · 1 violation','roadside',ClipboardCheck],
  ['Training','88%','2 assignments · 1 certificate review','training',BookOpenCheck],
  ['D&A / SAP','ELIGIBLE','Restricted annual-query / RTD gate','da',Stethoscope],
  ['Accidents / Incidents','1','Evidence + preventability','accidents',AlertTriangle],
  ['CAP / Coaching','2','1 effectiveness review due','cap',RefreshCw],
  ['Documents','4','Renewal / verification queue','documents',FileText],
] as const;

export function ContinuousDriverCommandR4({driverId,carrierId,driverName}:{driverId:string;carrierId:string;driverName:string}){
  const nav=useNavigate(); const [focus,setFocus]=React.useState('ALL');
  const [notice,setNotice]=React.useState('');
  const [menu,setMenu]=React.useState<R4MenuState>(null);
  const events=[
    ['2026-08-28','CLEAN INSPECTION','Level III roadside inspection — no violations','POSITIVE','roadside'],
    ['2026-08-24','HOS REVIEW','Personal Conveyance event requires driver explanation','REVIEW','hos'],
    ['2026-08-18','TRAINING','Hours-of-Service refresher completed — certificate verified','COMPLETE','training'],
    ['2026-08-14','MVR WATCH','License status unchanged; new monitoring pull reconciled','CURRENT','mvr'],
    ['2026-08-05','CAP','30-day effectiveness checkpoint opened','DUE','cap'],
    ['2026-07-30','ROADSIDЕ','Vehicle Maintenance violation matched to unit and driver','REVIEW','roadside'],
  ];
  const filtered=focus==='ALL'?events:events.filter(x=>x[4]===focus);
  const openMenu=(e:React.MouseEvent,title:string,key:string)=>{e.preventDefault();setMenu({x:e.clientX,y:e.clientY,title,actions:[
    ['Focus Here',()=>setFocus(key)],
    ['Open Driver 360',()=>nav(`/carrier/${carrierId}/driver/${driverId}?tab=command`)],
    ['Open in New Window',()=>window.open(`/carrier/${carrierId}/driver/${driverId}?tab=${key==='mvr'?'mvr':key==='hos'?'hos':key==='training'?'training':key==='roadside'?'inspections':key==='cap'?'cap':key==='documents'?'documents':'command'}`,'_blank')],
    ['Create / Assign Follow-up',()=>setNotice(`${title}: follow-up task created in prototype state.`)],
    ['Request Evidence / Document',()=>setNotice(`${title}: document/evidence request created in prototype state.`)],
    ['Print Current Driver View',()=>window.print()],
  ]})};
  return <div className="r4-continuous-command">
    {notice&&<div className="r4-inline-notice"><Zap size={14}/><span>{notice}</span><button onClick={()=>setNotice('')}>×</button></div>}
    <div className="r4-active-summary">
      <section><span>DRIVER STATUS</span><b>ACTIVE</b><small>{driverName}</small></section>
      <section><span>DISPATCH</span><b>WATCH</b><small>1 review item</small></section>
      <section><span>NEXT CONTROL</span><b>12 DAYS</b><small>Medical renewal</small></section>
      <section><span>POSITIVE HISTORY</span><b>2 CLEAN</b><small>roadside inspections</small></section>
    </div>
    <section className="r4-driver-control-grid">
      {ACTIVE_DOMAINS.map(([label,value,sub,key,Icon])=><button key={key} className={focus===key?'active':''} onClick={()=>setFocus(focus===key?'ALL':String(key))} onContextMenu={e=>openMenu(e,String(label),String(key))}>
        <Icon size={17}/><span><b>{label}</b><small>{sub}</small></span><strong>{value}</strong><ChevronRight size={14}/>
      </button>)}
    </section>
    <div className="r4-continuous-layout">
      <section className="r4-driver-panel">
        <header><div><History/><span><b>{focus==='ALL'?'Lifetime Driver Timeline':`${ACTIVE_DOMAINS.find(x=>x[3]===focus)?.[0]||focus} Timeline`}</b><small>Negative, neutral and positive safety events remain in one lifetime record.</small></span></div><Badge variant="info">{filtered.length} EVENTS</Badge></header>
        <div className="r4-driver-timeline">{filtered.map((e,i)=><button key={`${e[0]}-${i}`} onClick={()=>setNotice(`${e[1]} selected. Source/evidence, reviewer, actions and audit history open in this workspace in production.`)} onContextMenu={ev=>openMenu(ev,String(e[1]),String(e[4]))}><time>{e[0]}</time><i className={String(e[3]).toLowerCase()}/><span><b>{e[1]}</b><small>{e[2]}</small></span><Badge variant={/COMPLETE|CURRENT|POSITIVE/.test(e[3])?'success':'warning'}>{e[3]}</Badge></button>)}</div>
      </section>
      <section className="r4-driver-panel">
        <header><div><Zap/><span><b>Next Best Actions</b><small>Owned work created from actual driver state.</small></span></div></header>
        <div className="r4-next-actions">
          {[
            ['Review Personal Conveyance','Safety','TODAY','hos'],
            ['Request updated medical evidence','Driver + Safety','12 DAYS','dq'],
            ['Complete CAP effectiveness review','Safety Manager','DUE','cap'],
            ['Recognize clean inspection','Safety / Retention','OPTIONAL','roadside'],
          ].map(x=><button key={x[0]} onClick={()=>setFocus(x[3])}><span><b>{x[0]}</b><small>{x[1]}</small></span><Badge variant={x[2]==='DUE'?'warning':'info'}>{x[2]}</Badge><ChevronRight/></button>)}
        </div>
        <div className="r4-record-actions">
          <Button size="sm" onClick={()=>nav(`/carrier/${carrierId}/driver/${driverId}?tab=command`)}><UserCheck/> Driver 360</Button>
          <Button size="sm" variant="outline" onClick={()=>nav(`/carrier/${carrierId}/driver/${driverId}?tab=dq`)}><FileCheck2/> DQ</Button>
          <Button size="sm" variant="outline" onClick={()=>nav(`/carrier/${carrierId}/driver/${driverId}?tab=training`)}><GraduationCap/> Training</Button>
          <Button size="sm" variant="outline" onClick={()=>window.open(`/carrier/${carrierId}/driver/${driverId}?tab=command`,'_blank')}><MonitorUp/> Pop Out</Button>
        </div>
      </section>
    </div>
    <section className="r4-provider-readiness">
      <header><div><Route/><span><b>Future screening / monitoring adapters</b><small>Provider-neutral contracts are prepared now; no fake direct government API is claimed.</small></span></div></header>
      <div>{[
        ['MVR / Continuous Monitoring','SuperVision / SambaSafety / authorized CRA adapter','READY FOR CONNECTOR'],
        ['PSP','FMCSA PSP account-holder REST workflow + written authorization','READY FOR CONNECTOR'],
        ['Clearinghouse','Consent/query task orchestration + authorized vendor/C-TPA path','WORKFLOW READY'],
        ['CDLIS / License Identity','Approved provider/partner adapter — not presumed public API','ADAPTER READY'],
      ].map(x=><article key={x[0]}><ShieldCheck/><span><b>{x[0]}</b><small>{x[1]}</small></span><Badge variant="info">{x[2]}</Badge></article>)}</div>
    </section>
    <R4ContextMenu menu={menu} onClose={()=>setMenu(null)}/>
  </div>
}

export function DriverLifecycleContextStrip({carrier,driver,stage,nextAction,onBack,onUp,onHome}:{carrier:string;driver:string;stage:string;nextAction:string;onBack:()=>void;onUp:()=>void;onHome:()=>void}){
  return <div className="r4-driver-context-strip"><div className="r4-context-actions"><button onClick={onBack}>← Back</button><button onClick={onUp}>↑ Up</button><button onClick={onHome}>⌂ Portfolio</button></div><div className="r4-context-path"><span>{carrier}</span><ChevronRight/><b>{driver}</b><ChevronRight/><strong>{stage}</strong></div><div className="r4-context-next"><small>NEXT ACTION</small><b>{nextAction}</b></div></div>
}
