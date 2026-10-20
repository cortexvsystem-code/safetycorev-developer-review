import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRight, BadgeCheck, BarChart3, BookOpenCheck,
  Building2, CalendarClock, CheckCircle2, ChevronRight, ClipboardCheck,
  ClipboardList, FileCheck2, FileSearch, FileText, Gauge, HardHat, History,
  IdCard, Link2, ListChecks, MapPin, Plus, RefreshCw, Search, ShieldAlert,
  ShieldCheck, Sparkles, Stethoscope, TimerReset, Truck, UploadCloud, UserCheck,
  UserPlus, Users, Warehouse, Wrench, Zap
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, RadialBarChart, RadialBar,
  BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, LineChart, Line
} from 'recharts';
import { Badge, Button, Table, Td, Th, cn } from './components/UI';

const CHART_COLORS = ['#0f766e','#2563eb','#d97706','#dc2626','#7c3aed','#64748b'];

const todayRows = [
  {id:'DRV-1001',type:'Driver',carrier:'Atlas Freight LLC',issue:'Medical renewal enters 15-day escalation',owner:'Safety / Driver',due:'Today 14:00',severity:'WATCH',module:'/dq-files'},
  {id:'ATR-1108',type:'Trailer',carrier:'Atlas Freight LLC',issue:'Unsafe DVIR defect awaiting repair proof + RTS',owner:'Shop / Safety',due:'Now',severity:'HOLD',module:'/maintenance'},
  {id:'VOE-0318',type:'VOE',carrier:'Mercury Freight',issue:'Prior employer response outstanding — attempt #3 due',owner:'DQ Processor',due:'Today',severity:'DUE',module:'/voe'},
  {id:'INSP-8821',type:'DOT Inspection',carrier:'Jupiter Hauling',issue:'Roadside inspection matched; 2 vehicle violations need review',owner:'Safety / Maintenance',due:'Today',severity:'REVIEW',module:'/dot-inspections'},
  {id:'CAP-0884',type:'Corrective Action',carrier:'Jupiter Hauling',issue:'HOS coaching CAP overdue; training not completed',owner:'Safety Manager',due:'Overdue 1 day',severity:'OVERDUE',module:'/corrective-actions'},
  {id:'APP-2411',type:'Application',carrier:'Swiftline Transport',issue:'Application complete; safety qualification package ready',owner:'Recruiter → Safety',due:'Today',severity:'READY',module:'/applications'},
  {id:'DA-0217',type:'Drug & Alcohol',carrier:'Atlas Freight LLC',issue:'Random selection notice pending driver acknowledgment',owner:'D&A Manager',due:'Today',severity:'DUE',module:'/drug-alcohol'},
  {id:'TRN-0314',type:'Training',carrier:'Mercury Freight',issue:'Brake / pre-trip refresher due for 8 drivers',owner:'Training / Safety',due:'Tomorrow',severity:'WATCH',module:'/training'},
];

const dqDistribution = [
  {name:'Ready',value:1088,key:'dq-ready',route:'/dq-files'},
  {name:'Due ≤30d',value:41,key:'dq-due',route:'/dq-files'},
  {name:'Review',value:37,key:'dq-review',route:'/dq-files'},
  {name:'Blocked',value:28,key:'dq-blocked',route:'/dq-files'},
];

const fleetDistribution = [
  {name:'Ready',value:2311,key:'fleet-ready',route:'/maintenance'},
  {name:'PM Due',value:74,key:'pm-due',route:'/maintenance'},
  {name:'Defect Review',value:31,key:'defect-review',route:'/maintenance'},
  {name:'Safety Hold',value:12,key:'fleet-hold',route:'/maintenance'},
];

const eventDistribution = [
  {name:'DQ / Credentials',value:41,key:'events-dq',route:'/dq-files'},
  {name:'Maintenance',value:23,key:'events-maint',route:'/maintenance'},
  {name:'DOT Inspections',value:18,key:'events-inspections',route:'/dot-inspections'},
  {name:'Training',value:32,key:'events-training',route:'/training'},
  {name:'D&A / SAP',value:11,key:'events-da',route:'/drug-alcohol'},
  {name:'Accident / Claims',value:6,key:'events-accident',route:'/accidents'},
];

const dueTrend = [
  {day:'Mon',created:24,closed:21,overdue:8},
  {day:'Tue',created:31,closed:28,overdue:7},
  {day:'Wed',created:27,closed:30,overdue:6},
  {day:'Thu',created:36,closed:31,overdue:9},
  {day:'Fri',created:29,closed:34,overdue:5},
  {day:'Sat',created:11,closed:13,overdue:4},
  {day:'Sun',created:8,closed:10,overdue:3},
];

const complianceTrend = [
  {m:'Mar',dq:88,maintenance:74,training:82,total:79},
  {m:'Apr',dq:90,maintenance:77,training:86,total:81},
  {m:'May',dq:91,maintenance:79,training:89,total:83},
  {m:'Jun',dq:93,maintenance:82,training:92,total:85},
  {m:'Jul',dq:94,maintenance:85,training:95,total:87},
  {m:'Aug',dq:94.2,maintenance:86,training:95.6,total:88.4},
];

