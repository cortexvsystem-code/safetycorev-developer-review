import React from 'react';
import {
  Activity, AlertTriangle, ArrowRight, BadgeCheck, BarChart3, BellRing, BookOpenCheck,
  BriefcaseBusiness, Building2, CalendarClock, CheckCircle2, ChevronRight, ClipboardCheck,
  FileCheck2, FileSearch, FileText, Gauge, History, IdCard, Landmark, Link2, MapPinned,
  MessageSquareText, RefreshCw, Route, ShieldAlert, ShieldCheck, Sparkles, TimerReset,
  Truck, UserCheck, UserPlus, Users, Warehouse, Wrench, X, Zap
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, BarChart, Bar
} from 'recharts';
import { Badge, Button, Table, Td, Th, cn } from './components/UI';

export type InsightRecord = {
  id:string; entity:string; issue:string; status:string; owner:string; source:string; due?:string; action:string;
};
export type InsightPayload = {
  title:string; subtitle?:string; value?:string; period?:string; scope?:string; definition:string; formula:string;
  source:string; confidence:string; included:string; excluded:string; rootCause:string; trend:string;
  records:InsightRecord[]; automations:string[]; recommendations:string[];
};

const defaultRecords:InsightRecord[] = [
  {id:'DRV-1001',entity:'Miguel Rodriguez',issue:'Medical renewal inside escalation window',status:'WATCH',owner:'Safety',source:'CDLIS + Driver upload',due:'2026-09-12',action:'Request renewal → reverify authoritative status'},
  {id:'ATR-1108',entity:'Trailer ATR-1108',issue:'Repeat brake/light defect evidence chain',status:'HOLD',owner:'Shop + Safety',source:'DVIR + FMCSA + repair',due:'Today',action:'Repair proof → mechanic sign-off → safety RTS'},
  {id:'VOE-0318',entity:'Carlos Alvarez',issue:'Previous employer response outstanding',status:'PENDING',owner:'DQ Processor',source:'Application + VOE',due:'2026-09-03',action:'Attempt #3 → 30-day good-faith review'},
  {id:'CAP-884',entity:'Jupiter Hauling',issue:'HOS coaching corrective action overdue',status:'OVERDUE',owner:'Safety Manager',source:'ELD + coaching',due:'2026-08-28',action:'Escalate → assign training → verify completion'},
];

export function buildInsight(partial:Partial<InsightPayload> & Pick<InsightPayload,'title'>):InsightPayload{
  return {
    title:partial.title,
    subtitle:partial.subtitle || 'Interactive SafetyCoreV intelligence drilldown',
    value:partial.value || 'Current scope', period:partial.period || 'Rolling 90D', scope:partial.scope || 'All authorized carriers',
    definition:partial.definition || 'A governed operational measure calculated from source-linked records, not a decorative dashboard value.',
    formula:partial.formula || 'Eligible source records meeting the current scope ÷ applicable population, with exclusions and missing-source logic preserved.',
    source:partial.source || 'Driver Master + DQ + FMCSA + ELD/telematics + maintenance + training + corrective actions',
    confidence:partial.confidence || '94.8%', included:partial.included || 'Verified, tenant-scoped records in the selected date and carrier scope',
    excluded:partial.excluded || 'Unresolved mappings, superseded records, records outside the selected scope',
    rootCause:partial.rootCause || 'Concentration is driven by DQ annuals, maintenance repeat defects, HOS coaching and early-driver retention.',
    trend:partial.trend || 'Improving overall, with localized exceptions requiring owned action.',
    records:partial.records || defaultRecords,
    automations:partial.automations || [
      'Threshold breach → create corrective action and assign accountable owner.',
      'Hard-gate failure → recalculate driver/unit dispatch eligibility immediately.',
      '60/30/15/7/1-day due window → notify owner and affected driver/manager, then escalate if unresolved.',
      'New FMCSA / ELD / DVIR event → match driver + unit + carrier, open review case and preserve source evidence.',
      'Corrective action closure → schedule 30/60/90-day effectiveness measurement.',
      'Report subscription → refresh the same governed dataset and deliver scheduled management brief.'
    ],
    recommendations:partial.recommendations || [
      'Open affected records instead of treating the chart as the final answer.',
      'Assign an owner and measurable due date to every material exception.',
      'Keep source lineage and exclusions visible in every exported report.',
      'Automate recurring control creation immediately after completion.'
    ]
  };
}

function statusVariant(v:string){ if(/READY|CURRENT|SATISFIED|COMPLETE|STABLE|CLOSED/.test(v))return 'success'; if(/HOLD|OVERDUE|CRITICAL|CONFLICT|BLOCK/.test(v))return 'danger'; if(/WATCH|PENDING|REVIEW|DUE/.test(v))return 'warning'; return 'info'; }

