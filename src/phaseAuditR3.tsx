import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity, AlertTriangle, Archive, BadgeCheck, BarChart3, BookOpenCheck, Box, Building2,
  CalendarClock, Check, CheckCircle2, ChevronRight, ClipboardCheck, Clock3, FileArchive,
  FileCheck2, FileSearch, FileText, FolderArchive, Gauge, History, IdCard, Inbox, Layers3,
  ListChecks, Mail, PackageCheck, Printer, RefreshCw, Search, ShieldAlert, ShieldCheck,
  Sparkles, TimerReset, Truck, UploadCloud, UserCheck, Users, Wrench, Zap
} from 'lucide-react';
import {
  ResponsiveContainer, RadialBarChart, RadialBar, PieChart, Pie, Cell, Tooltip,
  BarChart, Bar, CartesianGrid, XAxis, YAxis, LineChart, Line
} from 'recharts';
import { Badge, Button, Table, Td, Th, cn } from './components/UI';
import { MOCK_CARRIER_PROFILES } from './mockData';

const COLORS=['#0f766e','#2563eb','#d97706','#dc2626','#7c3aed','#0891b2','#64748b'];

type AuditMode='readiness'|'new-entrant'|'intake'|'matrix'|'mock'|'active'|'cap'|'packets'|'automation'|'history';
type AuditCarrier={id:string;name:string;usdot:string;mc:string;city:string;drivers:number;tractors:number;trailers:number;newEntrant:boolean;programDay:number;auditIn:number;health:number};

const auditCarriers:Record<string,AuditCarrier>={
  'CAR-500':{id:'CAR-500',name:'Atlas Freight LLC',usdot:'1234567',mc:'MC-654321',city:'McAllen, TX',drivers:12,tractors:10,trailers:14,newEntrant:true,programDay:147,auditIn:28,health:71},
  'CAR-501':{id:'CAR-501',name:'Mercury Freight',usdot:'2641882',mc:'MC-811022',city:'Laredo, TX',drivers:18,tractors:16,trailers:20,newEntrant:false,programDay:620,auditIn:0,health:94},
  'CAR-502':{id:'CAR-502',name:'Jupiter Hauling',usdot:'3517718',mc:'MC-992710',city:'Dallas, TX',drivers:14,tractors:12,trailers:15,newEntrant:true,programDay:221,auditIn:46,health:78},
  'CAR-503':{id:'CAR-503',name:'Swiftline Transport',usdot:'4188801',mc:'MC-118044',city:'Nashville, TN',drivers:9,tractors:8,trailers:11,newEntrant:false,programDay:810,auditIn:0,health:91},
  'CAR-UP':{id:'CAR-UP',name:'UP Trucking Services LLC',usdot:'0000000',mc:'MC-PENDING',city:'Hidalgo, TX',drivers:22,tractors:20,trailers:28,newEntrant:false,programDay:900,auditIn:0,health:89},
};

const modes:[AuditMode,string,any][]=[
  ['readiness','Readiness',Gauge],['new-entrant','New Entrant',ShieldCheck],['intake','Intake Room',Inbox],
  ['matrix','Gap Matrix',ListChecks],['mock','Mock Audit',ClipboardCheck],['active','Active Audit',FileSearch],
  ['cap','Findings / CAP',Wrench],['packets','Audit Packets',PackageCheck],['automation','Automation Lab',Zap],['history','History',History]
];

const domains=[
  {key:'dq',name:'Driver Qualification',value:76,open:8,critical:1,reg:'49 CFR Part 391',owner:'Safety / DQ'},
  {key:'hos',name:'HOS / Duty Status',value:82,open:5,critical:0,reg:'49 CFR Part 395',owner:'Safety / Logs'},
  {key:'da',name:'Drug & Alcohol',value:91,open:2,critical:1,reg:'49 CFR Part 382 / Part 40',owner:'D&A Manager'},
  {key:'maint',name:'Vehicle Maintenance',value:63,open:11,critical:2,reg:'49 CFR Part 396',owner:'Maintenance'},
  {key:'acc',name:'Accident Register',value:88,open:3,critical:0,reg:'49 CFR 390.15',owner:'Safety / Claims'},
  {key:'carrier',name:'Carrier / Insurance',value:96,open:1,critical:0,reg:'Registration / financial responsibility',owner:'Carrier Admin'},
  {key:'training',name:'Training / Policies',value:79,open:7,critical:0,reg:'Carrier program / event driven',owner:'Training'},
  {key:'fmcsa',name:'Roadside / FMCSA',value:84,open:4,critical:0,reg:'SMS / roadside evidence',owner:'Safety'},
];

const gapRows=[
  ['CRIT-001','Vehicle Maintenance','Truck 106','Annual inspection evidence missing','49 CFR 396.17','CRITICAL','Maintenance','NOW','Operating status review / upload annual inspection'],
  ['CRIT-002','Drug & Alcohol','Program','Program implementation evidence requires verification','49 CFR Part 382 / 40','CRITICAL','D&A Manager','24h','Verify program / C-TPA / testing evidence'],
  ['MAJ-014','Driver Qualification','Carlos Ramirez','Annual MVR + review past due','49 CFR 391.25','MAJOR','Safety','1 day','Order/review MVR'],
  ['MAJ-018','Driver Qualification','Juan Lopez','Prior employer investigation incomplete','49 CFR 391.23','MAJOR','DQ Processor','2 days','Continue good-faith attempts'],
  ['MAJ-022','HOS / Duty Status','Driver roster','17 log-days missing from imported period','49 CFR Part 395','MAJOR','Logs','2 days','ELD reconciliation / support evidence'],
  ['MAJ-031','Maintenance','Trailer 514','Repair invoice / RTS evidence missing','49 CFR 396.3','MAJOR','Maintenance','2 days','Request vendor invoice / repair verification'],
  ['MIN-041','Training','4 drivers','Policy acknowledgements pending','Company program','MINOR','Training','7 days','Send Driver App reminders'],
  ['REV-052','Accident Register','ACC-2407','Police report pending / register entry exists','49 CFR 390.15','REVIEW','Safety','3 days','Complete supporting evidence'],
];

const autoFail=[
  ['Driver/CDL Qualification','CLEAR','No known disqualified-driver condition in fixture'],
  ['Drug & Alcohol Program','REVIEW','Implementation evidence requires authorized review'],
  ['HOS Records','CLEAR','Records present; gaps handled as major remediation'],
  ['Financial Responsibility','CLEAR','Evidence current in fixture'],
  ['Annual Inspections','REVIEW','Truck 106 annual inspection evidence missing'],
  ['OOS Repair Controls','CLEAR','No active operation-before-repair condition in fixture'],
  ['D&A Prohibited / RTD','CLEAR','Restricted eligibility state clear in fixture'],
  ['Unsafe Vehicle Operation','CLEAR','Open holds excluded from Ready fleet'],
];

const weekPlan=[
  {week:'WEEK 1',label:'Intake + Baseline',days:'Days 1–7',progress:72,items:['Scan / import everything','OCR + classify','Create/reconcile entities','Run auto-fail screen','Baseline gap matrix']},
  {week:'WEEK 2',label:'Correct + Verify',days:'Days 8–14',progress:42,items:['DQ deficiencies','D&A controls','HOS gaps','Maintenance / annuals','Accident evidence']},
  {week:'WEEK 3',label:'Mock Audit',days:'Days 15–21',progress:18,items:['Select samples','Run mock audit','Correct findings','Verify evidence','Prepare preliminary packet']},
  {week:'WEEK 4',label:'Final Audit Pack',days:'Days 22–28',progress:8,items:['Final QC','Audit snapshot','Generate packet','Prepare representative','Audit-day command']},
];