const drilldowns: Record<string, any> = {
  'portfolio': {title:'Portfolio compliance readiness',summary:'Real readiness by regulatory and operating domain — not a generic formula page.',route:'/companies',rows:[
    ['Atlas Freight LLC','87%','12 holds · 42 DQ actions','Safety Director','Open carrier workspace'],
    ['Mercury Freight','94%','8 open actions','Safety Manager','Review due work'],
    ['Jupiter Hauling','78%','23 open · 8 overdue','Safety Director','Escalation required'],
    ['Swiftline Transport','91%','16 renewals','Carrier Admin','Monitor']
  ]},
  'dq-ready': {title:'DQ — ready drivers',summary:'Drivers whose applicable DQ hard gates are currently satisfied.',route:'/dq-files',rows:[['Elena Salinas','Atlas','100%','READY','No action'],['Rosa Martinez','Atlas','97%','READY','Annual calendar active'],['Samuel Torres','Mercury','99%','READY','No action']]},
  'dq-due': {title:'DQ — due in 30 days',summary:'Renewals and annual controls already in an automated reminder ladder.',route:'/dq-files',rows:[['Miguel Rodriguez','Medical','2026-09-12','WATCH','T-15 reminder'],['Carlos Alvarez','Annual MVR','2026-09-03','DUE','Order MVR'],['Sara Gomez','CDL','2026-09-20','WATCH','Driver upload request']]},
  'dq-review': {title:'DQ — human review',summary:'Evidence exists, but validation, discrepancy or reviewer decision is still open.',route:'/dq-files',rows:[['Carlos Alvarez','VOE vs application conflict','Today','REVIEW','Compare employment dates'],['L. Perez','Road test equivalent','Today','REVIEW','Document qualification basis'],['J. Walker','Medical source mismatch','Today','REVIEW','Authoritative verification']]},
  'dq-blocked': {title:'DQ — dispatch blocked',summary:'Drivers with a current hard-gate failure. Hiring status is not the same as dispatch eligibility.',route:'/dq-files',rows:[['A. Driver','Expired medical','NOW','HOLD','Remove from dispatch'],['B. Driver','Clearinghouse prohibited status review','NOW','HOLD','Restricted D&A review'],['C. Driver','CDL status not qualified','NOW','HOLD','Verify licensing status']]},
  'fleet-ready': {title:'Fleet — ready assets',summary:'Tractors and trailers with no active safety hold and no unresolved critical defect.',route:'/maintenance',rows:[['ATL-318','Tractor','READY','PM in 7,210 mi','Assigned'],['ATR-1180','Trailer','READY','Annual current','Assigned'],['ATL-481','Tractor','READY','PM in 4,120 mi','Assigned']]},
  'pm-due': {title:'Maintenance — PM due',summary:'Scheduled work created from mileage, engine-hour or calendar rules.',route:'/maintenance',rows:[['ATL-318','PM1','7,210 mi','DUE SOON','McAllen Shop'],['ATL-422','PM2','1,030 mi','DUE','Dallas Shop'],['ATR-1410','Annual / PM','18 days','DUE','Vendor appointment']]},
  'defect-review': {title:'Maintenance — unresolved defects',summary:'DVIR, fault and roadside defects that still require repair evidence or review.',route:'/maintenance',rows:[['ATR-1108','Marker light / brake evidence','REVIEW','Shop + Safety','Open work order'],['ATL-204','Steer tire','HOLD','Shop Bay 3','Repair proof'],['ATL-661','Air line leak','PENDING','Road vendor','Invoice + mechanic sign-off']]},
  'fleet-hold': {title:'Fleet — safety holds',summary:'Unsafe equipment blocked until documented repair and return-to-service approval.',route:'/maintenance',rows:[['ATL-204','Steer tire exposed cord','HOLD','Shop + Safety','RTS pending'],['ATR-1108','Repeat brake/light defects','HOLD','Maintenance','Work order open'],['ATL-708','Brake chamber leak','HOLD','Road service','Repair in progress']]},
  'events-dq': {title:'Today — DQ / credential work',summary:'Upcoming, due and blocked driver qualification requirements.',route:'/dq-files',rows:[['41','Expirations ≤30 days','Safety / Driver','Automation active','Open queue'],['18','Annual MVRs','Safety','8 overdue','Batch process'],['9','VOE follow-ups','DQ Processor','Attempt timers','Open VOE']]},
  'events-maint': {title:'Today — maintenance work',summary:'Unsafe defects, PM due and repair evidence that affect operating readiness.',route:'/maintenance',rows:[['12','Safety holds','Shop + Safety','Immediate','Open holds'],['31','Defect reviews','Maintenance','Today','Open defects'],['74','PM due','Fleet','Rolling','Schedule']]},
  'events-inspections': {title:'Today — DOT inspection work',summary:'New or unresolved roadside inspection events matched to driver and equipment.',route:'/dot-inspections',rows:[['18','New / unreviewed','Safety','FMCSA matched','Review'],['6','Vehicle-maintenance violations','Safety + Shop','Repair proof required','Open'],['2','Potential DataQ review','Safety Director','Evidence gathering','Evaluate']]},
  'events-training': {title:'Today — training work',summary:'Orientation, remedial, policy and corrective-action training assignments.',route:'/training',rows:[['32','Due assignments','Training','Driver app','Open'],['8','Brake / pre-trip refresher','Safety','Tomorrow','Deliver'],['4','Corrective action follow-ups','Safety','30/60/90','Measure']]},
  'events-da': {title:'Today — Drug & Alcohol / SAP work',summary:'Restricted program tasks, random testing and RTD/follow-up controls.',route:'/drug-alcohol',rows:[['7','Random notices','D&A Manager','Today','Acknowledge'],['2','Annual Clearinghouse queries','D&A Manager','Due','Conduct query'],['2','RTD / follow-up cases','Restricted','Active plan','Open restricted workspace']]},
  'events-accident': {title:'Today — accidents / claims',summary:'Incident intake, evidence and follow-up work requiring ownership.',route:'/accidents',rows:[['2','New incident intakes','Safety','Today','Complete evidence'],['3','Claims follow-ups','Claims / Safety','Open','Carrier/insurer response'],['1','Preventability review','Safety Committee','Due','Review']]},
};

function statusVariant(s:string){
  if(/READY|CURRENT|COMPLETE|SATISFIED|ACTIVE/.test(s)) return 'success';
  if(/HOLD|OVERDUE|BLOCK|CRITICAL/.test(s)) return 'error';
  if(/WATCH|DUE|REVIEW|PENDING/.test(s)) return 'warning';
  return 'neutral';
}

function Donut({data,onPick,centerTop,centerBottom}:{data:any[];onPick:(key:string)=>void;centerTop:string;centerBottom:string}){
  return <div className="p4e-donut-wrap">
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={82} paddingAngle={2}
          onClick={(entry:any)=>onPick(entry.key)} cursor="pointer">
          {data.map((_,i)=><Cell key={i} fill={CHART_COLORS[i%CHART_COLORS.length]}/>) }
        </Pie>
        <Tooltip/>
      </PieChart>
    </ResponsiveContainer>
    <div className="p4e-donut-center"><b>{centerTop}</b><span>{centerBottom}</span></div>
  </div>
}