export function InsightOverlay({insight,onClose}:{insight:InsightPayload|null;onClose:()=>void}){
  const [tab,setTab]=React.useState('RECORDS');
  React.useEffect(()=>{ if(insight) setTab('RECORDS'); },[insight?.title]);
  if(!insight) return null;
  return <div className="p4d-overlay" role="region" aria-label="Quick drilldown">
    <div className="p4d-overlay-card">
      <div className="p4d-overlay-head">
        <div><span>QUICK DRILLDOWN · RECORDS FIRST · OPEN THE REAL WORKSPACE TO ACT</span><h2>{insight.title}</h2><p>{insight.subtitle}</p></div>
        <div className="p4d-overlay-actions"><Badge variant="info">{insight.confidence} CONFIDENCE</Badge><button onClick={onClose}><X size={18}/></button></div>
      </div>
      <div className="p4d-summary-rail">
        <div><span>VALUE</span><b>{insight.value}</b></div><div><span>PERIOD</span><b>{insight.period}</b></div><div><span>SCOPE</span><b>{insight.scope}</b></div><div><span>AFFECTED</span><b>{insight.records.length} shown</b></div>
      </div>
      <div className="p4d-tabs">{[['WHY','Why / Formula'],['RECORDS','Affected Records'],['AUTOMATION','Automation'],['REPORT','Report Logic']].map(([k,l])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{l}</button>)}</div>
      <div className="p4d-overlay-body">
        {tab==='WHY'&&<div className="p4d-explain-grid">
          <section><h3>What this means</h3><p>{insight.definition}</p><h3>Formula / governed logic</h3><p>{insight.formula}</p><h3>Root cause</h3><p>{insight.rootCause}</p><h3>Trend</h3><p>{insight.trend}</p></section>
          <section><h3>Source lineage</h3><p>{insight.source}</p><h3>Included</h3><p>{insight.included}</p><h3>Excluded / not silently counted</h3><p>{insight.excluded}</p><div className="p4d-source-chain">{['Source','Entity Match','Rule','Human Review','Action','Audit'].map((x,i)=><React.Fragment key={x}><div><small>0{i+1}</small><b>{x}</b></div>{i<5&&<ChevronRight size={14}/>}</React.Fragment>)}</div></section>
        </div>}
        {tab==='RECORDS'&&<div className="p4d-records"><Table><thead><tr><Th>ID / Entity</Th><Th>Issue</Th><Th>Status</Th><Th>Owner</Th><Th>Due</Th><Th>Source</Th><Th>Next Action</Th></tr></thead><tbody>{insight.records.map(r=><tr key={r.id}><Td><b>{r.entity}</b><small>{r.id}</small></Td><Td>{r.issue}</Td><Td><Badge variant={statusVariant(r.status) as any}>{r.status}</Badge></Td><Td>{r.owner}</Td><Td>{r.due||'—'}</Td><Td><small>{r.source}</small></Td><Td><b>{r.action}</b></Td></tr>)}</tbody></Table></div>}
        {tab==='AUTOMATION'&&<div className="p4d-automation-list">{insight.automations.map((a,i)=><div key={a}><div className="p4d-auto-icon"><Zap size={16}/></div><span><b>Automation {String(i+1).padStart(2,'0')}</b><p>{a}</p></span><Badge variant="success">ENABLED DESIGN</Badge></div>)}</div>}
        {tab==='REPORT'&&<div className="p4d-report-grid"><section><h3>Automated reporting chain</h3>{['Refresh governed source snapshot','Recalculate KPI and exceptions','Explain included / excluded records','Generate root-cause narrative','Attach corrective-action status','Deliver scheduled / event-triggered brief','Preserve report-run audit ID'].map((x,i)=><div className="p4d-report-step" key={x}><i>{i+1}</i><span>{x}</span></div>)}</section><section><h3>Recommended management actions</h3>{insight.recommendations.map(x=><div className="p4d-recommend" key={x}><CheckCircle2/><span>{x}</span></div>)}<div className="p4d-report-buttons"><Button><ClipboardCheck size={13}/> Create action</Button><Button variant="outline"><CalendarClock size={13}/> Schedule report</Button><Button variant="outline"><FileText size={13}/> Export evidence brief</Button></div></section></div>}
      </div>
    </div>
  </div>;
}