const trend=[
  {day:'D1',readiness:42,critical:9},{day:'D3',readiness:58,critical:6},{day:'D5',readiness:71,critical:4},
  {day:'D7',readiness:78,critical:2},{day:'D14',readiness:88,critical:1},{day:'D21',readiness:94,critical:0},{day:'D28',readiness:98,critical:0}
];

function statusTone(s:string){
  if(/CLEAR|READY|COMPLETE|VERIFIED|PASS|CURRENT|SATISFIED/.test(s))return 'success';
  if(/CRITICAL|FAILED|BLOCK|OVERDUE|EXPIRED/.test(s))return 'error';
  if(/REVIEW|MAJOR|DUE|PENDING|OPEN|WATCH/.test(s))return 'warning';
  return 'info';
}

function AuditRing({value,label,sub,onClick}:{value:number;label:string;sub:string;onClick?:()=>void}){
  const data=[{value,fill:value>=90?'#0f766e':value>=75?'#d97706':'#dc2626'}];
  return <button className="r3a-ring" onClick={onClick}>
    <div className="r3a-ring-chart"><ResponsiveContainer width="100%" height="100%"><RadialBarChart data={data} cx="50%" cy="76%" innerRadius="70%" outerRadius="100%" barSize={10} startAngle={180} endAngle={0}><RadialBar dataKey="value" cornerRadius={8} background={{fill:'#e5edf3'}}/></RadialBarChart></ResponsiveContainer><b>{value}%</b></div>
    <span>{label}</span><small>{sub}</small>
  </button>
}

type AuditMenuAction={label:string;action:()=>void;danger?:boolean;disabled?:boolean};
function AuditContextMenu({menu,onClose}:{menu:{x:number;y:number;title:string;actions:AuditMenuAction[]}|null;onClose:()=>void}){
  React.useEffect(()=>{if(!menu)return;const close=()=>onClose();const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('click',close);window.addEventListener('scroll',close,true);window.addEventListener('keydown',esc);return()=>{window.removeEventListener('click',close);window.removeEventListener('scroll',close,true);window.removeEventListener('keydown',esc)}},[menu,onClose]);
  if(!menu)return null;
  return <div className="r3-context-menu" style={{left:Math.min(menu.x,window.innerWidth-245),top:Math.min(menu.y,window.innerHeight-330)}} onClick={e=>e.stopPropagation()}><header><ListChecks/><span><b>{menu.title}</b><small>Audit context actions</small></span></header>{menu.actions.map((a,i)=><button key={`${a.label}-${i}`} disabled={a.disabled} className={a.danger?'danger':''} onClick={()=>{a.action();onClose()}}>{a.label}</button>)}</div>
}

function AuditDomainGrid({focus,setFocus}:{focus:string;setFocus:(x:string)=>void}){
  return <div className="r3a-domain-grid">{domains.map((d,i)=><button key={d.key} onClick={()=>setFocus(d.key)} className={focus===d.key?'active':''}>
    <div className="r3a-domain-ring"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={[{v:d.value},{v:100-d.value}]} dataKey="v" innerRadius={25} outerRadius={33} startAngle={90} endAngle={-270} stroke="none"><Cell fill={d.value>=90?'#0f766e':d.value>=75?'#d97706':'#dc2626'}/><Cell fill="#e6edf2"/></Pie></PieChart></ResponsiveContainer><b>{d.value}</b></div>
    <span><b>{d.name}</b><small>{d.reg}</small></span><em>{d.open} open</em>{d.critical>0&&<i>{d.critical} critical</i>}
  </button>)}</div>
}

function ReadinessView({carrier,focus,setFocus,setMode}:{carrier:AuditCarrier;focus:string;setFocus:(x:string)=>void;setMode:(x:AuditMode)=>void}){
  const rows=focus==='ALL'?gapRows:gapRows.filter(r=>r[1].toLowerCase().includes((domains.find(d=>d.key===focus)?.name||focus).split(' ')[0].toLowerCase()));
  return <>
    <section className="r3a-hero-command">
      <div className="r3a-score"><span>AUDIT READINESS</span><b>{carrier.health}%</b><small>{carrier.newEntrant?`New Entrant · Audit in ${carrier.auditIn} days`:'Continuous Full Compliance'}</small><i><em style={{width:`${carrier.health}%`}}/></i></div>
      <div className="r3a-rings">
        <AuditRing value={94} label="Auto-Fail Protection" sub="49 CFR 385.321 screen" onClick={()=>setMode('new-entrant')}/>
        <AuditRing value={76} label="DQ Readiness" sub="driver controls" onClick={()=>setFocus('dq')}/>
        <AuditRing value={82} label="HOS Readiness" sub="ELD / duty status" onClick={()=>setFocus('hos')}/>
        <AuditRing value={63} label="Maintenance" sub="annuals / repairs / DVIR" onClick={()=>setFocus('maint')}/>
        <AuditRing value={79} label="Evidence Confidence" sub="OCR + human review" onClick={()=>setMode('intake')}/>
      </div>
      <div className="r3a-audit-countdown"><Clock3/><span><small>TIME TO AUDIT</small><b>{carrier.newEntrant?`${carrier.auditIn} DAYS`:'CONTINUOUS'}</b><em>{carrier.newEntrant?'Emergency implementation mode':'Daily assurance mode'}</em></span><Button size="sm" onClick={()=>setMode('matrix')}>Open gap matrix</Button></div>
    </section>
    <AuditDomainGrid focus={focus} setFocus={setFocus}/>
    <div className="r3a-grid">
      <section className="r3a-card span-8"><div className="r3a-card-head"><div><Activity/><span><b>Readiness trajectory</b><small>Emergency 4-week correction simulation</small></span></div><Badge variant="warning">TARGET 98%</Badge></div><div className="r3a-chart"><ResponsiveContainer width="100%" height={220}><LineChart data={trend}><CartesianGrid vertical={false}/><XAxis dataKey="day"/><YAxis domain={[0,100]}/><Tooltip/><Line type="monotone" dataKey="readiness" stroke="#0f766e" strokeWidth={3}/><Line type="monotone" dataKey="critical" stroke="#dc2626" strokeWidth={2}/></LineChart></ResponsiveContainer></div></section>
      <section className="r3a-card span-4"><div className="r3a-card-head"><div><Zap/><span><b>Automation pulse</b><small>What should happen without waiting for staff memory</small></span></div></div><div className="r3a-automation-list">{[
        ['New intake','OCR → classify → entity match → review','RUNNING'],['Missing DQ','Create owner + driver request','ACTIVE'],['Expiring credential','Reminder ladder + eligibility recalculation','ACTIVE'],['Repair evidence','Work order → RTS verification','ACTIVE'],['Audit deficiency','Draft CAP + evidence checklist','ACTIVE'],['Verified closure','Recalculate readiness + next due','ACTIVE']
      ].map(r=><button key={r[0]} onClick={()=>setMode('matrix')}><Zap/><span><b>{r[0]}</b><small>{r[1]}</small></span><Badge variant="success">{r[2]}</Badge></button>)}</div></section>
    </div>
    <section className="r3a-card"><div className="r3a-card-head"><div><ShieldAlert/><span><b>{focus==='ALL'?'Priority audit deficiencies':`${domains.find(d=>d.key===focus)?.name||focus} deficiencies`}</b><small>Click a domain above — data filters here, no popup</small></span></div><div className="r3a-head-actions"><Button size="sm" variant="outline" onClick={()=>setFocus('ALL')}>Clear filter</Button><Button size="sm" onClick={()=>setMode('cap')}>Open CAP</Button></div></div><Table><thead><tr><Th>Finding</Th><Th>Domain</Th><Th>Entity</Th><Th>Deficiency</Th><Th>Basis</Th><Th>Severity</Th><Th>Owner</Th><Th>Due</Th><Th>Next Action</Th></tr></thead><tbody>{rows.map(r=><tr key={r[0]}><Td><b>{r[0]}</b></Td><Td>{r[1]}</Td><Td>{r[2]}</Td><Td><b>{r[3]}</b></Td><Td><small>{r[4]}</small></Td><Td><Badge variant={statusTone(r[5]) as any}>{r[5]}</Badge></Td><Td>{r[6]}</Td><Td>{r[7]}</Td><Td>{r[8]}</Td></tr>)}</tbody></Table></section>
  </>
}