function ReadinessGauge({onClick}:{onClick:()=>void}){
  const data=[{name:'Readiness',value:88.4,fill:'#0f766e'}];
  return <button className="p4e-gauge" onClick={onClick}>
    <ResponsiveContainer width="100%" height="100%">
      <RadialBarChart cx="50%" cy="78%" innerRadius="72%" outerRadius="100%" barSize={14} startAngle={180} endAngle={0} data={data}>
        <RadialBar background dataKey="value" cornerRadius={8}/>
      </RadialBarChart>
    </ResponsiveContainer>
    <div className="p4e-gauge-center"><strong>88.4%</strong><span>Portfolio compliance</span><small>Click for carrier-level detail</small></div>
  </button>
}

function DrilldownPanel({id,onClose}:{id:string;onClose:()=>void}){
  const nav=useNavigate(); const d=drilldowns[id] || drilldowns.portfolio;
  return <section className="p4e-drilldown">
    <div className="p4e-drill-head">
      <div><span>CONTEXTUAL DRILLDOWN — STAY IN DAILY OPERATIONS</span><h2>{d.title}</h2><p>{d.summary}</p></div>
      <div><Button variant="outline" onClick={()=>nav(d.route)}>Open full work queue <ArrowRight size={12}/></Button><button onClick={onClose} className="p4e-close">×</button></div>
    </div>
    <Table><thead><tr><Th>Record / Count</Th><Th>Issue / Domain</Th><Th>Due / Status</Th><Th>Owner</Th><Th>Next Action</Th></tr></thead><tbody>{d.rows.map((r:string[],i:number)=><tr key={i}>{r.map((x,j)=><Td key={j} className={j===0?'font-semibold':''}>{x}</Td>)}</tr>)}</tbody></Table>
    <div className="p4e-drill-actions"><div><Zap size={14}/><span><b>Automation attached:</b> reminders → escalation → hard-gate recalculation → evidence validation → next recurring task.</span></div><Button size="sm"><ClipboardCheck size={12}/> Create / assign action</Button></div>
  </section>
}