const automationRows = [
  ['AUTO-001','DQ / Medical expiration','60 / 30 / 15 / 7 / 1 days','Driver + Safety','Request renewal → verify authoritative status → hold if expired','ACTIVE'],
  ['AUTO-002','Annual MVR + review','Rolling 12 months','Safety','Create requirement → order MVR → reviewer decision → next annual','ACTIVE'],
  ['AUTO-003','Clearinghouse annual query','Rolling 365 days','D&A Manager','Create query task → consent/result evidence → next annual','ACTIVE'],
  ['AUTO-004','VOE / §391.23 investigation','Day 3 / 7 / 14 / 21 / 28 / 30','DQ Processor','Attempt log → reminder → good-faith review → discrepancy case','ACTIVE'],
  ['AUTO-005','FMCSA roadside inspection','New matched event','Safety','Import → match driver/unit → classify violations/OOS → CAP/DataQ review','DESIGN'],
  ['AUTO-006','Samsara unsafe DVIR','Webhook / new defect','Shop + Safety','Vehicle hold → work order → repair proof → mechanic sign → safety RTS','DESIGN'],
  ['AUTO-007','PM / annual inspection','Mileage / engine hour / calendar','Maintenance','Forecast → work order → parts → proof → next service interval','ACTIVE'],
  ['AUTO-008','Safety event / repeat behavior','Threshold or event','Safety + Driver','Coaching → targeted training → acknowledgment → 30/60/90 measure','ACTIVE'],
  ['AUTO-009','New-hire retention','1 / 7 / 14 / 30 / 60 / 90 / 180 / 365 days','Manager + Recruiting','Check-in → promise-vs-actual review → intervention → retention outcome','ACTIVE'],
  ['AUTO-010','Executive safety report','Weekly / monthly / event','Director / Executive','Refresh → explain → CAP status → deliver → preserve report run','ACTIVE'],
];

const automationTrend=[{m:'Mar',auto:62,manual:38},{m:'Apr',auto:68,manual:32},{m:'May',auto:73,manual:27},{m:'Jun',auto:79,manual:21},{m:'Jul',auto:84,manual:16},{m:'Aug',auto:88,manual:12}];

export function AutomationCommandCenter(){
  const [insight,setInsight]=React.useState<InsightPayload|null>(null);
  const [filter,setFilter]=React.useState('ALL');
  const rows=automationRows.filter(r=>filter==='ALL'||r[1].includes(filter));
  return <div className="p4d-page">
    <div className="p4d-page-head"><div><span>AUTOMATION + REPORTING CONTROL PLANE</span><h1>Automation & Reporting Command</h1><p>Every chart, requirement, expiration, inspection, DVIR, training event and corrective action can trigger owned work and a measurable report outcome.</p></div><div><Button variant="outline"><RefreshCw size={13}/> Recalculate</Button><Button><Zap size={13}/> Run automation simulation</Button></div></div>
    <div className="p4d-kpis">{[
      ['Active automations','38','6 pending connector'],['Events processed today','1,842','97.4% auto-routed'],['Human review queue','47','source/conflict gates'],['Overdue escalations','9','manager attention'],['Scheduled reports','26','weekly / monthly'],['Auto-closure verified','91.8%','evidence + reviewer']
    ].map(([a,b,c])=><button key={a} onClick={()=>setInsight(buildInsight({title:a,value:b,subtitle:c}))}><span>{a}</span><b>{b}</b><small>{c}</small></button>)}</div>
    <div className="p4d-grid">
      <section className="p4d-panel span-8"><div className="p4d-panel-head"><div><Zap/><span><b>Automation registry</b><small>Trigger → owner → action chain → evidence → recurrence</small></span></div><div className="p4d-mini-filters">{['ALL','DQ','VOE','FMCSA','Samsara','PM','Safety','Retention'].map(x=><button key={x} className={filter===x?'active':''} onClick={()=>setFilter(x)}>{x}</button>)}</div></div><Table><thead><tr><Th>Automation</Th><Th>Trigger</Th><Th>Owner</Th><Th>Automated Chain</Th><Th>Status</Th></tr></thead><tbody>{rows.map(r=><tr key={r[0]} onClick={()=>setInsight(buildInsight({title:r[1],subtitle:`${r[0]} · ${r[2]}`,rootCause:r[4],automations:[`${r[2]} trigger → ${r[4]}`,...buildInsight({title:'x'}).automations]}))}><Td><b>{r[1]}</b><small>{r[0]}</small></Td><Td>{r[2]}</Td><Td>{r[3]}</Td><Td><small>{r[4]}</small></Td><Td><Badge variant={r[5]==='ACTIVE'?'success':'warning'}>{r[5]}</Badge></Td></tr>)}</tbody></Table></section>
      <section className="p4d-panel span-4"><div className="p4d-panel-head"><div><BellRing/><span><b>Management escalation ladder</b><small>No deadline silently passes</small></span></div></div><div className="p4d-escalation">{[['T-60','Driver / owner notice'],['T-30','Manager notice + task'],['T-15','Escalate priority'],['T-7','Safety dashboard warning'],['T-1','Final pre-expiry alert'],['OVERDUE','Corrective action / hold if applicable']].map(r=><div key={r[0]}><b>{r[0]}</b><span>{r[1]}</span></div>)}</div></section>
      <section className="p4d-panel span-7"><div className="p4d-panel-head"><div><BarChart3/><span><b>Automation coverage trend</b><small>Click chart to drill into manual work that should disappear</small></span></div><Badge variant="info">CLICKABLE</Badge></div><div className="p4d-chart clickable" onClick={()=>setInsight(buildInsight({title:'Automation Coverage Trend',value:'88% automated',definition:'Share of recurring compliance-control work created/routed by rules rather than manual calendar/spreadsheet intervention.',rootCause:'Remaining manual work is concentrated in human judgment, connector gaps and unresolved source mapping.'}))}><ResponsiveContainer width="100%" height="100%"><AreaChart data={automationTrend}><CartesianGrid vertical={false} stroke="#e5eaf1"/><XAxis dataKey="m" fontSize={9}/><YAxis fontSize={9}/><Tooltip/><Area dataKey="auto" stroke="#0f766e" fill="#ccfbf1"/><Area dataKey="manual" stroke="#d97706" fill="#fef3c7"/></AreaChart></ResponsiveContainer></div></section>
      <section className="p4d-panel span-5"><div className="p4d-panel-head"><div><FileCheck2/><span><b>Reporting automations</b><small>Charts are entry points, not dead graphics</small></span></div></div><div className="p4d-report-subs">{[['Monday Safety Agenda','Weekly · 07:00','Safety Director','26 sections'],['Executive Portfolio Brief','Monthly · 1st','Owners / Board','Interactive drilldowns'],['DOT Inspection Alert','Event driven','Safety + Maintenance','Immediate'],['Retention Pulse','Weekly','Recruiting + Ops','1/7/14/30/60/90 cohorts'],['Audit Readiness','Daily','Compliance','Gap / evidence delta']].map(r=><button key={r[0]} onClick={()=>setInsight(buildInsight({title:r[0],period:r[1],scope:r[2],subtitle:r[3]}))}><span><b>{r[0]}</b><small>{r[1]} · {r[2]}</small></span><ChevronRight/></button>)}</div></section>
    </div>
    <InsightOverlay insight={insight} onClose={()=>setInsight(null)}/>
  </div>;
}