function NewEntrantView({carrier,setMode}:{carrier:AuditCarrier;setMode:(x:AuditMode)=>void}){
  return <>
    <section className="r3a-newentrant-banner"><ShieldCheck/><div><span>NEW ENTRANT SAFETY ASSURANCE</span><h2>{carrier.name}</h2><p>Program day {carrier.programDay} · 18-month monitoring period · Safety Audit readiness and automatic-failure exposure tracked separately.</p></div><div><small>SAFETY AUDIT</small><b>{carrier.auditIn>0?`${carrier.auditIn} days`:'Not scheduled'}</b><Badge variant="warning">EMERGENCY PREP</Badge></div></section>
    <div className="r3a-grid">
      <section className="r3a-card span-7"><div className="r3a-card-head"><div><ShieldAlert/><span><b>Auto-Fail Protection</b><small>Dedicated screen for 49 CFR 385.321 critical controls</small></span></div><Badge variant="warning">2 REVIEW · 0 FAILED</Badge></div><div className="r3a-autofail">{autoFail.map(r=><button key={r[0]} className={r[1]==='REVIEW'?'review':''} onClick={()=>setMode('matrix')}><span><b>{r[0]}</b><small>{r[2]}</small></span><Badge variant={statusTone(r[1]) as any}>{r[1]}</Badge><ChevronRight/></button>)}</div></section>
      <section className="r3a-card span-5"><div className="r3a-card-head"><div><CalendarClock/><span><b>18-month lifecycle</b><small>Audit is one control point — monitoring continues after pass</small></span></div></div><div className="r3a-program-timeline">{[
        ['REGISTERED','Day 0','COMPLETE'],['OPERATING','Day 1','COMPLETE'],['MONITORING',`Day ${carrier.programDay}`,'ACTIVE'],['AUDIT PREP',`T-${carrier.auditIn}`,'ACTIVE'],['SAFETY AUDIT','Scheduled','PENDING'],['PASS / CAP','Post-audit','FUTURE'],['GRADUATED','Month 18','FUTURE']
      ].map((r,i)=><div key={r[0]} className={/ACTIVE/.test(r[2])?'active':''}><i>{/COMPLETE/.test(r[2])?<Check/>:i+1}</i><span><b>{r[0]}</b><small>{r[1]}</small></span><em>{r[2]}</em></div>)}</div></section>
    </div>
    <section className="r3a-card"><div className="r3a-card-head"><div><CalendarClock/><span><b>Four-week emergency implementation plan</b><small>The system turns boxes of paper + email + spreadsheets into an auditable compliance baseline</small></span></div><Button size="sm" onClick={()=>setMode('intake')}>Start Intake Room</Button></div><div className="r3a-week-grid">{weekPlan.map(w=><article key={w.week}><span>{w.week}</span><h3>{w.label}</h3><small>{w.days}</small><i><em style={{width:`${w.progress}%`}}/></i><b>{w.progress}% planned/complete</b>{w.items.map(x=><p key={x}><CheckCircle2/>{x}</p>)}</article>)}</div></section>
    <section className="r3a-reg-note"><FileText/><span><b>Audit model</b><p>Safety Audit readiness is organized around Driver Qualifications/Fitness, Driver Duty Status, Vehicle Maintenance, Accident Register, Controlled Substances/Alcohol, and Hazardous Materials where applicable. The workflow also keeps the 16 §385.321 automatic-failure controls distinct from ordinary gaps.</p></span></section>
  </>
}

function IntakeView({carrier,setMode}:{carrier:AuditCarrier;setMode:(x:AuditMode)=>void}){
  const [files,setFiles]=React.useState<{name:string;type:string;status:string;match:string}[]>([]);
  const input=React.useRef<HTMLInputElement|null>(null);
  const addFiles=(list:FileList|null)=>{if(!list)return;const add=[...Array.from(list)].map((f,i)=>({name:f.name,type:/xlsx|csv/i.test(f.name)?'Spreadsheet':/pdf/i.test(f.name)?'PDF / Scan':/jpg|png|jpeg/i.test(f.name)?'Image / Scan':'Document',status:'OCR / CLASSIFICATION',match:i%3===0?'Driver / DQ':i%3===1?'Maintenance / Unit':'Carrier / Program'}));setFiles(x=>[...add,...x]);};
  const batches=[
    ['INT-000184','Paper Box #1','347 pages','Driver / DQ / policies','31 review'],['INT-000185','Email Forward Batch','68 messages / 112 attachments','Mixed evidence','14 review'],['INT-000186','Driver Roster.xlsx','12 drivers','Driver Masters','2 conflicts'],['INT-000187','Equipment.xlsx','10 tractors / 14 trailers','Asset Masters','1 duplicate'],['INT-000188','Maintenance Folder','129 files','Maintenance / DVIR / annuals','19 review']
  ];
  return <>
    <section className="r3a-intake-hero"><div><Inbox/><span><b>Emergency Audit Intake Room</b><p>Do not organize the carrier before upload. Bring paper scans, PDFs, email attachments, spreadsheets and folders into one evidence pipeline.</p></span></div><div><Button variant="outline" onClick={()=>input.current?.click()}><UploadCloud/> Upload files</Button><Button onClick={()=>setMode('matrix')}><Sparkles/> Run baseline classification</Button><input ref={input} type="file" multiple hidden onChange={e=>addFiles(e.target.files)}/></div></section>
    <div className="r3a-intake-channels">{[
      ['Paper / Scanner','Scan 200–500 pages per batch','Box / folder provenance retained',FileArchive],['Email / Attachments','Forward historical carrier email','Sender, timestamp, subject + attachment preserved',Mail],['PDF / Image / Folder','Drag mixed historical files','OCR/classify from content, not folder name',FolderArchive],['Excel / CSV','Drivers, equipment, accidents, maintenance','Roster becomes proposal, not automatic truth',BarChart3],['APIs / Sources','FMCSA + ELD mapping points','External evidence reconciles carrier-provided records',RefreshCw]
    ].map(([t,s,d,Icon]:any)=><button key={t} onClick={()=>input.current?.click()}><Icon/><span><b>{t}</b><small>{s}</small><em>{d}</em></span><ChevronRight/></button>)}</div>
    <div className="r3a-grid">
      <section className="r3a-card span-8"><div className="r3a-card-head"><div><Layers3/><span><b>Intake batches</b><small>Every source remains traceable to original provenance</small></span></div><Badge variant="info">{5+files.length} ACTIVE / IMPORTED</Badge></div><Table><thead><tr><Th>Batch / File</Th><Th>Source</Th><Th>Volume / Type</Th><Th>Proposed Classification</Th><Th>Status / Exceptions</Th></tr></thead><tbody>{files.map((f,i)=><tr key={i+f.name}><Td><b>{f.name}</b></Td><Td>Current upload</Td><Td>{f.type}</Td><Td>{f.match}</Td><Td><Badge variant="warning">{f.status}</Badge></Td></tr>)}{batches.map(r=><tr key={r[0]}><Td><b>{r[0]}</b></Td><Td>{r[1]}</Td><Td>{r[2]}</Td><Td>{r[3]}</Td><Td><Badge variant="warning">{r[4]}</Badge></Td></tr>)}</tbody></Table></section>
      <section className="r3a-card span-4"><div className="r3a-card-head"><div><Sparkles/><span><b>OCR / Reconciliation Pipeline</b><small>Proposed classification — human review on conflict</small></span></div></div><div className="r3a-pipeline">{['Original evidence preserved','OCR / text extraction','Document classification','Carrier / Driver / Unit match','Dates / expirations / identifiers','Duplicate / version detection','Conflict detection','Human confirmation','Requirement / evidence link','Audit event + next action'].map((x,i)=><div key={x}><i>{i+1}</i><span>{x}</span>{i<9&&<ChevronRight/>}</div>)}</div></section>
    </div>
    <section className="r3a-card"><div className="r3a-card-head"><div><FileSearch/><span><b>Human review queue</b><small>AI proposes; authorized user confirms consequential master-record changes</small></span></div><Badge variant="warning">8 EXAMPLES</Badge></div><Table><thead><tr><Th>Evidence</Th><Th>Proposed Entity</Th><Th>Type</Th><Th>Detected Change / Conflict</Th><Th>Confidence</Th><Th>Required Action</Th></tr></thead><tbody>{[
      ['Medical_Card_Carlos.pdf','Carlos Ramirez','Medical','Expiration differs from prior version','98%','Verify authoritative qualification status'],['annual_Truck106.pdf','Truck 106','Annual Inspection','Unit matched / date extracted','97%','Confirm annual inspection validity'],['VOE_Werner.pdf','Carlos Ramirez','VOE','Dates differ from signed application','94%','Human discrepancy review'],['invoice_88912.jpg','Trailer 514','Repair Invoice','Potential match to unresolved defect','91%','Link invoice → work order → RTS'],['ELD_Roster.xlsx','2 unmatched drivers','HOS / ELD','ELD roster exceeds DQ roster','99%','Identity / qualification review']
    ].map(r=><tr key={r[0]}>{r.map((x,i)=><Td key={i} className={i===0?'font-semibold':''}>{x}</Td>)}</tr>)}</tbody></Table></section>
  </>
}