export function DailyOperationsCommandCenter(){
  const nav=useNavigate();
  const [drill,setDrill]=React.useState<string|null>(null);
  const [carrierScope,setCarrierScope]=React.useState('All Carriers');
  const [queueFilter,setQueueFilter]=React.useState('ALL');
  const visible=todayRows.filter(r=>queueFilter==='ALL'||r.type.toUpperCase().includes(queueFilter));
  return <div className="p4e-page">
    <div className="p4e-page-head">
      <div><span>DAILY SAFETY / COMPLIANCE OPERATIONS</span><h1>Operations Command</h1><p>Open the app and immediately see carriers, drivers, equipment, DQ, maintenance, inspections, D&A, training and today’s work — no abstract portfolio page.</p></div>
      <div className="p4e-head-actions">
        <select value={carrierScope} onChange={e=>setCarrierScope(e.target.value)}><option>All Carriers</option><option>Atlas Freight LLC</option><option>Mercury Freight</option><option>Jupiter Hauling</option><option>Swiftline Transport</option></select>
        <Button variant="outline" onClick={()=>nav('/document-intake')}><UploadCloud size={13}/> Upload documents</Button>
        <Button onClick={()=>nav('/implementation')}><Plus size={13}/> New tenant / carrier</Button>
      </div>
    </div>

    <div className="p4e-inventory-strip">
      {[
        ['Carriers','4','1 high risk','/companies',Building2],['Drivers','1,194','28 blocked','/drivers',Users],['Tractors','1,079','8 holds','/trucks',Truck],['Trailers','1,367','4 holds','/trailers',Warehouse],['DQ Files','1,194','83 attention','/dq-files',IdCard],['Maintenance','117','open jobs','/maintenance',Wrench],['Inspections','18','new','/dot-inspections',ClipboardCheck],['Accidents','6','open','/accidents',AlertTriangle]
      ].map(([label,value,sub,route,Icon]:any)=><button key={label} onClick={()=>nav(route)}><Icon size={16}/><span><b>{label}</b><strong>{value}</strong><small>{sub}</small></span><ChevronRight size={13}/></button>)}
    </div>

    <div className="p4e-quick-actions">
      {[
        ['Add driver','/applications',UserPlus],['Bulk DQ upload','/document-intake',FileSearch],['New DOT inspection','/dot-inspections',ClipboardCheck],['New accident / incident','/accidents',AlertTriangle],['Create work order','/maintenance',Wrench],['Assign training','/training',BookOpenCheck],['D&A / SAP task','/drug-alcohol',Stethoscope],['Corrective action','/corrective-actions',ListChecks]
      ].map(([label,route,Icon]:any)=><button key={label} onClick={()=>nav(route)}><Icon size={14}/>{label}</button>)}
    </div>

    <div className="p4e-chart-grid">
      <section className="p4e-card gauge-card"><div className="p4e-card-head"><div><Gauge/><span><b>Compliance readiness</b><small>Carrier-weighted · source validated</small></span></div><Badge variant="info">INTERACTIVE</Badge></div><ReadinessGauge onClick={()=>setDrill('portfolio')}/></section>

      <section className="p4e-card"><div className="p4e-card-head"><div><IdCard/><span><b>Driver qualification</b><small>Click any slice → actual drivers</small></span></div><Badge variant="info">1,194</Badge></div><Donut data={dqDistribution} centerTop="94.2%" centerBottom="DQ ready" onPick={setDrill}/><div className="p4e-legend">{dqDistribution.map((x,i)=><button key={x.key} onClick={()=>setDrill(x.key)}><i style={{background:CHART_COLORS[i%CHART_COLORS.length]}}/><span>{x.name}</span><b>{x.value}</b></button>)}</div></section>

      <section className="p4e-card"><div className="p4e-card-head"><div><Wrench/><span><b>Fleet condition</b><small>Tractors + trailers · click slice</small></span></div><Badge variant="info">2,428</Badge></div><Donut data={fleetDistribution} centerTop="95.1%" centerBottom="Fleet ready" onPick={setDrill}/><div className="p4e-legend">{fleetDistribution.map((x,i)=><button key={x.key} onClick={()=>setDrill(x.key)}><i style={{background:CHART_COLORS[i%CHART_COLORS.length]}}/><span>{x.name}</span><b>{x.value}</b></button>)}</div></section>

      <section className="p4e-card span-2"><div className="p4e-card-head"><div><BarChart3/><span><b>Today’s compliance workload</b><small>Click a bar or legend → corresponding work center</small></span></div><Badge variant="info">131 items</Badge></div><div className="p4e-pie-row"><div className="p4e-event-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={eventDistribution} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={2} onClick={(e:any)=>setDrill(e.key)} cursor="pointer">{eventDistribution.map((_,i)=><Cell key={i} fill={CHART_COLORS[i%CHART_COLORS.length]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div><div className="p4e-event-legend">{eventDistribution.map((x,i)=><button key={x.key} onClick={()=>setDrill(x.key)}><i style={{background:CHART_COLORS[i%CHART_COLORS.length]}}/><span>{x.name}</span><b>{x.value}</b><ChevronRight size={12}/></button>)}</div></div></section>

      <section className="p4e-card"><div className="p4e-card-head"><div><Activity/><span><b>Work created vs closed</b><small>7-day operations trend</small></span></div></div><div className="p4e-small-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={dueTrend}><CartesianGrid vertical={false}/><XAxis dataKey="day" fontSize={9}/><YAxis fontSize={9}/><Tooltip/><Bar dataKey="created" fill="#2563eb" radius={[3,3,0,0]}/><Bar dataKey="closed" fill="#0f766e" radius={[3,3,0,0]}/></BarChart></ResponsiveContainer></div><div className="p4e-chart-note"><b>Closure rate 96%</b><span>Overdue queue declined from 9 → 3</span></div></section>
    </div>

    {drill&&<DrilldownPanel id={drill} onClose={()=>setDrill(null)}/>} 

    <div className="p4e-main-grid">
      <section className="p4e-card p4e-work-queue"><div className="p4e-card-head"><div><ListChecks/><span><b>Today’s work queue</b><small>Every row has owner, due date, source module and next action</small></span></div><div className="p4e-filter-row">{['ALL','DRIVER','MAINTENANCE','DOT','TRAINING'].map(x=><button className={queueFilter===x?'active':''} key={x} onClick={()=>setQueueFilter(x)}>{x}</button>)}</div></div><Table><thead><tr><Th>Record</Th><Th>Carrier</Th><Th>Issue</Th><Th>Owner</Th><Th>Due</Th><Th>Status</Th><Th>Actions</Th></tr></thead><tbody>{visible.map(r=><tr key={r.id} className="p4e-click-row" onClick={()=>nav(r.module)}><Td><b>{r.id}</b><small>{r.type}</small></Td><Td>{r.carrier}</Td><Td>{r.issue}</Td><Td>{r.owner}</Td><Td>{r.due}</Td><Td><Badge variant={statusVariant(r.severity) as any}>{r.severity}</Badge></Td><Td><ChevronRight size={14}/></Td></tr>)}</tbody></Table></section>

      <section className="p4e-card p4e-automation-today"><div className="p4e-card-head"><div><Zap/><span><b>Automations running today</b><small>Not reports after the fact — preventive control</small></span></div><Button size="sm" variant="outline" onClick={()=>nav('/automation-center')}>Manage rules</Button></div>{[
        ['Medical / CDL renewal ladder','18 drivers','T-60/30/15/7/1 → hold if expired','ACTIVE'],['Annual MVR + review','24 drivers','Auto-create → order → reviewer → next annual','ACTIVE'],['VOE good-faith timer','9 employers','Attempt 3/7/14/21/28/30','ACTIVE'],['Unsafe DVIR / defect','3 assets','Hold → work order → proof → mechanic → safety RTS','ACTIVE'],['Roadside inspection','18 events','FMCSA match → violations → CAP / repair / DataQ','MAPPED'],['Training / corrective action','32 assignments','Deliver → remind → quiz/ack → 30/60/90 measure','ACTIVE']
      ].map(r=><button key={r[0]} onClick={()=>nav('/automation-center')}><span><b>{r[0]}</b><small>{r[2]}</small></span><em>{r[1]}</em><Badge variant={r[3]==='ACTIVE'?'success':'info'}>{r[3]}</Badge><ChevronRight size={13}/></button>)}</section>
    </div>

    <section className="p4e-card p4e-trend-card"><div className="p4e-card-head"><div><Activity/><span><b>Six-month compliance outcome</b><small>Use this for management reporting; every series links back to actual work centers</small></span></div><Button size="sm" variant="outline" onClick={()=>nav('/reports')}>Open report studio</Button></div><div className="p4e-wide-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={complianceTrend}><CartesianGrid vertical={false}/><XAxis dataKey="m" fontSize={9}/><YAxis domain={[60,100]} fontSize={9}/><Tooltip/><Line dataKey="dq" stroke="#2563eb" strokeWidth={2.2}/><Line dataKey="maintenance" stroke="#0f766e" strokeWidth={2.2}/><Line dataKey="training" stroke="#7c3aed" strokeWidth={2.2}/><Line dataKey="total" stroke="#111827" strokeWidth={2.8}/></LineChart></ResponsiveContainer></div></section>
  </div>
}

const onboardingSteps = [
  {name:'Create tenant & carrier',icon:Building2,desc:'Contract/service mode, legal carrier identity, USDOT/MC, contacts, terminals, permissions.',actions:['USDOT lookup / carrier identity','Create tenant boundary','Assign consulting owner','Create carrier administrators']},
  {name:'Bulk company documents',icon:UploadCloud,desc:'Upload existing company policies, authority/insurance, permits, audit material and program documents in one batch.',actions:['Drag ZIP / PDF / image batch','OCR classify documents','Duplicate/version detection','Route to governed file family']},
  {name:'Import existing drivers',icon:Users,desc:'Load current driver roster, then reconcile every driver to a lifetime Driver Master and DQ baseline.',actions:['CSV / spreadsheet roster','Bulk driver document upload','Identity matching / dedupe','Create DQ requirement ledger']},
  {name:'Import tractors & trailers',icon:Truck,desc:'Create asset masters from CSV, ELD/telematics or existing maintenance files and match historical evidence.',actions:['VIN / unit import','Samsara external-ID mapping','PM / annual baseline','DVIR / repair history intake']},
  {name:'Configure compliance programs',icon:ShieldCheck,desc:'DQ, D&A, Clearinghouse, SAP/RTD, HOS, maintenance, accident, training and corrective-action rules.',actions:['Assign program owners','Configure renewal rules','Set escalation / safety holds','Set role-restricted files']},
  {name:'Connect sources',icon:Link2,desc:'Map FMCSA, Samsara/ELD, OCR/document intake and carrier communications to canonical records.',actions:['FMCSA carrier / inspection mapping','Samsara driver / unit / HOS / DVIR mapping','External IDs and conflict rules','Webhook / sync schedule design']},
  {name:'Run baseline audit',icon:FileCheck2,desc:'The system compares what was uploaded against what should exist and creates real work — not a document-count score.',actions:['DQ audit by driver','Maintenance audit by asset','D&A / SAP program audit','Training / accident / inspection baseline']},
  {name:'Resolve gaps & go live',icon:BadgeCheck,desc:'Assign owners, deadlines and evidence; hard gates remain blocked until satisfied. Then start daily continuous monitoring.',actions:['Corrective-action ownership','Due-date calendar created','Dispatch / RTS eligibility calculated','Daily command center activated']},
];