const lifecycleStages = [
  {id:'01',name:'Engagement / Contract',group:'TENANT',detail:'Define client relationship, service tier, legal entity scope, responsibilities, billing and implementation owner.',outputs:['Tenant record','Service mode','Responsibility matrix','Implementation project'],autos:['Create project checklist','Assign owners and due dates','Open secure document intake']},
  {id:'02',name:'Tenant + Carrier Genesis',group:'CARRIER',detail:'Create tenant, carrier/MC, USDOT identity, legal/DBA profile, authority/insurance baseline and carrier governance.',outputs:['Tenant ID','Carrier Master','USDOT/MC linkage','Authority/insurance tasks'],autos:['FMCSA identity pull/match','Authority status watch','MCS-150/UCR/filing calendar']},
  {id:'03',name:'Organization / Terminals / Users',group:'CARRIER',detail:'Build terminals, fleets, departments, managers, safety owners, shop, recruiting and role-scoped tenant access.',outputs:['Terminals','Role assignments','Approval chains','As-of organization history'],autos:['Invite users','Role review','Manager ownership routing']},
  {id:'04',name:'Customer / Facility / Vendor Masters',group:'CUSTOMER',detail:'Create customers, brokers, shippers/receivers, facilities and vendors with contacts, site rules, incident history and safety instructions.',outputs:['Customer master','Facility master','Vendor master','Site-risk profile'],autos:['Facility instruction distribution','Repeat incident watch','Vendor insurance/credential reminders']},
  {id:'05',name:'Document Universe Intake',group:'DATA',detail:'Ingest mixed company files without forcing the carrier to pre-organize them. Classify, dedupe, entity-match, compare versions and route human review.',outputs:['Document ledger','Source confidence','Entity links','Conflict queue'],autos:['OCR classify','Duplicate detection','Old-vs-new comparison','Human review task']},
  {id:'06',name:'Driver Acquisition',group:'DRIVER',detail:'Position/campaign → lead → pre-screen → invitation → full application. Preserve one lifetime Driver Master and application version history.',outputs:['Applicant','Driver Master','Application snapshot','Source/campaign attribution'],autos:['Duplicate/prior applicant match','Abandonment reminders','Position-fit rules','Status notifications']},
  {id:'07',name:'Application Processing / VOE',group:'DRIVER',detail:'Validate required application history, MVR/CDL/medical evidence, previous employers and §391.23 investigation attempts/discrepancies.',outputs:['DQ intake','VOE cases','MVR requests','Discrepancy cases'],autos:['VOE 3/7/14/21/28/30 cadence','Employment overlap detection','Placeholder/outlier detection','Driver correction request']},
  {id:'08',name:'Safety Qualification Gate',group:'DRIVER',detail:'Safety approval remains independent from recruiter recommendation, hire status and dispatch eligibility. Hard gates must be satisfied or authorized exception documented.',outputs:['Qualification status','Dispatch eligibility','Restriction/hold','Reviewer decision'],autos:['Clearinghouse/MVR/medical/road-test gates','Immediate hold on hard failure','Annual requirements created after approval']},
  {id:'09',name:'Orientation / Training / Hire',group:'DRIVER',detail:'Complete orientation, policies, HOS/ELD, equipment, accident procedure, drug/alcohol, road test and role-specific training before activation.',outputs:['Employment episode','Training history','Policy acknowledgments','ELD assignment'],autos:['Task sequencing','Mobile reminders','Quiz/acknowledgment capture','1/7/14/30/60/90 retention plan']},
  {id:'10',name:'Tractor / Trailer Genesis',group:'FLEET',detail:'Create lifetime asset records from VIN, cab card/title, registration, annual inspection, ELD/telematics, PM and repair evidence.',outputs:['Tractor Master','Trailer Master','Assignment history','Legalization/inspection calendar'],autos:['VIN duplicate/conflict check','Annual inspection due','Registration/permit renewal','ELD external-ID mapping']},
  {id:'11',name:'Maintenance Baseline',group:'FLEET',detail:'Establish PM intervals, tires/brakes/components, open defects, annual inspections, vendors, parts and safety return-to-service authority.',outputs:['PM plan','Defect backlog','Work orders','RTS approval chain'],autos:['Mileage/engine-hour forecast','Unsafe DVIR hold','Work order creation','Repeat-defect detection']},
  {id:'12',name:'Integrations / Source Mapping',group:'DATA',detail:'Map FMCSA, Samsara/ELD, future MVR/Clearinghouse/provider data into canonical carrier, driver, asset, inspection, HOS, DVIR and event objects.',outputs:['External ID map','Sync jobs','Webhook/event queue','Source lineage'],autos:['FMCSA inspection matching','Samsara DVIR/HOS events','Conflict resolution queue','Connector health alert']},
  {id:'13',name:'Baseline Audit + Corrective Plan',group:'COMPLIANCE',detail:'Instantiate every applicable requirement, distinguish missing evidence from actual deficiency, assign corrective action and block go-live only when required.',outputs:['Baseline score','Requirement ledger','CAP','Go-live blockers'],autos:['Gap detection','Owner assignment','Due-date escalation','Evidence request']},
  {id:'14',name:'Go Live / Daily Operations',group:'OPERATIONS',detail:'Driver and equipment operate under continuous monitoring. Every event can update eligibility, maintenance, training, corrective action and management reporting.',outputs:['Active assignments','Daily compliance state','Event history','Management queue'],autos:['Daily compliance sweep','HOS/DVIR monitoring','Expirations','Scheduled reports']},
  {id:'15',name:'DOT Roadside Inspection',group:'SAFETY',detail:'New inspection → match carrier/driver/unit → classify violations/OOS → compare prior DVIR/repairs/training → determine root cause and DataQ/corrective-action needs.',outputs:['Inspection case','Violations','OOS record','Root-cause review'],autos:['FMCSA import/match','Immediate hold when needed','Maintenance/training tasks','DataQ review deadline']},
  {id:'16',name:'Defect / Repair / Return to Service',group:'FLEET',detail:'Driver report or inspection defect → safety classification → work order → parts/repair → mechanic sign-off → safety approval → recurrence monitoring.',outputs:['DVIR/defect','Work order','Repair evidence','RTS decision'],autos:['Unsafe unit block','Shop assignment','Evidence checklist','Repeat-defect CAP']},
  {id:'17',name:'Corrective Action / Training',group:'SAFETY',detail:'Violation, complaint, crash, HOS or policy failure → root cause → coaching/training → acknowledgment → measurement → closure/reopen.',outputs:['Corrective action','Training assignment','Acknowledgment','Effectiveness score'],autos:['Targeted training','Supervisor escalation','30/60/90 measurement','Repeat-event reopen']},
  {id:'18',name:'Retention / Performance',group:'DRIVER',detail:'Measure what was promised versus actual work, home time, miles, loads, manager contact, safety events, training and cost by cohort.',outputs:['Retention cohort','Manager signals','Recruiter/source ROI','Intervention plan'],autos:['1/7/14/30/60/90/180/365 check-ins','Early-risk alert','Exit interview','Rehire eligibility']},
  {id:'19',name:'Separation / Rehire',group:'DRIVER',detail:'Close employment/engagement episode without destroying lifetime history. Preserve assignments, safety, DQ, training, incidents and rehire conditions.',outputs:['Separation record','Final status','Rehire eligibility','New episode on rehire'],autos:['Asset/access return','Final document tasks','Retention reason coding','Rehire pre-check']},
  {id:'20',name:'Audit Defense / Executive Reporting',group:'REPORTING',detail:'Any chart/report must drill to exact records, source lineage, exclusions, owner, corrective action and historical As-Of state, then deliver scheduled or event-triggered reports.',outputs:['Audit packet','Board brief','Source lineage','As-Of reconstruction'],autos:['Daily readiness delta','Weekly safety agenda','Monthly executive brief','Event-triggered inspection/crash report']},
];

