import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Bell, BookOpen, Building2, Check, ChevronDown, ChevronRight,
  CircleHelp, ClipboardCheck, FileClock, FileText, FolderOpen, Gauge, Layers3,
  LayoutPanelLeft, LockKeyhole, Menu, PanelRightClose, PanelRightOpen, Search,
  ShieldCheck, SlidersHorizontal, Truck, Users, Wrench, X
} from 'lucide-react';
import { useAppContext } from '../../context';
import './PhaseOneOperationsShell.css';

type SourceState = 'Demo Layout' | 'Integration Required' | 'Source Connected' | 'Access Restricted';
type Item = { label: string; source?: SourceState; route?: string; note?: string };
type Section = { title: string; items: Item[]; tabs?: string[]; route?: string; description: string };
type Module = { id: string; title: string; overline: string; description: string; icon: React.ElementType; sections: Section[] };
const demo: SourceState = 'Demo Layout';
const integration: SourceState = 'Integration Required';
const restricted: SourceState = 'Access Restricted';
const it=(...labels:string[]): Item[]=>labels.map(label=>({label,source:demo}));
const unconnected=(...labels:string[]):Item[]=>labels.map(label=>({label,source:integration}));
const modules: Module[] = [
  { id:'recruiting',title:'Recruiting & Intake',overline:'01 / Talent pipeline',icon:Users,description:'Prospects, applicants, onboarding and hiring readiness. Recruiting owns never-hired applicants.',sections:[
    {title:'Recruiting Command',description:'Pipeline views and recruiting stages. Open the canonical workbench for real records.',route:'/recruiting',items:it('Potential Leads','Contacted / Follow-Up','Prequalified Candidates','Conditional / Not Qualified','Applicants by Stage','Recruiter Ownership','Recruitment Sources & Referrals','Weekly Recruiting Metrics','Open Equipment / Hiring Needs','First Contact → First Load'),tabs:['Pipeline','Ownership','Sources','Metrics']},
    {title:'Driver Invites',description:'Invitation status and delivery-state structure. Actual evidence requires connected backend.',route:'/recruiting',items:it('Active Invites','Pending / Sent','Revoked / Expired','Invite Detail / Delivery State'),tabs:['Invites','Delivery','History']},
    {title:'Online Applications',description:'Canonical Application workbench remains authoritative. This shell does not replace it.',route:'/applications',items:it('Drafts','Submitted Queue','Corrections Requested','Resubmitted','Under Review','Pre-Hire Verification','Onboarding','Approved / Hired','Declined / Withdrawn'),tabs:['Overview','Personal / Contact','Employment History (10 Years as Applicable)','CDL / Experience','Accidents / Violations','Disclosures / Authorizations','Documents','Screening','Review / Corrections','Submission History','Activity / Evidence']},
    {title:'External Package Intake',description:'Document classification and OCR are not certified as operational evidence.',route:'/document-intake',items:unconnected('PDF / ZIP Intake','OCR Intelligence','Document Classification','Document Matching','Human Review / Exceptions','Accepted Evidence'),tabs:['Intake','Classification','Exceptions']},
    {title:'Milestone Progress',description:'Four distinct requirement-driven gauges. No percentages without a real requirements source.',items:unconnected('Application Completion','Prequalification','Screening / Pre-Hire','Onboarding Milestones'),tabs:['Progress','Requirements']},
  ]},
  {id:'safety',title:'Safety & DQ',overline:'02 / Regulatory evidence',icon:ShieldCheck,description:'Driver qualification, credential validity, safety history and restricted evidence.',sections:[
    {title:'Driver Qualification Vault',description:'Requirements and evidence for qualified drivers. Never infer compliance from an empty list.',route:'/dq-files',items:it('Active DQ Files','Pending / Incomplete','Expiring Requirements','Archived / Separated Drivers','DQ Evidence History'),tabs:['Requirements','Evidence','Follow-up']},
    {title:'Medical / CDL',description:'Credential views. Medical certificates and CDL evidence require canonical verification.',route:'/dq-files',items:it('MCSA-5876 Medical Certificate','CDL Class / Endorsements / Restrictions','Medical / CDL Status','30 / 60 / 90 Day Alerts','Verification Evidence'),tabs:['Medical','CDL','Renewals']},
    {title:'MVR & Annual Reviews',description:'§391.25 controls. Former §391.27 annual certificate is NOT shown as a current federal mandate.',route:'/dq-files',items:it('Initial MVR / Three-Year Inquiry','Annual MVR Inquiry & Review','Review Findings','Monitoring / Follow-Up','Historical Violation Certificates (Retained)'),tabs:['Initial','Annual','Evidence']},
    {title:'Drug & Alcohol / Clearinghouse',description:'Restricted regulated evidence — integration only; never fake prohibited status or query results.',route:'/drug-alcohol',items:[...unconnected('Pre-employment Full Query','Annual Limited Query','Consent / Query Evidence','Prohibited Status / Safety Hold','Post-Accident Decision Support','SAP / Return-to-Duty'),{label:'Restricted Evidence',source:restricted}],tabs:['Queries','Consent','Holds','SAP / RTD']},
    {title:'Evaluations & Investigations',description:'Company alley-dock rubric is a company standard, not an independently mandated FMCSA test.',route:'/voe',items:it('Road Test / §391.31','45° Alley Dock — Company Rubric','Previous Employer Safety / VOE','PSP Authorization Tracking','Verification / Exceptions'),tabs:['Road Test','VOE','PSP']},
  ]},
  {id:'fleet',title:'Fleet & Maintenance',overline:'03 / Equipment lifecycle',icon:Truck,description:'Separate tractor and trailer lifecycle, dispatch eligibility, maintenance and assignments.',sections:[
    {title:'Tractor Master',description:'Active does not mean dispatch-ready. Lifecycle, safety hold and assignment remain separate.',route:'/trucks',items:it('All Tractors','Active','Inactive','Assigned','Available','Maintenance Hold','Out of Service','Stored','Sold / Retired'),tabs:['Lifecycle','Safety Eligibility','Assignments','History']},
    {title:'Trailer Master',description:'Trailer lifecycle is independent of tractors and dispatch readiness.',route:'/trailers',items:it('All Trailers','Active','Inactive','Assigned','Available','Repair Hold','Out of Service','Stored','Sold / Retired'),tabs:['Lifecycle','Safety Eligibility','Assignments','History']},
    {title:'Inspections / DVIR',description:'§396.11 defect reports are distinguished from optional company no-defect checklists.',route:'/dvir-defects',items:it('Pre-Trip Inspection','Post-Trip Defect Reports','Defects / Exceptions','Mechanic Repair Certification','Driver Review of Repairs','Safety Holds / Return-to-Service'),tabs:['Inspections','Defects','Repairs']},
    {title:'Maintenance Scheduling',description:'Annual inspection per §396.17 and preventive maintenance are separate controls.',route:'/maintenance',items:it('Annual Periodic Inspection','Upcoming / Overdue','Preventive Maintenance','Repair Orders','Service / Inspection Evidence'),tabs:['Schedule','Work Orders','Evidence']},
  ]},
  {id:'hos',title:'HOS & ELD',overline:'04 / Hours of service',icon:Gauge,description:'Compliance-monitoring structure. Provider data freshness and driver logs must be verified.',sections:[
    {title:'HOS Monitor',description:'Actual duty status and violations are unavailable without an authenticated ELD integration.',route:'/hos-eld',items:unconnected('Duty Status','11-hour / 14-hour Windows','Cycle Hours','Proactive Violations','Log Certification / Review','Pending Follow-Up'),tabs:['Overview','Hours','Violations','Certification']},
    {title:'Unassigned Driving',description:'Do not assign driving events or manufacture annotations in a demonstration shell.',route:'/hos-eld',items:unconnected('Unassigned Events','Driver Assignment / Annotation','Disputes / Review','Resolution History'),tabs:['Unassigned','Review','History']},
    {title:'Connection State',description:'Connected / Not Connected status must come from a real provider health endpoint.',items:unconnected('ELD Provider','Data Freshness','Last Successful Sync','Verification Status'),tabs:['Provider','Health','Mapping']},
  ]},
  {id:'carrier',title:'Carrier & Tenant',overline:'05 / Platform governance',icon:Building2,description:'Carrier identity, authorized access and audit traceability without unverified account changes.',sections:[
    {title:'Carrier Identity',description:'Canonical legal identity and tenant relationships require authoritative reads.',route:'/companies',items:it('Company Legal Name / DBA','USDOT / MC','Carrier / Tenant Relationship','Terminals','Profile Readiness'),tabs:['Identity','Terminals','Readiness']},
    {title:'User Management',description:'Role changes are never committed through mock client state.',route:'/access',items:[...it('Active Users','Recruiter','Safety Manager / Director','Dispatcher','Administrative Roles','Carrier Memberships'),{label:'Permission Inspection',source:restricted}],tabs:['People','Roles','Memberships']},
    {title:'Audit Vault',description:'Immutable evidence must originate from a verified source; no fictional audit events.',route:'/audit',items:unconnected('Activity Events','User / Timestamp','Source Module','Entity Association','Evidence / History','Source Availability'),tabs:['Events','Evidence','History']},
  ]},
];
const slug=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const safeSession=(key:string,fallback:string)=>{try{return sessionStorage.getItem(key)||fallback}catch{return fallback}};
export function PhaseOneOperationsShell(){
  const navigate=useNavigate(),loc=useLocation();
  const {activeCarrier,platformProfile}=useAppContext();
  const path=loc.pathname.split('/').filter(Boolean);
  const module=modules.find(m=>m.id===path[1])||modules[0];
  const section=module.sections.find(s=>slug(s.title)===path[2])||module.sections[0];
  const item=section.items.find(x=>slug(x.label)===path[3])||section.items[0];
  const [collapsed,setCollapsed]=useState(()=>safeSession('scv.phaseOne.collapsed','0')==='1');
  const [navOpen,setNavOpen]=useState(false);
  const [inspector,setInspector]=useState(false);
  const [query,setQuery]=useState('');
  const [tab,setTab]=useState('');
  const activeTab=section.tabs?.includes(tab)?tab:(section.tabs?.[0]||'Overview');
  useEffect(()=>{try{sessionStorage.setItem('scv.phaseOne.collapsed',collapsed?'1':'0')}catch{}},[collapsed]);
  useEffect(()=>{setTab('');setInspector(false);setNavOpen(false)},[module.id,section.title]);
  const filtered=useMemo(()=>section.items.filter(x=>x.label.toLowerCase().includes(query.toLowerCase())),[section,query]);
  const go=(m:Module,s:Section,i?:Item)=>navigate(`/phase-one/${m.id}/${slug(s.title)}${i?`/${slug(i.label)}`:''}`);
  const DetailIcon=module.icon;
  const source:SourceState=item.source||demo;
  return <div className={`po-root${collapsed?' po-collapsed':''}`} data-testid="phase-one-shell">
    <div className="po-mobile-bar"><button type="button" onClick={()=>setNavOpen(true)} aria-label="Open workspace navigation"><Menu size={19}/></button><span>SafetyCoreV <b>Workspaces</b></span><span className="po-mini-tag">PREVIEW</span></div>
    {navOpen&&<button className="po-backdrop" type="button" aria-label="Close navigation overlay" onClick={()=>setNavOpen(false)}/>}
    <aside className={`po-rail${navOpen?' po-rail-open':''}`} aria-label="Phase One module navigation">
      <div className="po-brand"><div className="po-logo"><ShieldCheck size={20}/></div>{!collapsed&&<span>SafetyCoreV<small>PHASE ONE · OPERATIONS</small></span>}<button type="button" className="po-collapse" onClick={()=>setCollapsed(v=>!v)} title={collapsed?'Expand sidebar':'Collapse sidebar'} aria-label="Toggle sidebar"><LayoutPanelLeft size={17}/></button><button type="button" className="po-mobile-close" onClick={()=>setNavOpen(false)} aria-label="Close sidebar"><X size={18}/></button></div>
      <div className="po-rail-heading">{!collapsed?'OPERATIONAL MODULES':'MODULES'}</div>
      <nav className="po-modules">{modules.map(m=>{const Icon=m.icon;return <button key={m.id} type="button" title={m.title} className={`po-module ${m.id===module.id?'selected':''}`} onClick={()=>{go(m,m.sections[0]);setQuery('')}}><Icon size={19}/>{!collapsed&&<><span>{m.title}</span><ChevronRight size={14}/></>}</button>})}</nav>
      <div className="po-rail-footer">{!collapsed&&<><strong>Workspace mode</strong><span>No synthetic compliance records</span></>}<button type="button" onClick={()=>navigate('/recruiting')} title="Open canonical Recruiting"><ArrowLeft size={15}/>{!collapsed&&'Canonical Recruiting'}</button></div>
    </aside>
    <section className="po-center">
      <header className="po-toolbar"><div className="po-crumbs"><span>Operations</span><ChevronRight size={14}/><span>{module.title}</span><ChevronRight size={14}/><strong>{section.title}</strong></div><div className="po-toolbar-actions"><span className="po-scope"><LockKeyhole size={13}/>{activeCarrier?`Selected UI scope · ${activeCarrier.dbaName}`:'Portfolio UI context · not a verified carrier'}</span><button type="button" onClick={()=>setInspector(v=>!v)} className="po-icon-button" title={inspector?'Close inspector':'Open contextual inspector'} aria-label="Toggle contextual inspector">{inspector?<PanelRightClose size={18}/>:<PanelRightOpen size={18}/>}</button></div></header>
      <div className="po-workspace"><div className="po-intro"><div><span className="po-eyebrow">{module.overline} <span>·</span> PREVIEW NAVIGATION</span><h1><DetailIcon size={25}/>{module.title}</h1><p>{module.description}</p></div><div className="po-tag">UI SHELL · NO DATABASE WRITES</div></div>
      <div className="po-path">Main Menu <ChevronRight size={13}/> {module.title} <ChevronRight size={13}/> {section.title} <ChevronRight size={13}/> {item.label} <ChevronRight size={13}/> {activeTab}</div>
      <div className="po-columns"><aside className="po-subnav"><div className="po-subnav-head"><span>CONTEXTUAL SECTIONS</span><SlidersHorizontal size={15}/></div>{module.sections.map(s=><div key={s.title}><button type="button" className={`po-section-btn ${section===s?'active':''}`} onClick={()=>{go(module,s);setQuery('')}}><span>{s.title}</span><ChevronDown className={section===s?'':'rotated'} size={15}/></button>{section===s&&<div className="po-level3">{s.items.map(x=><button type="button" key={x.label} className={`po-level3-btn ${item.label===x.label?'active':''}`} onClick={()=>go(module,s,x)}><span>{x.label}</span>{item.label===x.label&&<Check size={12}/>}</button>)}</div>}</div>)}</aside>
      <main className="po-canvas"><div className="po-canvas-head"><div className="po-canvas-icon"><FolderOpen size={19}/></div><div><div className="po-canvas-overline">{section.title}</div><h2>{item.label}</h2></div><span className={`po-source po-${slug(source)}`}>{source}</span></div><p className="po-description">{section.description}</p>
        <div className="po-tabbar" role="tablist" aria-label={`${section.title} page tabs`}>{section.tabs?.map(t=><button type="button" key={t} role="tab" aria-selected={t===activeTab} className={t===activeTab?'active':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
        <div className="po-content" role="tabpanel"><div className="po-empty-mark"><Layers3 size={28}/></div><h3>{activeTab} · {item.label}</h3><p>This is an interactive navigation layout, <strong>not a verified compliance record</strong>. Real values and approval decisions require the corresponding authenticated source and permissions.</p><div className="po-data-provenance"><span>DATA PROVENANCE</span><b>{source}</b><small>{source===restricted?'Only permitted roles may access regulated evidence.':source===integration?'No authoritative provider connected to this view.':'Demonstration of layout/navigation only — no operational counts or status asserted.'}</small></div>
        {section.title==='Milestone Progress'&&<div className="po-gauge-list">{section.items.map(g=><div key={g.label}><span>{g.label}</span><b>Not Connected</b><div className="po-gauge-track" /></div>)}</div>}
        {module.id==='fleet'&&<div className="po-equipment-truth"><b>Distinct lifecycle dimensions</b><span>Lifecycle: Active / Inactive / Retired</span><span>Safety: Eligible / Maintenance Hold / Out of Service</span><span>Assignment: Assigned / Available / Unverified</span><small>Definitions only. No asset-specific status is being asserted.</small></div>}
        <div className="po-content-actions"><button type="button" className="po-primary" onClick={()=>setInspector(true)}><FileText size={16}/> Inspect requirements</button>{section.route&&<button type="button" className="po-secondary" onClick={()=>navigate(section.route!)}><ArrowRight size={15}/> Open existing {section.route==='/recruiting'?'Recruiting':'workspace'} route</button>}</div>
        </div>
      </main></div>
      <div className="po-bottom"><div><span className="po-eyebrow">AVAILABLE IN THIS SECTION</span><strong>{section.items.length} navigation destinations</strong></div><div className="po-filter"><Search size={15}/><input aria-label="Filter destinations" value={query} placeholder="Filter destinations" onChange={e=>setQuery(e.target.value)}/></div></div><div className="po-shortcuts">{filtered.length?filtered.map(x=><button type="button" key={x.label} onClick={()=>go(module,section,x)} className={x.label===item.label?'active':''}><span>{x.label}</span><ChevronRight size={14}/></button>):<div className="po-no-match">No matching destinations</div>}</div>
      <footer className="po-disclaimer"><CircleHelp size={14}/> This shell is a navigation demonstration. Source Connected requires separate authenticated proof. Existing canonical Application functionality remains in its original workspace.</footer></div>
    </section>
    {inspector&&<><button className="po-inspector-backdrop" type="button" aria-label="Close inspector" onClick={()=>setInspector(false)}/><aside className="po-inspector" aria-label="Contextual page inspector"><div className="po-inspector-top"><div><span className="po-eyebrow">CONTEXT INSPECTOR</span><h2>{item.label}</h2></div><button type="button" title="Close inspector" onClick={()=>setInspector(false)}><X size={18}/></button></div><div className="po-inspector-line"><LockKeyhole size={18}/><div><b>Authoritative status</b><p>{source}; no source evidence has been queried.</p></div></div><div className="po-inspector-line"><BookOpen size={18}/><div><b>Workflow boundaries</b><p>{section.description}</p></div></div><div className="po-inspector-line"><ClipboardCheck size={18}/><div><b>Next operational gate</b><p>Authorize real integration, tenant permissions, evidence readback and negative testing before operational acceptance.</p></div></div><div className="po-inspector-line"><FileClock size={18}/><div><b>History</b><p>No synthetic audit or immutable history generated.</p></div></div><button type="button" className="po-primary" onClick={()=>setInspector(false)}>Return to workspace</button></aside></>}
  </div>;
}
export default PhaseOneOperationsShell;