export function CarrierOnboardingOperations(){
  const nav=useNavigate(); const [index,setIndex]=React.useState(0); const step=onboardingSteps[index]; const StepIcon=step.icon;
  const [batch,setBatch]=React.useState('Company master documents');
  return <div className="p4e-page">
    <div className="p4e-page-head"><div><span>NEW TENANT / CARRIER IMPLEMENTATION</span><h1>Carrier Onboarding Operations</h1><p>Simulate the actual first day: receive a new carrier, upload what they already have, discover drivers and assets, connect sources, audit the baseline, assign gaps and only then go live.</p></div><div className="p4e-head-actions"><Button variant="outline" onClick={()=>setIndex(0)}><RefreshCw size={12}/> Reset simulation</Button><Button onClick={()=>setIndex(i=>Math.min(onboardingSteps.length-1,i+1))}>Advance step <ArrowRight size={12}/></Button></div></div>
    <div className="p4e-onboard-progress">{onboardingSteps.map((s,i)=><button key={s.name} className={cn(i===index&&'active',i<index&&'done')} onClick={()=>setIndex(i)}><i>{i<index?<CheckCircle2 size={13}/>:i+1}</i><span>{s.name}</span></button>)}</div>
    <div className="p4e-onboard-layout">
      <aside className="p4e-card p4e-onboard-summary"><div className="p4e-card-head"><div><Building2/><span><b>Atlas Freight LLC</b><small>Implementation simulation</small></span></div><Badge variant="warning">NOT LIVE</Badge></div>{[
        ['USDOT','1234567'],['MC','MC-654321'],['Drivers discovered','720'],['Tractors','650'],['Trailers','810'],['Company docs','184'],['Driver docs','8,420'],['Maintenance docs','3,210'],['Unclassified','417']
      ].map(r=><div className="p4e-keyval" key={r[0]}><span>{r[0]}</span><b>{r[1]}</b></div>)}<div className="p4e-go-live"><span>Go-live readiness</span><b>{Math.round((index/onboardingSteps.length)*100)}%</b><i><em style={{width:`${Math.round((index/onboardingSteps.length)*100)}%`}}/></i></div></aside>
      <main className="p4e-card p4e-onboard-main"><div className="p4e-stage-title"><div className="icon"><StepIcon size={20}/></div><div><span>STEP {index+1} OF {onboardingSteps.length}</span><h2>{step.name}</h2><p>{step.desc}</p></div></div>
        <div className="p4e-stage-actions">{step.actions.map((x,i)=><button key={x}><i>0{i+1}</i><span><b>{x}</b><small>{i<2?'Automated / assisted':'Human approval where needed'}</small></span><Badge variant={i<2?'info':'neutral'}>{i<2?'SYSTEM':'CONTROL'}</Badge></button>)}</div>
        {index===1&&<div className="p4e-upload-workbench"><div className="p4e-upload-categories">{['Company master documents','DQ / driver documents','Drug & Alcohol / SAP','Maintenance / DVIR / repair','DOT inspections','Accidents / claims','Training / policies','Permits / registrations'].map(x=><button className={batch===x?'active':''} onClick={()=>setBatch(x)} key={x}>{x}<ChevronRight size={12}/></button>)}</div><div className="p4e-dropzone"><UploadCloud size={30}/><h3>{batch}</h3><p>Drop a complete historical batch. SafetyCoreV classifies, OCRs, deduplicates, matches carrier/driver/unit, proposes file destination and creates human-review exceptions.</p><Button><UploadCloud size={12}/> Choose files / ZIP</Button><div className="p4e-drop-results"><span><b>2,418</b> matched</span><span><b>47</b> duplicates</span><span><b>31</b> conflicts</span><span><b>19</b> unclassified</span></div></div></div>}
        {index===2&&<div className="p4e-baseline-table"><Table><thead><tr><Th>Driver</Th><Th>Identity</Th><Th>Application</Th><Th>MVR</Th><Th>Medical</Th><Th>VOE</Th><Th>Clearinghouse</Th><Th>Dispatch</Th></tr></thead><tbody>{[['Miguel Rodriguez','MATCHED','FOUND','CURRENT','DUE 15D','PENDING','CURRENT','WATCH'],['Elena Salinas','MATCHED','FOUND','CURRENT','CURRENT','COMPLETE','CURRENT','READY'],['Carlos Alvarez','MATCHED','FOUND','DUE','CURRENT','REVIEW','CURRENT','HOLD'],['New / unknown record','REVIEW','FOUND','MISSING','UNKNOWN','UNKNOWN','UNKNOWN','HOLD']].map(r=><tr key={r[0]}>{r.map((x,j)=><Td key={j}>{j===0?<b>{x}</b>:<Badge variant={statusVariant(x) as any}>{x}</Badge>}</Td>)}</tr>)}</tbody></Table></div>}
        {index===6&&<div className="p4e-audit-grid">{[['DQ files','720','83 gaps','28 hard-gate blocks'],['Drug & Alcohol','720','11 actions','2 restricted SAP/RTD'],['Tractors','650','52 due','8 safety holds'],['Trailers','810','65 due','4 safety holds'],['DOT inspections','342 history','18 unresolved','6 repeat defect links'],['Accidents','44 history','6 open','3 preventability reviews'],['Training','720','32 due','8 remedial'],['Company programs','18','4 review','2 policy updates']].map(r=><button key={r[0]}><span>{r[0]}</span><b>{r[1]}</b><small>{r[2]}</small><em>{r[3]}</em><ChevronRight size={13}/></button>)}</div>}
        {index===7&&<div className="p4e-live-check"><h3>Go-live gate</h3>{['Every active driver has a calculated qualification / dispatch state','Every tractor and trailer has a maintenance / annual / hold state','D&A / Clearinghouse / SAP ownership is assigned and restricted','Recurring annuals and expirations have next due dates','FMCSA / Samsara source mapping is configured or explicitly pending','Every unresolved gap has owner + deadline + evidence requirement','Carrier user permissions are validated','Daily Operations Command becomes the default landing page'].map(x=><div key={x}><CheckCircle2/><span>{x}</span></div>)}<Button onClick={()=>nav('/')}>Activate carrier → Daily Operations <ArrowRight size={12}/></Button></div>}
      </main>
    </div>
  </div>
}

