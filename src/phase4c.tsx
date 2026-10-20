import React from 'react';
import {
  AlertTriangle, ArrowRight, BadgeCheck, Ban, BellRing, Building2, CalendarClock,
  CheckCircle2, ClipboardCheck, Clock3, FileCheck2, FileSearch, Gauge, History,
  Link2, RefreshCw, ShieldAlert, ShieldCheck, Sparkles, TimerReset, Truck, UserCheck,
  Users, Wrench, XCircle, Zap
} from 'lucide-react';
import { Badge, Button, Card, Table, Td, Th, cn } from './components/UI';

const rules = [
  {id:'APP-39121',label:'Employment Application',cfr:'49 CFR 391.21',family:'DQ',hard:true,recurrence:'EVENT',evidence:'Signed application + review'},
  {id:'MVR-INITIAL',label:'Initial MVR',cfr:'49 CFR 391.23',family:'DQ',hard:true,recurrence:'EVENT',evidence:'Licensing-state MVR(s)'},
  {id:'VOE-39123',label:'Prior Employer Investigation',cfr:'49 CFR 391.23 / 391.53',family:'INVESTIGATION',hard:true,recurrence:'EVENT',evidence:'Responses or documented good-faith attempts'},
  {id:'MED-CURRENT',label:'Medical Qualification',cfr:'49 CFR Part 391',family:'DQ',hard:true,recurrence:'EXPIRATION',evidence:'Current authoritative medical status'},
  {id:'ROADTEST',label:'Road Test / Equivalent',cfr:'49 CFR 391.31 / 391.33',family:'DQ',hard:true,recurrence:'EVENT',evidence:'Certificate or documented equivalent'},
  {id:'CH-PRE',label:'Clearinghouse Pre-Employment Full Query',cfr:'49 CFR 382.701(a)',family:'D&A',hard:true,recurrence:'EVENT',evidence:'Full-query result'},
  {id:'DRUG-PRE',label:'Pre-Employment Drug Test',cfr:'49 CFR 382.301',family:'D&A',hard:true,recurrence:'EVENT',evidence:'Verified negative result or valid exception'},
  {id:'HOS-7DAY',label:'Prior 7-Day On-Duty Statement',cfr:'49 CFR 395.8(a)(2)(ii)',family:'HOS',hard:true,recurrence:'EVENT',evidence:'Signed prior-duty statement when applicable'},
  {id:'MVR-ANNUAL',label:'Annual MVR + Review',cfr:'49 CFR 391.25',family:'DQ',hard:false,recurrence:'12 MONTHS',evidence:'MVR + documented review'},
  {id:'CH-ANNUAL',label:'Annual Clearinghouse Query',cfr:'49 CFR 382.701(b)',family:'D&A',hard:false,recurrence:'12 MONTHS',evidence:'Limited/full query result as required'},
  {id:'TRAIN-CA',label:'Corrective / Remedial Training',cfr:'Carrier policy / event driven',family:'TRAINING',hard:false,recurrence:'EVENT',evidence:'Assignment + completion + assessment + acknowledgment'},
];

type ReqStatus='SATISFIED'|'MISSING'|'OVERDUE'|'EXPIRING'|'CONFLICT'|'HUMAN REVIEW'|'AWAITING RESPONSE'|'SAFETY HOLD';

type RequirementRow={id:string;driver:string;carrier:string;rule:string;family:string;cfr:string;status:ReqStatus;due:string;owner:string;source:string;evidence:string;hard:boolean;next:string};