function MatrixView({setMode}:{setMode:(x:AuditMode)=>void}){
  const [severity,setSeverity]=React.useState('ALL'); const rows=severity==='ALL'?gapRows:gapRows.filter(r=>r[5]===severity); const [selected,setSelected]=React.useState<string|null>(null); const [notice,setNotice]=React.useState(''); const [menu,setMenu]=React.useState<{x:number;y:number;title:string;actions:AuditMenuAction[]}|null>(null);
  const openMenu=(e:React.MouseEvent,r:string[])=>{e.preventDefault();setMenu({x:e.clientX,y:e.clientY,title:`${r[0]} · ${r[2]}`,actions:[{label:'Focus finding here',action:()=>setSelected(r[0])},{label:'Take ownership',action:()=>{setSelected(r[0]);setNotice(`${r[0]} assigned to current reviewer (prototype)`) }},{label:'Request / upload evidence',action:()=>setMode('intake')},{label:'Create / open CAP',action:()=>setMode('cap')},{label:'Add to audit packet review',action:()=>setNotice(`${r[0]} flagged for packet exception review`)},{label:'Print finding',action:()=>{setSelected(r[0]);setTimeout(()=>window.print(),40)}}]})};
  return <>
    <section className="r3a-matrix-head"><div><ListChecks/><span><h2>New Entrant / Full Compliance Gap Matrix</h2><p>Requirement-driven control ledger. Missing, invalid, conflicting and past-due evidence is separated by severity and owner.</p></span></div><div className="r3a-severity-tabs">{['ALL','CRITICAL','MAJOR','MINOR','REVIEW'].map(x=><button className={severity===x?'active':''} onClick={()=>setSeverity(x)} key={x}>{x}</button>)}</div></section>
    {notice&&<section className="r3a-snapshot"><CheckCircle2/><span><b>FINDING WORKFLOW UPDATED</b><small>{notice}</small></span><button onClick={()=>setNotice('')}>×</button></section>}
    <div className="r3a-matrix-kpis">{[['Critical','2','Immediate'],['Major','4','≤ 2 days'],['Minor','1','≤ 7 days'],['Review','1','Human decision'],['Missing documents','34','Across intake'],['Conflicts','8','Source reconciliation'],['Past due','11','Recurring controls'],['Human review','19','OCR / policy']].map(x=><button onClick={()=>setSeverity(x[0].toUpperCase()==='CRITICAL'||x[0].toUpperCase()==='MAJOR'||x[0].toUpperCase()==='MINOR'||x[0].toUpperCase()==='REVIEW'?x[0].toUpperCase():'ALL')} key={x[0]}><span>{x[0]}</span><b>{x[1]}</b><small>{x[2]}</small></button>)}</div>
    <section className="r3a-card"><div className="r3a-card-head"><div><ShieldAlert/><span><b>{severity} deficiencies</b><small>Click selects here · right-click: Take · Evidence · CAP · Packet · Print</small></span></div><div className="r3a-head-actions"><Button size="sm" variant="outline" onClick={()=>setMode('intake')}>Request / Upload Evidence</Button><Button size="sm" onClick={()=>setMode('cap')}>Create CAP</Button></div></div><Table><thead><tr><Th>Finding</Th><Th>Domain</Th><Th>Entity</Th><Th>Condition</Th><Th>Basis</Th><Th>Severity</Th><Th>Owner</Th><Th>Due</Th><Th>Next Action</Th></tr></thead><tbody>{rows.map(r=><tr key={r[0]} className={cn('r3-row-link',selected===r[0]&&'selected-row')} onClick={()=>setSelected(r[0])} onContextMenu={e=>openMenu(e,r)}><Td><b>{r[0]}</b></Td><Td>{r[1]}</Td><Td>{r[2]}</Td><Td><b>{r[3]}</b></Td><Td><small>{r[4]}</small></Td><Td><Badge variant={statusTone(r[5]) as any}>{r[5]}</Badge></Td><Td>{r[6]}</Td><Td>{r[7]}</Td><Td>{r[8]}</Td></tr>)}</tbody></Table></section>
    {selected&&<section className="r3a-inline-section"><FileSearch/><span><b>{selected}</b><small>{gapRows.find(r=>r[0]===selected)?.[3]} · owner {gapRows.find(r=>r[0]===selected)?.[6]} · due {gapRows.find(r=>r[0]===selected)?.[7]}</small></span><div className="r3a-head-actions"><Button size="sm" variant="outline" onClick={()=>setMode('intake')}>Evidence</Button><Button size="sm" onClick={()=>setMode('cap')}>CAP</Button><Button size="sm" variant="outline" onClick={()=>window.print()}>Print</Button><Button size="sm" variant="outline" onClick={()=>setSelected(null)}>Close</Button></div></section>}
    <AuditContextMenu menu={menu} onClose={()=>setMenu(null)}/>
  </>
}