type ModuleDef = {title:string;subtitle:string;icon:any;kpis:[string,string,string][];automation:string[];rows:string[][];columns:string[];primary?:string};
const moduleDefs:Record<string,ModuleDef> = {
  drivers:{title:'Drivers',subtitle:'Lifetime Driver Masters, current assignment, qualification, safety, training and retention.',icon:Users,primary:'Add driver',kpis:[['Active','1,194','28 blocked'],['New hire ≤90d','86','14 watch'],['Medical due ≤30d','21','automated'],['CDL due ≤60d','14','automated'],['Training due','32','driver app'],['Open safety actions','18','4 overdue']],columns:['Driver','Carrier','Assignment','DQ','Medical','Training','Safety','Status'],rows:[['Miguel Rodriguez','Atlas','ATL-204 / ATR-1108','92%','Due 09/12','Current','1 open','WATCH'],['Elena Salinas','Atlas','ATL-318 / ATR-1180','100%','Current','Current','Clear','READY'],['Carlos Alvarez','Atlas','ATL-481 / ATR-1302','86%','Current','Due','2 review','HOLD'],['Rosa Martinez','Atlas','ATL-508 / ATR-1410','97%','Current','Current','Clear','READY']],automation:['Credential expirations create renewal ladders','Safety events create corrective-action reviews','Driver status recalculates dispatch eligibility','1/7/14/30/60/90 retention check-ins auto-create']},
  trucks:{title:'Trucks',subtitle:'Tractor master, assignment, DVIR, PM, inspections, repair, permits and lifetime evidence.',icon:Truck,primary:'Add tractor',kpis:[['Tractors','1,079','portfolio'],['Ready','1,041','96.5%'],['Safety hold','8','blocked'],['PM due','39','30d'],['Annual due','17','45d'],['Road repairs','24','open']],columns:['Unit','Carrier','Driver','Mileage','PM','Annual','Defects','Status'],rows:[['ATL-204','Atlas','Miguel Rodriguez','487,233','1,658 mi','11/18','1 critical','HOLD'],['ATL-318','Atlas','Elena Salinas','392,847','7,210 mi','01/09','0','READY'],['ATL-481','Atlas','Carlos Alvarez','612,188','4,120 mi','12/05','0','READY']],automation:['Mileage/engine-hour/calendar PM triggers','Unsafe DVIR blocks availability','Roadside violations reconcile to repair history','Repair closure requires evidence + RTS']},
  trailers:{title:'Trailers',subtitle:'Trailer master, reefer/van profile, DVIR, annual inspection, repair, tires, parts and permit evidence.',icon:Warehouse,primary:'Add trailer',kpis:[['Trailers','1,367','portfolio'],['Ready','1,319','96.5%'],['Safety hold','4','blocked'],['Annual due','26','45d'],['Defect review','17','open'],['Reefer PM due','12','30d']],columns:['Unit','Type','Carrier','Assignment','Annual','Defects','Repair','Status'],rows:[['ATR-1108','Reefer','Atlas','ATL-204','10/30','2','Open WO','HOLD'],['ATR-1180','Reefer','Atlas','ATL-318','01/17','0','—','READY'],['ATR-1302','Dry Van','Atlas','ATL-481','12/22','0','—','READY']],automation:['Annual and reefer service calendars','DVIR defect → work order','Tire/part/warranty linkage','Next driver verifies resolved defects']},
  dq:{title:'DQ Files',subtitle:'Driver qualification evidence, annual controls, hard gates and audit-ready export.',icon:IdCard,primary:'Bulk DQ upload',kpis:[['DQ files','1,194','active'],['Ready','1,088','91.1%'],['Due ≤30d','41','automated'],['Human review','37','open'],['Blocked','28','hard gate'],['VOE open','19','timers']],columns:['Driver','Application','Initial MVR','Medical','Road test','VOE','Clearinghouse','Dispatch'],rows:[['Miguel Rodriguez','Complete','Current','Due 15d','Equivalent','Complete','Current','WATCH'],['Elena Salinas','Complete','Current','Current','Equivalent','Complete','Current','READY'],['Carlos Alvarez','Complete','Due','Current','Review','Pending','Current','HOLD']],automation:['Requirement object per applicable rule','Document exists ≠ requirement satisfied','Annual MVR + Clearinghouse next due created automatically','Hard-gate failures block dispatch only where applicable']},
  inspections:{title:'DOT Inspections',subtitle:'FMCSA roadside inspection intake, violations, OOS, driver/unit matching, repair and corrective action.',icon:ClipboardCheck,primary:'Add inspection',kpis:[['New','18','unreviewed'],['OOS','3','active'],['Vehicle violations','24','maintenance link'],['Driver violations','11','safety link'],['DataQ review','2','potential'],['CAP open','14','follow-up']],columns:['Inspection','Carrier','Driver','Unit','Level','Violations','OOS','Next action'],rows:[['TX-88211','Atlas','Miguel Rodriguez','ATL-204','Level I','2 vehicle','Yes','Repair + CAP'],['TN-44129','Mercury','S. Torres','MRC-118','Level III','1 driver','No','Coaching'],['OK-99181','Jupiter','R. Gomez','JUP-319','Level II','0','No','Close']],automation:['FMCSA event → entity match','Violation → BASIC / category / severity','Vehicle violation → maintenance work','Driver violation → coaching/training/CAP','Repeat violation → escalation / DataQ evidence review']},
  accidents:{title:'Accidents / Incidents',subtitle:'Intake, police/party data, evidence, claim, preventability, corrective action and litigation hold.',icon:AlertTriangle,primary:'New incident',kpis:[['Open incidents','6','active'],['Claims','4','open'],['Preventability','3','review'],['Injury','1','restricted'],['Evidence gaps','7','tasks'],['Legal holds','2','active']],columns:['Incident','Date','Carrier','Driver / Unit','Severity','Claim','Preventability','Next action'],rows:[['INC-260817','08/17/26','UP Trucking','O. Tamez / UPT-220','Property only','Open','Review','Police report follow-up'],['INC-260822','08/22/26','Atlas','M. Rodriguez / ATL-204','Minor','Record only','Non-preventable','Close evidence'],['INC-260824','08/24/26','Mercury','S. Torres / MRC-118','Claim','Open','Pending','Insurer response']],automation:['Driver mobile accident intake','Evidence checklist and missing-item reminders','Claim / WC / litigation links remain separate','Preventability decision can trigger corrective action']},
  da:{title:'Drug & Alcohol Program',subtitle:'Pre-employment, random, post-accident, reasonable suspicion, RTD and Clearinghouse controls with restricted access.',icon:Stethoscope,primary:'New D&A task',kpis:[['Covered drivers','1,194','program'],['Random pool','1,194','current'],['Random notices','7','today'],['Clearinghouse due','2','annual'],['Restricted cases','2','SAP/RTD'],['Policy receipts','96%','current']],columns:['Driver / Group','Requirement','Due','Status','Owner','Evidence','Access','Next action'],rows:[['Random Q3 pool','Selection / testing','Today','DUE','D&A Manager','Pending','Restricted','Complete notices'],['Miguel Rodriguez','Annual Clearinghouse','09/04','WATCH','D&A Manager','Current consent','Restricted','Run query'],['Restricted Case A','RTD / follow-up','Active','HOLD','Designated Manager','Plan controlled','Restricted','Continue plan']],automation:['Pre-employment / annual query calendar','Random selection workflow','Post-accident decision workflow','Restricted SAP/RTD follow-up plan scheduling','No general DQ exposure of confidential results']},
  sap:{title:'SAP / Return-to-Duty',subtitle:'Restricted Substance Abuse Professional referral, RTD and follow-up-testing compliance workflow.',icon:ShieldAlert,primary:'Open restricted case',kpis:[['Active SAP cases','2','restricted'],['RTD pending','1','blocked'],['Follow-up plans','2','active'],['Tests due','1','confidential'],['Missed tests','0','current'],['Access roles','3','restricted']],columns:['Case','Driver','Stage','Restriction','Owner','Next due','Status','Action'],rows:[['SAP-0007','Restricted Driver A','Follow-up testing','No safety-sensitive duty if noncompliant','D&A Manager','09/05','ACTIVE','Schedule test'],['SAP-0011','Restricted Driver B','RTD pending','Prohibited','D&A Manager','Now','HOLD','Verify RTD process']],automation:['Access control enforced by role','Plan obligations follow driver when applicable','Follow-up due dates auto-create confidential tasks','Dispatch eligibility respects unresolved prohibited status']},
  training:{title:'Training',subtitle:'Orientation, policy, recurrent and corrective/remedial training with assignment, completion and effectiveness.',icon:BookOpenCheck,primary:'Assign training',kpis:[['Assigned','84','open'],['Due today','14','driver app'],['Overdue','8','escalate'],['Corrective','12','safety linked'],['Orientation','22','new hires'],['Completion','95.6%','30d']],columns:['Training','Audience','Carrier','Due','Completion','Trigger','Owner','Action'],rows:[['Brake / pre-trip refresher','8 drivers','Atlas','Tomorrow','63%','DOT / DVIR trend','Safety','Remind'],['HOS / PC refresher','12 drivers','Jupiter','Today','75%','CAP','Safety','Escalate 3'],['Orientation 2026','22 new hires','Portfolio','Rolling','91%','New hire','Training','Complete']],automation:['Violation / safety event can assign targeted course','Driver app delivery + reminders','Quiz / acknowledgment preserved as evidence','30/60/90 effectiveness check after corrective training']},
  voe:{title:'VOE / Safety Performance History',subtitle:'Prior-employer investigations with request delivery, attempts, responses, discrepancies and good-faith evidence.',icon:FileSearch,primary:'Send VOE request',kpis:[['Open employers','19','active'],['Due attempt','9','today'],['Responses','61','30d'],['No response','7','timer'],['Conflicts','4','review'],['30-day review','2','due']],columns:['Driver','Employer','Sent','Attempts','Response','Conflict','Due','Action'],rows:[['Carlos Alvarez','ABC Freight','08/05','2','Pending','—','Today','Attempt #3'],['S. Torres','Roadway LLC','08/02','3','Received','Dates differ','Review','Compare'],['R. Gomez','FleetCo','07/30','5','No response','—','30-day','Good-faith review']],automation:['Day 3/7/14/21/28/30 reminders','Email/fax/phone/mail/manual evidence accepted','Response parsed into driver investigation history','Application vs VOE discrepancies create review case']},
  hos:{title:'HOS / ELD',subtitle:'Hours, certifications, violations, PC review, first-time 7-day statement and ELD source linkage.',icon:TimerReset,primary:'Open HOS review',kpis:[['Drivers on ELD','1,176','connected'],['Uncertified logs','14','today'],['Potential violations','11','review'],['PC reviews','6','open'],['Malfunctions','2','active'],['7-day onboarding','4','new hires']],columns:['Driver','ELD','Clock / Issue','Source','Severity','Owner','Status','Action'],rows:[['Miguel Rodriguez','Samsara','Uncertified yesterday','ELD','WATCH','Safety','OPEN','Driver certify'],['S. Torres','Samsara','PC review','ELD + location','REVIEW','Safety','OPEN','Review purpose'],['New Hire A','Pending','Prior 7-day statement','Onboarding','DUE','Processor','OPEN','Complete before dispatch']],automation:['Samsara HOS sync','Uncertified-log reminders','Potential violations → review / coaching','First-time 7-day onboarding hard gate where applicable']},
  corrective:{title:'Corrective Actions',subtitle:'Root cause, owner, deadline, evidence, training, approval and measured effectiveness.',icon:ListChecks,primary:'Create corrective action',kpis:[['Open','47','portfolio'],['Overdue','8','escalate'],['Driver','24','active'],['Equipment','13','active'],['Carrier program','10','active'],['Effectiveness due','12','30/60/90']],columns:['CAP','Subject','Trigger','Root cause','Owner','Due','Status','Measure'],rows:[['CAP-0884','Jupiter HOS coaching','Repeat HOS','Planning / behavior','Safety','Overdue','OVERDUE','30d pending'],['CAP-0901','ATR-1108 defects','DOT + DVIR','Repair verification','Shop + Safety','Today','OPEN','60d repeat check'],['CAP-0914','DQ annual backlog','Internal audit','Ownership / process','Safety Director','09/03','OPEN','30d audit']],automation:['Event/threshold can create draft CAP','Human assigns root cause and approves consequence','Due-date escalation','Closure requires evidence','30/60/90 effectiveness measurement auto-scheduled']},
  applications:{title:'Driver Applications',subtitle:'Mobile-first FMCSA application, processor review, discrepancies and safety qualification handoff.',icon:ClipboardList,primary:'Invite applicant',kpis:[['Leads','84','30d'],['Pre-screen','51','active'],['Full apps','27','active'],['Processing','14','review'],['Qualification ready','8','safety'],['Hired','12','30d']],columns:['Applicant','Carrier','Stage','Application','Employment','Documents','Safety','Next action'],rows:[['Applicant A','Atlas','Processing','Complete','10-year review','CDL uploaded','Pending','VOE / MVR'],['Applicant B','Mercury','Qualification ready','Complete','Complete','Complete','Review','Safety decision'],['Applicant C','Jupiter','Pre-screen','Started','—','—','—','Finish screening']],automation:['SMS secure invite','Save/continue persistent Driver Portal identity','Application gap / inconsistency detection','Employer entries create VOE work','Recruiter handoff never equals Safety approval']},
};