const requirements:RequirementRow[]=[
  {id:'RQ-1001',driver:'Jordan Martinez',carrier:'Atlas Freight LLC',rule:'Medical Qualification',family:'DQ',cfr:'49 CFR Part 391',status:'EXPIRING',due:'2026-09-12',owner:'Safety',source:'CDLIS / uploaded MEC',evidence:'Current status verified; renewal pending',hard:true,next:'Request renewal + reverify authoritative status'},
  {id:'RQ-1002',driver:'Carlos Alvarez',carrier:'Atlas Freight LLC',rule:'Annual MVR + Review',family:'DQ',cfr:'49 CFR 391.25',status:'OVERDUE',due:'2026-08-18',owner:'Safety',source:'State MVR',evidence:'No current annual review record',hard:false,next:'Order MVR → reviewer qualification decision'},
  {id:'RQ-1003',driver:'Carlos Alvarez',carrier:'Atlas Freight LLC',rule:'Prior Employer Investigation',family:'INVESTIGATION',cfr:'49 CFR 391.23 / 391.53',status:'AWAITING RESPONSE',due:'2026-09-03',owner:'DQ Processor',source:'VOE workflow',evidence:'2 attempts logged; 1 employer outstanding',hard:true,next:'Attempt #3 → 30-day escalation'},
  {id:'RQ-1004',driver:'D. Ramirez',carrier:'Jupiter Hauling',rule:'Clearinghouse Annual Query',family:'D&A',cfr:'49 CFR 382.701(b)',status:'OVERDUE',due:'2026-08-26',owner:'D&A Manager',source:'Clearinghouse',evidence:'Last query 2025-08-25',hard:false,next:'Run query → retain result → create next annual'},
  {id:'RQ-1005',driver:'M. Lopez',carrier:'Mercury Freight',rule:'Road Test / Equivalent',family:'DQ',cfr:'49 CFR 391.31 / 391.33',status:'HUMAN REVIEW',due:'2026-08-29',owner:'Safety',source:'Application + CDL',evidence:'CDL exists; no carrier equivalency decision',hard:true,next:'Document equivalent acceptance or perform road test'},
  {id:'RQ-1006',driver:'A. Hernandez',carrier:'Atlas Freight LLC',rule:'Application / VOE Chronology',family:'INVESTIGATION',cfr:'49 CFR 391.21 / 391.23',status:'CONFLICT',due:'2026-08-29',owner:'Safety',source:'Application vs VOE',evidence:'Overlapping employment periods detected',hard:true,next:'Driver explanation → evidence → Safety decision'},
  {id:'RQ-1007',driver:'R. Torres',carrier:'Swiftline Transport',rule:'Corrective / Remedial Training',family:'TRAINING',cfr:'Carrier policy',status:'OVERDUE',due:'2026-08-27',owner:'Safety',source:'Roadside inspection',evidence:'Backing refresher assigned; incomplete',hard:false,next:'Escalate driver + supervisor; preserve acknowledgment'},
  {id:'RQ-1008',driver:'E. Salinas',carrier:'Atlas Freight LLC',rule:'Initial Qualification Set',family:'DQ',cfr:'49 CFR Part 391',status:'SATISFIED',due:'2027-03-22',owner:'Safety',source:'DQ evidence chain',evidence:'All hard gates satisfied',hard:true,next:'Monitor annuals and expirations'},
];

const actions=[
  {id:'CA-8801',severity:'CRITICAL',carrier:'Atlas Freight LLC',subject:'Driver qualification hold',cause:'Medical status expires within 14 days; renewal not yet verified',owner:'Safety',due:'2026-09-05',state:'OPEN'},
  {id:'CA-8802',severity:'HIGH',carrier:'Jupiter Hauling',subject:'Annual Clearinghouse backlog',cause:'18 annual queries approaching/over due window',owner:'D&A Manager',due:'2026-08-31',state:'ESCALATED'},
  {id:'CA-8803',severity:'HIGH',carrier:'Atlas Freight LLC',subject:'Prior employer investigation',cause:'Outstanding response with attempt timer at day 25',owner:'DQ Processor',due:'2026-09-03',state:'OPEN'},
  {id:'CA-8804',severity:'MEDIUM',carrier:'Mercury Freight',subject:'Road-test equivalency review',cause:'CDL evidence exists but carrier determination is undocumented',owner:'Safety',due:'2026-08-29',state:'REVIEW'},
];

function Stat({label,value,sub,tone='neutral'}:{label:string;value:string;sub:string;tone?:string}){
  return <div className={cn('p4c-stat',`tone-${tone}`)}><span>{label}</span><b>{value}</b><small>{sub}</small></div>
}

function StatusBadge({status}:{status:ReqStatus|string}){
  const variant = status==='SATISFIED'?'success':status==='EXPIRING'||status==='HUMAN REVIEW'||status==='AWAITING RESPONSE'?'warning':status==='OVERDUE'||status==='CONFLICT'||status==='SAFETY HOLD'?'danger':'info';
  return <Badge variant={variant as any}>{status}</Badge>
}

function PageHeader({title,sub,actions}:{title:string;sub:string;actions?:React.ReactNode}){
  return <div className="p4c-head"><div><span>PHASE 4C · CONTINUOUS COMPLIANCE</span><h1>{title}</h1><p>{sub}</p></div><div className="p4c-head-actions">{actions}</div></div>
}