const entityStats = [
  ['Tenant','TNT-103','Managed Safety + Compliance'],['Carrier','Atlas Freight LLC','USDOT 1234567 / MC-654321'],['Customer','Valley Produce Foods','4 active facilities'],['Drivers','720','34 in active qualification'],['Tractors','650','12 safety/maintenance holds'],['Trailers','810','18 inspection/repair actions']
];

export function CarrierLifecycle360Simulator(){
  const [index,setIndex]=React.useState(0); const [insight,setInsight]=React.useState<InsightPayload|null>(null);
  const stage=lifecycleStages[index];
  return <div className="p4d-page">
    <div className="p4d-page-head"><div><span>REAL CARRIER OPERATING LIFECYCLE · BEGINNING → DAILY MANAGEMENT → AUDIT</span><h1>Carrier Lifecycle 360 Simulator</h1><p>This is the beginning-to-end operational model: tenant, carrier, customer/facility, driver, tractor, trailer, compliance, maintenance, inspections, training, retention, corrective action and reporting.</p></div><div><Button variant="outline" onClick={()=>setIndex(0)}><RefreshCw size={13}/> Reset</Button><Button onClick={()=>setIndex(i=>Math.min(lifecycleStages.length-1,i+1))}><ArrowRight size={13}/> Advance</Button></div></div>
    <div className="p4d-entity-rail">{entityStats.map(r=><button key={r[0]} onClick={()=>setInsight(buildInsight({title:`${r[0]} Master`,value:r[1],subtitle:r[2],scope:'Atlas Freight implementation fixture'}))}><span>{r[0]}</span><b>{r[1]}</b><small>{r[2]}</small></button>)}</div>
    <div className="p4d-lifecycle-layout">
      <aside className="p4d-lifecycle-list">{lifecycleStages.map((s,i)=><button key={s.id} onClick={()=>setIndex(i)} className={cn(i===index&&'active',i<index&&'done')}><i>{i<index?<CheckCircle2/>:s.id}</i><span><b>{s.name}</b><small>{s.group} · {s.detail}</small></span></button>)}</aside>
      <main className="p4d-lifecycle-main">
        <div className="p4d-stage-head"><div><span>STAGE {stage.id} / {lifecycleStages.length} · {stage.group}</span><h2>{stage.name}</h2><p>{stage.detail}</p></div><Badge variant={index<13?'warning':'info'}>{index<13?'FOUNDATION / QUALIFICATION':'LIVE OPERATIONS'}</Badge></div>
        <div className="p4d-stage-chain">{['Input / Event','Canonical record','Rule / validation','Owner','Action / hold','Evidence','Report / next due'].map((x,i)=><React.Fragment key={x}><button onClick={()=>setInsight(buildInsight({title:`${stage.name} — ${x}`,subtitle:stage.detail,rootCause:stage.autos.join(' · ')}))}><small>0{i+1}</small><b>{x}</b></button>{i<6&&<ArrowRight/>}</React.Fragment>)}</div>
        <div className="p4d-stage-grid">
          <section className="p4d-stage-panel"><div className="p4d-panel-head"><div><FileCheck2/><span><b>Records this stage must create</b><small>Nothing should exist only as a screen state</small></span></div></div>{stage.outputs.map((x,i)=><button className="p4d-output" key={x} onClick={()=>setInsight(buildInsight({title:x,subtitle:`Generated during ${stage.name}`,definition:`${x} becomes a source-linked, tenant/carrier-scoped record with effective dates, owner and audit history.`}))}><i>{String(i+1).padStart(2,'0')}</i><span><b>{x}</b><small>Source-linked · versioned · audit-ready</small></span><ChevronRight/></button>)}</section>
          <section className="p4d-stage-panel"><div className="p4d-panel-head"><div><Zap/><span><b>Automation created here</b><small>Prevent the next gap before it happens</small></span></div></div>{stage.autos.map((x,i)=><button className="p4d-output" key={x} onClick={()=>setInsight(buildInsight({title:x,subtitle:`Automation from ${stage.name}`,automations:[x,...buildInsight({title:'x'}).automations]}))}><div className="p4d-auto-icon"><Zap/></div><span><b>{x}</b><small>Trigger → task/hold → owner → evidence → escalation</small></span><Badge variant="success">DESIGN</Badge></button>)}</section>
        </div>
        <div className="p4d-sim-bottom">
          <section><h3>Failure simulation</h3><p>What happens when this stage is skipped, incomplete or contradictory?</p><div className="p4d-failure">{index===0?'No contractual owner or service boundary → work becomes unassigned and deadlines become invisible.':index===6?'Incomplete application / VOE evidence → qualification cannot be inferred from uploaded PDFs.':index===9?'Asset without annual/PM baseline → defects and due dates cannot reliably trigger holds or maintenance.':index===14?'Roadside inspection not matched to driver/unit → violation, repair, training and DataQ opportunities remain disconnected.':'Missing source/owner/due date → create review task, preserve uncertainty and block only the legal/operational state that truly depends on it.'}</div></section>
          <section><h3>Pass gate</h3>{['Tenant/carrier scope is explicit','Source evidence is linked','Owner and deadline exist','Hard-gate impact is calculated','Human judgment is preserved where required','Next recurring control/report is created'].map(x=><div className="p4d-pass" key={x}><CheckCircle2/><span>{x}</span></div>)}</section>
        </div>
      </main>
    </div>
    <InsightOverlay insight={insight} onClose={()=>setInsight(null)}/>
  </div>;
}