function MockAuditView({carrier,setMode}:{carrier:AuditCarrier;setMode:(x:AuditMode)=>void}){
  const [run,setRun]=React.useState(false);const [scope,setScope]=React.useState('New Entrant Complete');
  return <>
    <section className="r3a-mock-hero"><div><ClipboardCheck/><span><h2>Mock FMCSA Audit</h2><p>Select a defensible sample, test the actual evidence, and find deficiencies before the investigator does.</p></span></div><div><select value={scope} onChange={e=>setScope(e.target.value)}><option>New Entrant Complete</option><option>DQ Only</option><option>HOS Only</option><option>Maintenance Only</option><option>D&A Program</option><option>Accident Records</option></select><Button onClick={()=>setRun(true)}><PlayIcon/> Run Mock Audit</Button></div></section>
    <div className="r3a-sample-grid">{[['Drivers','5 of 12','Risk + random'],['Tractors','5 of 10','PM / annual / defect mix'],['Trailers','5 of 14','Annual / defect history'],['HOS','6 months','Selected drivers / support docs'],['Accidents','ALL','Register + evidence'],['D&A','PROGRAM','Restricted control review']].map(x=><div key={x[0]}><span>{x[0]}</span><b>{x[1]}</b><small>{x[2]}</small></div>)}</div>
    {run?<><section className="r3a-mock-result"><div><span>MOCK AUDIT RESULT</span><b>PASS LIKELIHOOD <strong>89%</strong></b><small>{scope}</small></div>{[['Critical failures','0'],['Major findings','3'],['Minor findings','8'],['Evidence conflicts','2'],['Unsupported evidence','4']].map(x=><button key={x[0]} onClick={()=>setMode('matrix')}><span>{x[0]}</span><b>{x[1]}</b><ChevronRight/></button>)}</section><section className="r3a-card"><div className="r3a-card-head"><div><FileCheck2/><span><b>Mock auditor sample findings</b><small>Evidence-level test results</small></span></div><Button size="sm" onClick={()=>setMode('cap')}>Remediate findings</Button></div><Table><thead><tr><Th>Sample</Th><Th>Control</Th><Th>Evidence</Th><Th>Result</Th><Th>Finding</Th></tr></thead><tbody>{[['DRV-1001','DQ annual review','MVR + certificate','MAJOR','Review outside target window'],['Truck 106','Annual inspection','No accepted evidence','CRITICAL','Annual inspection evidence missing'],['DRV-1003','HOS sample','ELD + supporting docs','PASS','Complete'],['D&A Program','Random / pre-employment controls','Program records','REVIEW','Implementation evidence review'],['ACC-2407','Accident register','Register + photos','PASS','Police report pending but register complete']].map(r=><tr key={r[0]+r[1]}><Td><b>{r[0]}</b></Td><Td>{r[1]}</Td><Td>{r[2]}</Td><Td><Badge variant={statusTone(r[3]) as any}>{r[3]}</Badge></Td><Td>{r[4]}</Td></tr>)}</tbody></Table></section></>:<section className="r3a-empty-run"><ClipboardCheck/><h3>Ready to simulate the auditor</h3><p>The mock audit does not change production compliance state. It creates a sampled evidence review and remediation plan.</p></section>}
  </>
}
function PlayIcon(){return <Activity/>}

function ActiveAuditView({carrier,setMode}:{carrier:AuditCarrier;setMode:(x:AuditMode)=>void}){
  const rows=[['Driver roster','All current drivers','Generated from Driver Masters','Safety','READY'],['DQ sample','5 drivers','4 complete / 1 major gap','DQ','REVIEW'],['HOS records','6 months / selected drivers','ELD export + support evidence','Logs','READY'],['Vehicle list','All equipment','Asset Masters','Fleet','READY'],['Annual inspections','Selected units','Truck 106 missing accepted evidence','Maintenance','CRITICAL'],['D&A program','Program + selected controls','Restricted packet','D&A Manager','REVIEW'],['Accident register','All recordable accidents','Register + evidence index','Safety','READY']];
  const [selected,setSelected]=React.useState<string|null>(null);const [notice,setNotice]=React.useState('');const [menu,setMenu]=React.useState<{x:number;y:number;title:string;actions:AuditMenuAction[]}|null>(null);
  const openMenu=(e:React.MouseEvent,r:string[])=>{e.preventDefault();setMenu({x:e.clientX,y:e.clientY,title:r[0],actions:[{label:'Focus request here',action:()=>setSelected(r[0])},{label:'Take ownership',action:()=>{setSelected(r[0]);setNotice(`${r[0]} assigned to current audit lead (prototype)`) }},{label:'Open evidence intake',action:()=>setMode('intake')},{label:'Open related gap matrix',action:()=>setMode('matrix')},{label:'Add / review in packet',action:()=>setMode('packets')},{label:'Print request',action:()=>{setSelected(r[0]);setTimeout(()=>window.print(),40)}}]})};
  return <>
    <section className="r3a-active-hero"><div><FileSearch/><span><span>ACTIVE AUDIT CASE</span><h2>NE-2026-0041 · {carrier.name}</h2><p>Audit scheduled Sep 28, 2026 · Investigator / submission method pending fixture confirmation</p></span></div><div><Badge variant="warning">T-{carrier.auditIn} DAYS</Badge><Button variant="outline" onClick={()=>setMode('packets')}>Open submission packet</Button></div></section>
    {notice&&<section className="r3a-snapshot"><CheckCircle2/><span><b>AUDIT REQUEST UPDATED</b><small>{notice}</small></span><button onClick={()=>setNotice('')}>×</button></section>}
    <div className="r3a-grid"><section className="r3a-card span-7"><div className="r3a-card-head"><div><ListChecks/><span><b>Request matrix</b><small>Click selects · right-click: Take · Evidence · Gap · Packet · Print</small></span></div></div><Table><thead><tr><Th>Request</Th><Th>Scope</Th><Th>Evidence</Th><Th>Owner</Th><Th>Status</Th></tr></thead><tbody>{rows.map(r=><tr key={r[0]} className={cn('r3-row-link',selected===r[0]&&'selected-row')} onClick={()=>setSelected(r[0])} onContextMenu={e=>openMenu(e,r)}><Td><b>{r[0]}</b></Td><Td>{r[1]}</Td><Td>{r[2]}</Td><Td>{r[3]}</Td><Td><Badge variant={statusTone(r[4]) as any}>{r[4]}</Badge></Td></tr>)}</tbody></Table></section><section className="r3a-card span-5"><div className="r3a-card-head"><div><UserCheck/><span><b>Audit-day command</b><small>Ownership + communication discipline</small></span></div></div><div className="r3a-auditday">{[['Carrier representative','Owner / President','READY'],['Safety lead','Managed Safety','READY'],['DQ lead','DQ Processor','READY'],['Maintenance lead','Shop Manager','READY'],['D&A lead','Restricted role','READY'],['Open questions','3','REVIEW']].map(r=><div key={r[0]}><span>{r[0]}</span><b>{r[1]}</b><Badge variant={statusTone(r[2]) as any}>{r[2]}</Badge></div>)}</div><Button onClick={()=>setMode('packets')}>Generate investigator index</Button></section></div>
    {selected&&<section className="r3a-inline-section"><FileSearch/><span><b>{selected}</b><small>{rows.find(r=>r[0]===selected)?.[2]}</small></span><div className="r3a-head-actions"><Button size="sm" variant="outline" onClick={()=>setMode('intake')}>Evidence</Button><Button size="sm" variant="outline" onClick={()=>setMode('packets')}>Packet</Button><Button size="sm" variant="outline" onClick={()=>window.print()}>Print</Button><Button size="sm" variant="outline" onClick={()=>setSelected(null)}>Close</Button></div></section>}
    <AuditContextMenu menu={menu} onClose={()=>setMenu(null)}/>
  </>
}