export function ComplianceRequirementEngine(){
  const [filter,setFilter]=React.useState('ALL');
  const [selected,setSelected]=React.useState<RequirementRow>(requirements[1]);
  const filtered=requirements.filter(r=>filter==='ALL'||(filter==='HARD GATES'?r.hard:r.status===filter));
  const hardBlocked=requirements.filter(r=>r.hard&&['MISSING','OVERDUE','CONFLICT','HUMAN REVIEW','SAFETY HOLD','AWAITING RESPONSE'].includes(r.status)).length;
  return <div className="p4c-page">
    <PageHeader title="Compliance Requirement Engine" sub="The system prevents missing files, missed annuals, expired credentials and unresolved gaps by turning every requirement into a live controlled object." actions={<><Button variant="outline"><RefreshCw size={13}/> Recalculate all</Button><Button><Zap size={13}/> Run compliance sweep</Button></>}/>
    <div className="p4c-stat-rail"><Stat label="Open requirements" value="74" sub="across managed portfolio"/><Stat label="Hard-gate blocks" value={String(hardBlocked)} sub="cannot dispatch" tone="danger"/><Stat label="Due ≤ 30 days" value="31" sub="auto-escalating" tone="warn"/><Stat label="Evidence satisfied" value="96.2%" sub="source validated" tone="good"/><Stat label="Corrective actions" value="47" sub="9 overdue" tone="warn"/></div>

    <div className="p4c-grid">
      <section className="p4c-panel span-8">
        <div className="p4c-panel-head"><div><ShieldCheck/><span><b>Live requirement queue</b><small>Document existence alone never satisfies a requirement.</small></span></div><div className="p4c-filters">{['ALL','HARD GATES','OVERDUE','EXPIRING','CONFLICT','HUMAN REVIEW'].map(x=><button key={x} onClick={()=>setFilter(x)} className={filter===x?'active':''}>{x}</button>)}</div></div>
        <Table><thead><tr><Th>Driver / Carrier</Th><Th>Requirement</Th><Th>Status</Th><Th>Due</Th><Th>Owner</Th><Th>Source</Th></tr></thead><tbody>{filtered.map(r=><tr key={r.id} onClick={()=>setSelected(r)} className={selected.id===r.id?'p4c-selected-row':''}><Td><b>{r.driver}</b><small>{r.carrier}</small></Td><Td><b>{r.rule}</b><small>{r.cfr}</small></Td><Td><StatusBadge status={r.status}/>{r.hard&&<small className="p4c-hard">HARD GATE</small>}</Td><Td>{r.due}</Td><Td>{r.owner}</Td><Td><small>{r.source}</small></Td></tr>)}</tbody></Table>
      </section>
      <section className="p4c-panel span-4 p4c-detail">
        <div className="p4c-panel-head"><div><FileSearch/><span><b>{selected.rule}</b><small>{selected.id}</small></span></div><StatusBadge status={selected.status}/></div>
        <div className="p4c-detail-stack"><div><span>Driver</span><b>{selected.driver}</b></div><div><span>Regulation</span><b>{selected.cfr}</b></div><div><span>Evidence</span><b>{selected.evidence}</b></div><div><span>Source</span><b>{selected.source}</b></div><div><span>Owner</span><b>{selected.owner}</b></div><div><span>Next action</span><b>{selected.next}</b></div></div>
        <div className="p4c-gate-box"><ShieldAlert/><div><b>{selected.hard?'Dispatch gate applies':'Continuous compliance control'}</b><p>{selected.hard?'SafetyCoreV must block legal dispatch eligibility until the requirement is satisfied or an authorized regulatory exception is documented.':'Overdue status triggers escalation and corrective action without rewriting prior evidence.'}</p></div></div>
        <div className="p4c-actions"><Button size="sm"><ClipboardCheck size={13}/> Open action</Button><Button size="sm" variant="outline"><History size={13}/> Audit history</Button></div>
      </section>

      <section className="p4c-panel span-7"><div className="p4c-panel-head"><div><BadgeCheck/><span><b>Corrective Action Command</b><small>Missing, expired, conflicting and violated requirements create owned work.</small></span></div><Badge variant="warning">9 OVERDUE</Badge></div><Table><thead><tr><Th>Severity</Th><Th>Carrier / Action</Th><Th>Root cause</Th><Th>Owner</Th><Th>Due</Th><Th>State</Th></tr></thead><tbody>{actions.map(a=><tr key={a.id}><Td><Badge variant={a.severity==='CRITICAL'?'error':'warning'}>{a.severity}</Badge></Td><Td><b>{a.subject}</b><small>{a.carrier}</small></Td><Td><small>{a.cause}</small></Td><Td>{a.owner}</Td><Td>{a.due}</Td><Td><Badge>{a.state}</Badge></Td></tr>)}</tbody></Table></section>
      <section className="p4c-panel span-5"><div className="p4c-panel-head"><div><CalendarClock/><span><b>Recurrence engine</b><small>Completion immediately creates the next applicable control.</small></span></div></div><div className="p4c-recurrence">{rules.filter(r=>r.recurrence!=='EVENT').map(r=><div key={r.id}><TimerReset/><span><b>{r.label}</b><small>{r.cfr}</small></span><strong>{r.recurrence}</strong></div>)}<div><BellRing/><span><b>Escalation ladder</b><small>60 → 30 → 15 → 7 → 1 day → overdue</small></span><strong>AUTO</strong></div><div><Ban/><span><b>Expired hard gate</b><small>Qualification / dispatch state recalculates immediately</small></span><strong>BLOCK</strong></div></div></section>
    </div>
  </div>
}