export function OperationalModule({kind}:{kind:keyof typeof moduleDefs}){
  const nav=useNavigate(); const d=moduleDefs[kind]; const Icon=d.icon;
  return <div className="p4e-page"><div className="p4e-page-head"><div><span>DAILY OPERATIONS MODULE</span><h1>{d.title}</h1><p>{d.subtitle}</p></div><div className="p4e-head-actions"><Button variant="outline"><Search size={12}/> Search / filter</Button><Button><Plus size={12}/> {d.primary||'New record'}</Button></div></div>
    <div className="p4e-module-kpis">{d.kpis.map(r=><button key={r[0]}><span>{r[0]}</span><b>{r[1]}</b><small>{r[2]}</small></button>)}</div>
    <div className="p4e-main-grid"><section className="p4e-card p4e-work-queue"><div className="p4e-card-head"><div><Icon/><span><b>{d.title} work queue</b><small>Operational records — click rows to open the complete workspace</small></span></div><Button size="sm" variant="outline">Saved views</Button></div><Table><thead><tr>{d.columns.map(x=><Th key={x}>{x}</Th>)}</tr></thead><tbody>{d.rows.map((r,i)=><tr key={i} className="p4e-click-row">{r.map((x,j)=><Td key={j} className={j===0?'font-semibold':''}>{j===r.length-1&&/READY|HOLD|WATCH|DUE|OPEN|OVERDUE|ACTIVE/.test(x)?<Badge variant={statusVariant(x) as any}>{x}</Badge>:x}</Td>)}</tr>)}</tbody></Table></section><section className="p4e-card p4e-automation-today"><div className="p4e-card-head"><div><Zap/><span><b>Automation</b><small>Preventive controls for this module</small></span></div></div>{d.automation.map((x,i)=><button key={x}><span><b>Rule {String(i+1).padStart(2,'0')}</b><small>{x}</small></span><Badge variant="success">ACTIVE DESIGN</Badge></button>)}<Button variant="outline" onClick={()=>nav('/automation-center')}>Open Automation Center</Button></section></div>
  </div>
}