function CapView({setMode}:{setMode:(x:AuditMode)=>void}){
  const input=React.useRef<HTMLInputElement|null>(null);const [selected,setSelected]=React.useState('CAP-AUD-001');const [notice,setNotice]=React.useState('');
  const caps=[
    ['CAP-AUD-001','Annual inspection control','Truck 106 evidence missing','Record intake / annual control ownership','Locate/perform valid inspection; verify operating status','Maintenance','24h','EVIDENCE PENDING','30d'],
    ['CAP-AUD-002','Annual MVR review','Carlos Ramirez overdue','Recurring ownership / escalation','Order current MVR; complete review; reset annual cycle','Safety','1 day','IN PROGRESS','30d'],
    ['CAP-AUD-003','D&A program evidence','Implementation verification open','Program onboarding documentation','Verify C/TPA/pool/testing controls; restrict evidence access','D&A Manager','24h','REVIEW','60d']
  ];
  return <>
    <section className="r3a-cap-hero"><div><Wrench/><span><h2>Audit Findings / Corrective Action</h2><p>Finding → root cause → correction → owner → evidence → effectiveness. Audit CAP and everyday CAP use the same evidence engine.</p></span></div><Button onClick={()=>setMode('packets')}>Generate CAP submission package</Button></section>
    {notice&&<section className="r3a-snapshot"><CheckCircle2/><span><b>CAP EVIDENCE UPDATED</b><small>{notice}</small></span><button onClick={()=>setNotice('')}>×</button></section>}
    <input ref={input} hidden type="file" multiple onChange={e=>{const names=[...Array.from(e.target.files||[])].map(f=>f.name).join(', ');if(names)setNotice(`${names} attached to ${selected} for review`);}}/>
    <div className="r3a-cap-grid">{caps.map(r=><article key={r[0]} className={selected===r[0]?'active':''}><header><span>{r[0]}</span><Badge variant={statusTone(r[7]) as any}>{r[7]}</Badge></header><h3>{r[1]}</h3><p>{r[2]}</p><dl><dt>Root cause</dt><dd>{r[3]}</dd><dt>Correction</dt><dd>{r[4]}</dd><dt>Owner / due</dt><dd>{r[5]} · {r[6]}</dd><dt>Effectiveness</dt><dd>{r[8]} follow-up</dd></dl><div><Button size="sm" variant="outline" onClick={()=>{setSelected(r[0]);input.current?.click()}}>Attach evidence</Button><Button size="sm" onClick={()=>setSelected(r[0])}>{selected===r[0]?'CAP Selected':'Open CAP'}</Button></div></article>)}</div>
  </>
}

function PacketsView({carrier}:{carrier:AuditCarrier}){
  const [snapshot,setSnapshot]=React.useState(false);const [generated,setGenerated]=React.useState(false);const [selected,setSelected]=React.useState<string|null>(null);const [notice,setNotice]=React.useState('');const [menu,setMenu]=React.useState<{x:number;y:number;title:string;actions:AuditMenuAction[]}|null>(null);
  const sections=[['01','Cover / Audit Index','READY','12 pp'],['02','Carrier Identity / Insurance','READY','18 pp'],['03','Driver Roster','READY','5 pp'],['04','Driver Qualification Files','REVIEW','286 pp'],['05','HOS / ELD','READY','214 pp'],['06','Drug & Alcohol','RESTRICTED','42 pp'],['07','Vehicle List','READY','9 pp'],['08','Annual Inspections','REVIEW','38 pp'],['09','Maintenance / DVIR','READY','117 pp'],['10','Accident Register','READY','22 pp'],['11','Roadside Inspections','READY','48 pp'],['12','Training / Policies','READY','31 pp'],['13','Exceptions / CAP','REVIEW','14 pp'],['14','Supporting Evidence','READY','76 pp']];
  const exportSection=(r:string[])=>{const csv=`Section,Name,Status,Pages\n${r.join(',')}`;const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download=`${carrier.id}-audit-section-${r[0]}.csv`;a.click();URL.revokeObjectURL(url)};
  const openMenu=(e:React.MouseEvent,r:string[])=>{e.preventDefault();setMenu({x:e.clientX,y:e.clientY,title:`${r[0]} · ${r[1]}`,actions:[{label:'Open evidence here',action:()=>setSelected(r[1])},{label:'Flag for review',action:()=>{setSelected(r[1]);setNotice(`${r[1]} flagged for packet QC`) }},{label:'Export section index',action:()=>exportSection(r)},{label:'Print section / current packet',action:()=>{setSelected(r[1]);setTimeout(()=>window.print(),40)}}]})};
  return <>
    <section className="r3a-packet-hero"><div><PackageCheck/><span><h2>Audit Packet Builder</h2><p>Generate one indexed, defensible evidence package from the same records used in daily compliance.</p></span></div><div><Button variant="outline" onClick={()=>setSnapshot(true)}>{snapshot?<CheckCircle2/>:<Archive/>}{snapshot?'Snapshot locked':'Create audit snapshot'}</Button><Button onClick={()=>setGenerated(true)}><PackageCheck/> Generate package</Button></div></section>
    {notice&&<section className="r3a-snapshot"><CheckCircle2/><span><b>PACKET QC UPDATED</b><small>{notice}</small></span><button onClick={()=>setNotice('')}>×</button></section>}
    {snapshot&&<section className="r3a-snapshot"><Archive/><span><b>AUDIT SNAPSHOT LOCKED</b><small>Sep 22, 2026 · 10:42 PM · New evidence after this point is versioned as post-snapshot evidence</small></span><Badge variant="success">IMMUTABLE INDEX</Badge></section>}
    {generated&&<section className="r3a-generated"><PackageCheck/><div><span>AUDIT PACKAGE GENERATED</span><b>842 pages · 12 drivers · 10 tractors · 14 trailers</b><small>2 evidence exceptions remain explicitly disclosed</small></div><Button variant="outline" onClick={()=>window.print()}><Printer/> Print / Save PDF</Button><Button disabled title="Production server-side packager required"><FileArchive/> ZIP after backend packager</Button></section>}
    {selected&&<section className="r3a-inline-section"><FileSearch/><span><b>{selected}</b><small>Packet section selected. Evidence index remains inside Audit Command.</small></span><div className="r3a-head-actions"><Button size="sm" variant="outline" onClick={()=>window.print()}>Print</Button><Button size="sm" variant="outline" onClick={()=>setSelected(null)}>Close</Button></div></section>}
    <div className="r3a-grid"><section className="r3a-card span-8"><div className="r3a-card-head"><div><FolderArchive/><span><b>Package index</b><small>Click selects · right-click: Open · Review · Export · Print</small></span></div><Badge variant="info">14 SECTIONS</Badge></div><Table><thead><tr><Th>#</Th><Th>Packet Section</Th><Th>Status</Th><Th>Estimated Pages</Th><Th>Action</Th></tr></thead><tbody>{sections.map(r=><tr key={r[0]} className={cn('r3-row-link',selected===r[1]&&'selected-row')} onClick={()=>setSelected(r[1])} onContextMenu={e=>openMenu(e,r)}><Td>{r[0]}</Td><Td><b>{r[1]}</b></Td><Td><Badge variant={statusTone(r[2]) as any}>{r[2]}</Badge></Td><Td>{r[3]}</Td><Td><Button size="sm" variant="outline" onClick={e=>{e.stopPropagation();setSelected(r[1])}}>Open evidence</Button></Td></tr>)}</tbody></Table></section><section className="r3a-card span-4"><div className="r3a-card-head"><div><FileCheck2/><span><b>Packet integrity</b><small>Exceptions are disclosed, not hidden</small></span></div></div><div className="r3a-integrity">{[['Evidence files','487','INDEXED'],['Drivers','12','MATCHED'],['Vehicles','24','MATCHED'],['Open exceptions','2','REVIEW'],['Duplicate files','47','SUPERSEDED'],['Source lineage','99.1%','VERIFIED']].map(r=><div key={r[0]}><span>{r[0]}</span><b>{r[1]}</b><Badge variant={statusTone(r[2]) as any}>{r[2]}</Badge></div>)}</div><div className="r3a-exception"><AlertTriangle/><span><b>Exception disclosure</b><p>Truck 106 annual inspection evidence and one D&A program verification remain open. Generated package must show these as exceptions until resolved.</p></span></div></section></div>
    <AuditContextMenu menu={menu} onClose={()=>setMenu(null)}/>
  </>
}