const masterEntities = [
  {kind:'TENANT',name:'Atlas Safety Services Tenant',id:'TNT-103',status:'ACTIVE',records:'1 carrier',owner:'Platform Admin',detail:'Subscription / service mode / data boundary / retention / users / billing owner'},
  {kind:'CARRIER',name:'Atlas Freight LLC',id:'CAR-500',status:'ACTIVE',records:'USDOT 1234567',owner:'Safety Director',detail:'Legal identity / MC / authority / insurance / terminals / operating profile / programs'},
  {kind:'CUSTOMER',name:'Valley Produce Foods',id:'CUS-1044',status:'ACTIVE',records:'4 facilities',owner:'Carrier Admin',detail:'Customer identity / contracts / contacts / facilities / safety instructions / claims linkage'},
  {kind:'FACILITY',name:'Valley Produce — McAllen DC',id:'FAC-882',status:'ACTIVE',records:'McAllen, TX',owner:'Operations',detail:'Address / dock / hours / parking / safety notes / incidents / directions / history'},
  {kind:'DRIVER',name:'720 lifetime Driver Masters',id:'DRV-*',status:'MONITORED',records:'34 qualification work',owner:'Safety + DQ',detail:'Identity / engagement episodes / DQ / safety / training / retention / assignments / communications'},
  {kind:'TRACTOR',name:'650 Tractor Masters',id:'ATL-*',status:'MONITORED',records:'12 holds',owner:'Fleet + Safety',detail:'VIN / registration / ELD ID / assignments / PM / DVIR / repairs / inspections / permits'},
  {kind:'TRAILER',name:'810 Trailer Masters',id:'ATR-*',status:'MONITORED',records:'18 actions',owner:'Fleet + Safety',detail:'VIN / type / reefer / assignments / annual / defects / repairs / inspections / permits'},
  {kind:'VENDOR',name:'38 Shop / Road Vendors',id:'VEN-*',status:'ACTIVE',records:'6 warranty matches',owner:'Maintenance',detail:'Vendor profile / locations / rate terms / work orders / invoices / parts / warranty evidence'}
];