const stages=[
  ['01','Create tenant','Carrier identity, service model, USDOT/MC, users, terminals','DONE'],
  ['02','Bulk document intake','OCR/classify thousands of mixed records without requiring pre-organization','DONE'],
  ['03','Discover masters','Create/propose driver, tractor, trailer, vendor and facility masters from evidence','DONE'],
  ['04','Build compliance baseline','Instantiate every applicable DQ, D&A, HOS, maintenance, permit and policy requirement','ACTIVE'],
  ['05','Resolve conflicts','Application ↔ MVR ↔ VOE ↔ CDL ↔ medical ↔ FMCSA ↔ ELD discrepancy review','PENDING'],
  ['06','Qualification gate','Safety approval remains separate from recruiter/hire status','PENDING'],
  ['07','Activate driver / asset','Dispatch eligible only when hard gates are satisfied','PENDING'],
  ['08','Operate continuously','Annuals, expirations, FMCSA/ELD events and maintenance trigger requirements','PENDING'],
  ['09','Corrective action','Violation/gap → owner → deadline → evidence → training/repair → review → closure','PENDING'],
  ['10','Audit defense','One-click evidence chain with source lineage and historical As-Of state','PENDING'],
];

export function LifecycleComplianceSimulator(){
  const [index,setIndex]=React.useState(3);
  const active=stages[index];
  const advance=()=>setIndex(i=>Math.min(stages.length-1,i+1));
  const reset=()=>setIndex(0);
  return <div className="p4c-page">
    <PageHeader title="Real Lifecycle Compliance Simulator" sub="Simulate the actual beginning-to-audit lifecycle before adding more features. Every stage must produce usable records, owners, evidence and next actions." actions={<><Button variant="outline" onClick={reset}><RefreshCw size={13}/> Reset simulation</Button><Button onClick={advance}><ArrowRight size={13}/> Advance stage</Button></>}/>
    <div className="p4c-sim-layout">
      <section className="p4c-panel p4c-stage-list">{stages.map((s,i)=><button key={s[0]} onClick={()=>setIndex(i)} className={i===index?'active':i<index?'done':''}><span>{s[0]}</span><div><b>{s[1]}</b><small>{s[2]}</small></div><StatusBadge status={i<index?'SATISFIED':i===index?'HUMAN REVIEW':'PENDING'}/></button>)}</section>
      <section className="p4c-panel p4c-sim-main"><span className="p4c-kicker">CURRENT SIMULATION STAGE</span><h2>{active[1]}</h2><p>{active[2]}</p>
        <div className="p4c-sim-chain">{['Source evidence','Canonical entity','Requirement rules','Human review','Owner / deadline','Eligibility','Audit history'].map((x,i)=><React.Fragment key={x}><div><small>0{i+1}</small><b>{x}</b></div>{i<6&&<ArrowRight/>}</React.Fragment>)}</div>
        <div className="p4c-scenario">
          <div className="p4c-scenario-head"><Sparkles/><span><b>Simulation scenario</b><small>Synthetic carrier fixture — no real driver PII committed</small></span></div>
          <div className="p4c-scenario-grid"><div><span>Carrier</span><b>Atlas Freight LLC</b></div><div><span>Service model</span><b>Managed Safety + Compliance</b></div><div><span>Incoming documents</span><b>10,000 mixed files</b></div><div><span>Discovered drivers</span><b>720</b></div><div><span>Discovered assets</span><b>1,460</b></div><div><span>Open compliance gaps</span><b>74</b></div></div>
        </div>
        <div className="p4c-outcomes"><h3>What must be true before this stage passes</h3>{[
          'Every record is tenant/carrier scoped and source-linked.',
          'No PDF alone can flip a regulatory requirement to satisfied.',
          'Every unresolved item has an owner, deadline and escalation path.',
          'Hard-gate failures recalculate dispatch eligibility immediately.',
          'Completion preserves evidence and creates the next recurring requirement.',
          'All material conflicts require human review and immutable resolution history.'
        ].map(x=><div key={x}><CheckCircle2/><span>{x}</span></div>)}</div>
      </section>
    </div>
  </div>
}