function AutomationLabView({carrier,setMode}:{carrier:AuditCarrier;setMode:(x:AuditMode)=>void}){
  type Recipe={id:string;name:string;domain:string;trigger:string;conditions:string;actions:string;outcome:string;state:'ACTIVE'|'DRAFT'|'WATCH';source:string};
  const recipes:Recipe[]=[
    {id:'AUTO-NE-01',name:'28-Day Audit Autopilot',domain:'New Entrant',trigger:'Audit date created / changed',conditions:'New Entrant + audit within 45 days',actions:'Reverse-plan milestones → assign owners → daily readiness recalculation → escalate overdue controls',outcome:'No unowned audit deadline',state:'ACTIVE',source:'SafetyCoreV audit engine'},
    {id:'AUTO-EV-02',name:'Evidence Intake AI',domain:'Documents',trigger:'Paper scan / email / PDF / spreadsheet received',conditions:'Carrier matched + confidence threshold',actions:'OCR → classify → entity match → requirement match → duplicate/conflict check → human review only when needed',outcome:'Unsorted evidence becomes auditable records',state:'ACTIVE',source:'OCR / document pipeline'},
    {id:'AUTO-385-03',name:'§385.321 Auto-Fail Sentinel',domain:'Audit',trigger:'Critical New Entrant control changes state',conditions:'Potential automatic-fail condition',actions:'Critical alert → owner → operating hold when applicable → evidence request → CAP → executive escalation',outcome:'Critical exposure is visible before audit day',state:'ACTIVE',source:'Compliance rule engine'},
    {id:'AUTO-HOS-04',name:'HOS Prevention Ladder',domain:'HOS',trigger:'Driver approaches a rule limit',conditions:'On-duty/driving + remaining-time threshold',actions:'Driver alert → dispatcher alert → route/parking task → violation review if event occurs → repeated pattern to CAP/training',outcome:'Prevent violations instead of reporting them later',state:'WATCH',source:'ELD / HOS feed'},
    {id:'AUTO-VOE-05',name:'VOE Good-Faith Autopilot',domain:'VOE',trigger:'Signed release + prior employer created',conditions:'Employment verification required',actions:'Send → resend ladder → take/reassign → discrepancy check → preserve attempts → route response for review → driver correction/rebuttal if needed',outcome:'Every attempt and response stays audit-ready',state:'ACTIVE',source:'VOE workflow'},
    {id:'AUTO-DQ-06',name:'DQ Expiration + Mismatch Guard',domain:'DQ',trigger:'Credential date / authoritative source changes',conditions:'Within warning window OR source mismatch',actions:'Notify owner/driver → request evidence → recalc dispatch eligibility → escalate unresolved item',outcome:'No silent expiration or conflicting credential',state:'ACTIVE',source:'DQ + authoritative sources'},
    {id:'AUTO-DVIR-07',name:'Unsafe DVIR to Return-to-Service',domain:'Maintenance',trigger:'Driver marks equipment unsafe / safety defect',conditions:'Defect severity requires repair',actions:'Safety hold → work order → shop/road repair → invoice/evidence → mechanic completion → Safety RTS → next PM',outcome:'One defensible repair chain',state:'ACTIVE',source:'DVIR / shop'},
    {id:'AUTO-TRN-08',name:'Event-to-Training Effectiveness',domain:'Training',trigger:'Repeated safety/HOS/roadside behavior',conditions:'Rule threshold or CAP requires remedial action',actions:'Assign course → Driver App task → reminders → certificate/evidence → 30/60/90 effectiveness review → reopen CAP if recurrence',outcome:'Training proves corrective effectiveness',state:'ACTIVE',source:'Safety + Training'},
    {id:'AUTO-PACK-09',name:'Audit Packet Exception Gate',domain:'Audit Packets',trigger:'Packet generation requested',conditions:'Open critical/review evidence exists',actions:'Generate indexed packet + disclose exceptions → block “complete” certification until reviewed → timestamp snapshot',outcome:'No hidden gaps in investigator package',state:'ACTIVE',source:'Packet builder'},
    {id:'AUTO-PORT-10',name:'Portfolio Domain Deterioration Watch',domain:'Portfolio',trigger:'Carrier domain score materially deteriorates',conditions:'Threshold / trend / repeat-event logic',actions:'Surface carrier in portfolio lane → highlight causal events → assign owner → optionally open carrier focus stage',outcome:'Management sees deterioration before monthly reports',state:'WATCH',source:'Portfolio intelligence'},
  ];
  const [selected,setSelected]=React.useState(recipes[0].id); const [state,setState]=React.useState<Record<string,Recipe['state']>>(()=>Object.fromEntries(recipes.map(r=>[r.id,r.state]))); const [notice,setNotice]=React.useState('');
  const current=recipes.find(r=>r.id===selected)||recipes[0];
  const toggle=(id:string)=>setState(v=>({...v,[id]:v[id]==='ACTIVE'?'DRAFT':'ACTIVE'}));
  return <>
    <section className="r3a-automation-hero"><div><Zap/><span><span>PROACTIVE COMPLIANCE AUTOMATION</span><h2>Automation Lab</h2><p>Turn audit, DQ, HOS, VOE, DVIR, training and evidence signals into owned work before a deficiency becomes an audit finding.</p></span></div><div><Badge variant="success">{Object.values(state).filter(x=>x==='ACTIVE').length} ACTIVE</Badge><Button onClick={()=>setMode('matrix')}>Open exception queue</Button></div></section>
    {notice&&<section className="r3a-snapshot"><CheckCircle2/><span><b>AUTOMATION TEST COMPLETE</b><small>{notice}</small></span><button onClick={()=>setNotice('')}>×</button></section>}
    <div className="r3a-automation-layout">
      <section className="r3a-card"><div className="r3a-card-head"><div><Zap/><span><b>Recipe library</b><small>Trigger → conditions → actions → measurable outcome</small></span></div><Badge variant="info">{recipes.length} RECIPES</Badge></div><div className="r3a-recipe-list">{recipes.map(r=><button key={r.id} className={selected===r.id?'active':''} onClick={()=>setSelected(r.id)}><i className={state[r.id].toLowerCase()}/><span><small>{r.domain} · {r.id}</small><b>{r.name}</b><em>{r.trigger}</em></span><Badge variant={state[r.id]==='ACTIVE'?'success':state[r.id]==='WATCH'?'warning':'neutral'}>{state[r.id]}</Badge><ChevronRight/></button>)}</div></section>
      <section className="r3a-card r3a-recipe-detail"><div className="r3a-card-head"><div><Layers3/><span><b>{current.name}</b><small>{current.id} · {carrier.name}</small></span></div><Badge variant={state[current.id]==='ACTIVE'?'success':state[current.id]==='WATCH'?'warning':'neutral'}>{state[current.id]}</Badge></div><div className="r3a-recipe-flow"><div><span>WHEN</span><b>{current.trigger}</b><small>{current.source}</small></div><ChevronRight/><div><span>IF</span><b>{current.conditions}</b><small>carrier-scoped rule</small></div><ChevronRight/><div><span>THEN</span><b>{current.actions}</b><small>owned, timestamped work</small></div></div><div className="r3a-recipe-outcome"><CheckCircle2/><span><small>DESIGNED OUTCOME</small><b>{current.outcome}</b></span></div><div className="r3a-head-actions"><Button variant="outline" onClick={()=>setNotice(`${current.name}: simulated trigger generated a carrier-scoped task, notification and audit-history event.`)}>Test recipe</Button><Button variant="outline" onClick={()=>setMode(current.domain==='VOE'?'readiness':current.domain==='Audit Packets'?'packets':'matrix')}>Open linked queue</Button><Button onClick={()=>toggle(current.id)}>{state[current.id]==='ACTIVE'?'Deactivate prototype':'Activate prototype'}</Button></div><p className="r3a-boundary-note">Prototype state only. Production automation execution must use server-side rules, role permissions, immutable audit logging and authenticated connectors for email/SMS/ELD/document delivery.</p></section>
    </div>
  </>
}