export function DocumentIntakeOperations(){
  const nav=useNavigate(); const [category,setCategory]=React.useState('All documents');
  return <div className="p4e-page"><div className="p4e-page-head"><div><span>MULTI-CARRIER DOCUMENT OPERATIONS</span><h1>Bulk Document Intake</h1><p>Upload company, driver, equipment and safety documents without entering every carrier or driver first. OCR/classification proposes the correct tenant, carrier, entity and file family for human review.</p></div><div className="p4e-head-actions"><Button variant="outline" onClick={()=>nav('/implementation')}>New carrier intake</Button><Button><UploadCloud size={12}/> Upload files / ZIP</Button></div></div><div className="p4e-upload-workbench"><div className="p4e-upload-categories">{['All documents','Company / authority','Driver / DQ','Drug & Alcohol / SAP','Maintenance / DVIR','DOT inspections','Accidents / claims','Training / policy','Permits / registrations'].map(x=><button className={category===x?'active':''} onClick={()=>setCategory(x)} key={x}>{x}<ChevronRight size={12}/></button>)}</div><div className="p4e-dropzone"><UploadCloud size={34}/><h3>{category}</h3><p>Drag a mixed batch. SafetyCoreV should OCR, identify document type, find carrier/driver/unit, compare old/new values, detect duplicates/conflicts, propose destination, and create missing follow-up tasks.</p><Button>Choose files / folders</Button><div className="p4e-drop-results"><span><b>9,844</b> auto-matched</span><span><b>214</b> changed values</span><span><b>81</b> conflicts</span><span><b>43</b> human review</span></div></div></div><section className="p4e-card"><div className="p4e-card-head"><div><FileSearch/><span><b>Review queue</b><small>Human confirmation before official master-record changes</small></span></div></div><Table><thead><tr><Th>Document</Th><Th>Proposed Carrier</Th><Th>Entity</Th><Th>Type</Th><Th>Detected Change</Th><Th>Confidence</Th><Th>Action</Th></tr></thead><tbody>{[['Medical_Card_0901.pdf','Atlas Freight','Miguel Rodriguez','Medical','Expiration changed','98%','Verify authoritative status'],['CDL_front.jpg','Mercury Freight','S. Torres','CDL','Restriction changed','94%','Human confirm'],['invoice_48221.pdf','Atlas Freight','ATL-204','Repair invoice','Parts / labor extracted','97%','Attach to work order'],['inspection_TX88211.pdf','Atlas Freight','Driver + Unit match','DOT inspection','2 violations','99%','Create inspection case']].map(r=><tr key={r[0]}>{r.map((x,i)=><Td key={i} className={i===0?'font-semibold':''}>{x}</Td>)}</tr>)}</tbody></Table></section></div>
}