export function MasterDataControlCenter(){
  const [selected,setSelected]=React.useState(masterEntities[1]);
  const [insight,setInsight]=React.useState<InsightPayload|null>(null);
  return <div className="p4d-page">
    <div className="p4d-page-head"><div><span>CANONICAL ENTERPRISE RECORDS · ONE SOURCE OF IDENTITY</span><h1>Master Data & Entity Control</h1><p>Manage the real business objects SafetyCoreV must keep connected from the first day: tenant, carrier, customer, facility, driver, tractor, trailer and vendor. A document or API event attaches to these masters; it does not create an uncontrolled duplicate universe.</p></div><div><Button variant="outline"><FileSearch size={13}/> Bulk discover</Button><Button><Sparkles size={13}/> Create / match entity</Button></div></div>
    <div className="p4d-entity-rail">{masterEntities.slice(0,6).map(e=><button key={e.kind} onClick={()=>{setSelected(e);setInsight(buildInsight({title:`${e.kind} Master`,value:e.records,subtitle:e.name,definition:e.detail,scope:'Tenant / carrier governed master data'}))}}><span>{e.kind}</span><b>{e.records}</b><small>{e.name}</small></button>)}</div>
    <div className="p4d-grid">
      <section className="p4d-panel span-8"><div className="p4d-panel-head"><div><Landmark/><span><b>Entity registry</b><small>Click any master → identity → relationships → evidence → automations</small></span></div><Badge variant="info">NO SILOED DUPLICATES</Badge></div><Table><thead><tr><Th>Type</Th><Th>Master / ID</Th><Th>Status</Th><Th>Current Scope</Th><Th>Owner</Th><Th>What Belongs Here</Th></tr></thead><tbody>{masterEntities.map(e=><tr key={e.kind} onClick={()=>setSelected(e)} className={selected.kind===e.kind?'selected-row':''}><Td><Badge variant="info">{e.kind}</Badge></Td><Td><b>{e.name}</b><small>{e.id}</small></Td><Td><Badge variant={e.status==='ACTIVE'?'success':'warning'}>{e.status}</Badge></Td><Td>{e.records}</Td><Td>{e.owner}</Td><Td><small>{e.detail}</small></Td></tr>)}</tbody></Table></section>
      <section className="p4d-panel span-4"><div className="p4d-panel-head"><div><Link2/><span><b>{selected.kind} relationship map</b><small>{selected.id}</small></span></div></div><div className="p4d-escalation">{[
        ['01','Tenant / carrier scope'],['02','Canonical ID + external IDs'],['03','Effective-dated relationships'],['04','Documents / evidence'],['05','Events / inspections / repairs'],['06','Tasks / corrective actions'],['07','Reports / historical As-Of']
      ].map(r=><button key={r[0]} onClick={()=>setInsight(buildInsight({title:`${selected.kind} — ${r[1]}`,subtitle:selected.name,definition:`${r[1]} is linked to the same ${selected.kind} Master rather than copied into a separate module.`,source:'Canonical master + relationship/event/evidence ledger'}))}><b>{r[0]}</b><span>{r[1]}</span></button>)}</div></section>
      <section className="p4d-panel span-7"><div className="p4d-panel-head"><div><RefreshCw/><span><b>Master-record lifecycle</b><small>Beginning → change → historical reconstruction</small></span></div></div><div className="p4d-stage-chain">{['Create / Import','Match / Dedupe','Validate','Activate','Monitor','Change / Effective Date','Archive / Retain'].map((x,i)=><React.Fragment key={x}><button onClick={()=>setInsight(buildInsight({title:`${selected.kind} — ${x}`,definition:`${x} workflow for ${selected.name}.`,automations:['Duplicate/external-ID match','Required-field validation','Source confidence / human review','Effective-date audit event','Downstream eligibility/report recalculation']}))}><small>0{i+1}</small><b>{x}</b></button>{i<6&&<ArrowRight/>}</React.Fragment>)}</div></section>
      <section className="p4d-panel span-5"><div className="p4d-panel-head"><div><Zap/><span><b>Automatic downstream effects</b><small>A master update must react everywhere</small></span></div></div><div className="p4d-report-subs">{[
        ['Driver CDL / medical change','Recalculate DQ + dispatch eligibility'],['Tractor / trailer defect','Update hold + maintenance + assignment'],['Carrier authority / insurance change','Escalate carrier operating risk'],['Customer / facility safety note','Update linked operating context'],['Terminal / manager assignment','Route ownership + reporting'],['Vendor repair evidence','Update work order + warranty + audit chain']
      ].map(r=><button key={r[0]} onClick={()=>setInsight(buildInsight({title:r[0],definition:r[1],automations:[`${r[0]} → ${r[1]}`,...buildInsight({title:'x'}).automations]}))}><span><b>{r[0]}</b><small>{r[1]}</small></span><ChevronRight/></button>)}</div></section>
    </div>
    <InsightOverlay insight={insight} onClose={()=>setInsight(null)}/>
  </div>
}