function HistoryView(){
  const rows=[
    ['2026-08-31 14:42','Intake batch classified','INT-000184','OCR + Safety reviewer','COMPLETE','AUD-NE-1041'],['2026-08-31 13:18','Auto-fail screen rerun','Carrier','Compliance Engine','REVIEW','AUD-NE-1038'],['2026-08-31 12:14','Annual inspection exception created','Truck 106','Maintenance Rule','OPEN','AUD-NE-1031'],['2026-08-31 11:50','MVR deficiency assigned','Carlos Ramirez','Safety','OPEN','AUD-NE-1028'],['2026-08-31 10:20','Audit case created','NE-2026-0041','Platform Admin','COMPLETE','AUD-NE-1001']
  ];
  const exportCsv=()=>{const csv=['Timestamp,Event,Entity,Actor/Source,State,Audit ID',...rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='SafetyCoreV_Audit_History.csv';a.click();URL.revokeObjectURL(url)};
  return <section className="r3a-card"><div className="r3a-card-head"><div><History/><span><b>Audit / Compliance History</b><small>Material evidence, decision, submission and change history</small></span></div><Button size="sm" variant="outline" onClick={exportCsv}>Export log</Button></div><Table><thead><tr><Th>Timestamp</Th><Th>Event</Th><Th>Entity</Th><Th>Actor / Source</Th><Th>State</Th><Th>Audit ID</Th></tr></thead><tbody>{rows.map(r=><tr key={r[5]}><Td>{r[0]}</Td><Td><b>{r[1]}</b></Td><Td>{r[2]}</Td><Td>{r[3]}</Td><Td><Badge variant={statusTone(r[4]) as any}>{r[4]}</Badge></Td><Td><small>{r[5]}</small></Td></tr>)}</tbody></Table></section>
}

export function AuditComplianceCommand({embeddedCarrierId,embedded=false}:{embeddedCarrierId?:string;embedded?:boolean}){
  const {carrierId}=useParams(); const [sp,setSp]=useSearchParams(); const nav=useNavigate();
  const cid=embeddedCarrierId||carrierId||sp.get('carrierId')||'CAR-500'; const carrier=auditCarriers[cid]||auditCarriers['CAR-500'];
  const mode=(sp.get('auditMode') as AuditMode)||'readiness';
  const setMode=(x:AuditMode)=>{const next=new URLSearchParams(sp);next.set('auditMode',x);if(!embedded)next.set('carrierId',carrier.id);setSp(next,{replace:true});};
  const [focus,setFocus]=React.useState('ALL');
  return <div className={cn('r3a-shell',embedded&&'embedded')}>
    <header className="r3a-top">
      <div className="r3a-title"><div className="r3a-shield"><ShieldCheck/></div><span><small>{carrier.newEntrant?'NEW ENTRANT + FULL COMPLIANCE':'CONTINUOUS FULL COMPLIANCE'}</small><h1>Audit & Compliance Command</h1><p>{carrier.name} · USDOT {carrier.usdot} · {carrier.city}</p></span></div>
      <div className="r3a-top-stats"><div><span>AUDIT READINESS</span><b>{carrier.health}%</b></div><div><span>CRITICAL</span><b>2</b></div><div><span>MAJOR</span><b>4</b></div><div><span>AUDIT</span><b>{carrier.newEntrant?`T-${carrier.auditIn}`:'CONTINUOUS'}</b></div></div>
      <div className="r3a-top-actions"><Button variant="outline" onClick={()=>setMode('intake')}><UploadCloud/> Intake evidence</Button><Button onClick={()=>setMode('packets')}><PackageCheck/> Audit packet</Button></div>
    </header>
    {!embedded&&<div className="r3a-scopebar"><label><Building2/><span>Carrier scope</span><select value={carrier.id} onChange={e=>{const next=new URLSearchParams(sp);next.set('carrierId',e.target.value);setSp(next,{replace:true});}}>{Object.values(auditCarriers).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><span><ShieldCheck/> Safety Audit areas: DQ · HOS · Maintenance · Accidents · D&A · HM where applicable</span><button onClick={()=>nav(`/carrier/${carrier.id}?tab=audit&auditMode=${mode}`)}>Open inside Carrier 360 <ChevronRight/></button></div>}
    <nav className="r3a-tabs">{modes.map(([k,l,Icon])=><button key={k} className={mode===k?'active':''} onClick={()=>setMode(k)}><Icon/><span>{l}</span>{k==='matrix'&&<i>8</i>}{k==='cap'&&<i>3</i>}</button>)}</nav>
    <main className="r3a-body">
      {mode==='readiness'?<ReadinessView carrier={carrier} focus={focus} setFocus={setFocus} setMode={setMode}/>:mode==='new-entrant'?<NewEntrantView carrier={carrier} setMode={setMode}/>:mode==='intake'?<IntakeView carrier={carrier} setMode={setMode}/>:mode==='matrix'?<MatrixView setMode={setMode}/>:mode==='mock'?<MockAuditView carrier={carrier} setMode={setMode}/>:mode==='active'?<ActiveAuditView carrier={carrier} setMode={setMode}/>:mode==='cap'?<CapView setMode={setMode}/>:mode==='packets'?<PacketsView carrier={carrier}/>:mode==='automation'?<AutomationLabView carrier={carrier} setMode={setMode}/>:<HistoryView/>}
    </main>
    <footer className="r3a-footer"><ShieldCheck/><span><b>Design boundary:</b> This workspace is an operational prototype using synthetic evidence fixtures. Live OCR, FMCSA/ELD sync, secure file storage and cross-device compliance state require production integrations and server-side controls.</span></footer>
  </div>
}
