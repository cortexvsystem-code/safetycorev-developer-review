import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, BarChart3, Bell, BookOpenCheck, Boxes, Building2, Layers3,
  ChevronDown, ChevronRight, ClipboardCheck, FileSearch, FileText, Gauge,
  KeyRound, LayoutDashboard, LogOut, Menu, MonitorUp, Search, Settings2,
  ShieldCheck, Smartphone, Sparkles, Truck, UserPlus, Users, Wrench, X, TimerReset, Zap, Landmark,
  ClipboardList, IdCard, Warehouse, Stethoscope, FileCheck2, ArrowLeft, ArrowUp, Home
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { useAppContext } from './context';
import { Badge, Button, cn } from './components/UI';
import { MOCK_CARRIER_PROFILES, MOCK_TENANTS } from './mockData';
import { isCanonicalApplicationShellPath } from './applicationFinishGate';
import { carrierSwitchPath, scopedModulePath, GLOBAL_TO_CARRIER_TAB } from './scopeRouter';
import { CarrierPortalLockBar } from './carrierPortal';

type NavItem = readonly [label:string,path:string,Icon:any];
type NavGroup = {label:string;items:NavItem[]};

const groups:NavGroup[] = [
  {
    label: 'Command',
    items: [
      ['Portfolio Command', '/', LayoutDashboard],
      ['Carrier Command', '/carrier-command', Building2],
      ['My Work / Alerts', '/my-work', Bell],
      ['Phase One Workspaces', '/phase-one', Layers3],
    ]
  },
  {
    label: 'People & Drivers',
    items: [
      ['Recruiting', '/recruiting', UserPlus],
      ['Drivers', '/drivers', Users],
      ['DQ Command', '/dq-files', IdCard],
      ['Retention / Rehire', '/retention', Activity],
    ]
  },
  {
    label: 'Safety & Compliance',
    items: [
      ['FMCSA / Roadside', '/dot-inspections', ClipboardCheck],
      ['HOS / ELD', '/hos-eld', TimerReset],
      ['Accidents / Incidents', '/accidents', AlertTriangle],
      ['Training', '/training', BookOpenCheck],
      ['CAP / Corrective Actions', '/corrective-actions', FileCheck2],
      ['Drug & Alcohol', '/drug-alcohol', Stethoscope],
      ['SAP / RTD', '/sap-rtd', ShieldCheck],
      ['VOE / Safety History', '/voe', FileSearch],
    ]
  },
  {
    label: 'Fleet & Maintenance',
    items: [
      ['Trucks', '/trucks', Truck],
      ['Trailers', '/trailers', Warehouse],
      ['Maintenance / Shop', '/maintenance', Wrench],
      ['DVIR / Defects', '/dvir-defects', ClipboardList],
      ['Permit Books', '/permit-books', FileText],
    ]
  },
  {
    label: 'Documents & Audit',
    items: [
      ['Document Center', '/documents', FileText],
      ['Bulk Intake / OCR', '/document-intake', FileSearch],
      ['Audit / Compliance', '/audit', ClipboardCheck],
      ['Reports / Exports', '/reports', BarChart3],
    ]
  },
  {
    label: 'Administration',
    items: [
      ['Companies / Carriers', '/companies', Building2],
      ['Master Data', '/master-data', Landmark],
      ['Users & Access', '/access', KeyRound],
      ['Automation Center', '/automation-center', Zap],
      ['Integrations', '/integrations', Settings2],
      ['Compliance Rules', '/compliance-engine', TimerReset],
      ['Platform Settings', '/platform-settings', Settings2],
    ]
  }
];

function routeName(path: string) {
  const flat: Array<readonly [string,string,any]> = [];
  groups.forEach(g => g.items.forEach(item => flat.push(item as readonly [string,string,any])));
  const hit = flat.find(x => x[1] === path);
  if (hit) return hit[0];
  if (path.startsWith('/phase-one')) return 'Phase One Workspaces';
  if (path==='/carrier-command') return 'Carrier Command';
  if (path==='/my-work') return 'My Work / Alerts';
  if (path==='/permit-books') return 'Permit Books';
  if (path==='/dvir-defects') return 'DVIR / Defects';
  if (path==='/platform-settings') return 'Platform Settings';
  if (path.startsWith('/driver-start')) return 'New Driver / Lead';
  if (path.startsWith('/driver-intake')) return 'Driver Document Intake';
  if (path.startsWith('/driver-process/')) return 'Driver Lifecycle';
  if (path.startsWith('/driver-dq-binder/')) return 'Complete DQ Binder';
  if (path.startsWith('/unit-permit-book/')) return 'Digital Permit Book';
  if (path.startsWith('/carrier/') || /^\/carriers\/[^/]+$/.test(path)) return 'Carrier Command';
  if (/^\/carriers\/[^/]+\/applicants\/[^/]+\/application/.test(path)) return 'Full Application';
  if (/^\/carriers\/[^/]+\/applicants\/[^/]+/.test(path)) return 'Applicant Workspace';
  if (/^\/carriers\/[^/]+\/drivers\/[^/]+/.test(path)) return 'Driver 360';
  if (/^\/carriers\/[^/]+\/recruiting/.test(path)) return 'Recruiting';
  if (/^\/carriers\/[^/]+\/drivers/.test(path)) return 'Drivers';
  if (path.startsWith('/driver-workspace/') || /\/carrier\/[^/]+\/driver\//.test(path)) return 'Driver 360';
  if (path.startsWith('/asset/')) return 'Asset 360';
  return 'SafetyCoreV';
}

function WorkspaceTrail({focused=false}:{focused?:boolean}){
  const location=useLocation(); const nav=useNavigate();
  const sp=new URLSearchParams(location.search);
  const routeCarrier=location.pathname.match(/^\/(?:carrier|carrier-portal|carriers)\/([^/]+)/)?.[1]||sp.get('carrierId')||'';
  const driverMatch=location.pathname.match(/\/driver-process\/([^/]+)/)||location.pathname.match(/\/driver-application\/([^/]+)/)||location.pathname.match(/\/driver-workspace\/([^/]+)/)||location.pathname.match(/\/carrier\/[^/]+\/driver\/([^/]+)/)||location.pathname.match(/\/carriers\/[^/]+\/(?:drivers|applicants)\/([^/]+)/);
  const driverId=driverMatch?.[1]||'';
  const tab=sp.get('tab'); const part=sp.get('part');
  const up=()=>{
    if(location.pathname.startsWith('/driver-application/')||location.pathname.startsWith('/driver-process/')||/\/carriers\/[^/]+\/applicants\//.test(location.pathname)) return nav(routeCarrier?`/carrier/${routeCarrier}?tab=applications`:'/recruiting');
    if(driverId) return nav(routeCarrier?`/carrier/${routeCarrier}?tab=drivers`:'/drivers');
    if(location.pathname.startsWith('/carrier/')||location.pathname.startsWith('/carrier-portal/')||location.pathname.startsWith('/carriers/')) return nav(`/companies${routeCarrier?`?carrierId=${routeCarrier}`:''}`);
    return nav('/');
  };
  const mode=part?`Lifecycle · ${part}`:tab?tab.replace(/-/g,' '):routeName(location.pathname);
  return <div className={cn('r4-workspace-trail',focused&&'focused')}>
    <div className="r4-workspace-trail-actions"><button onClick={()=>nav(-1)}><ArrowLeft/> Back</button><button onClick={up}><ArrowUp/> Up</button><button onClick={()=>nav('/')}><Home/> Portfolio</button></div>
    <div className="r4-workspace-trail-path"><span>SafetyCoreV</span><ChevronRight/>{routeCarrier&&<><b>{routeCarrier}</b><ChevronRight/></>}{driverId&&<><strong>{driverId}</strong><ChevronRight/></>}<em>{mode}</em></div>
    <div className="r4-workspace-trail-tools"><button onClick={()=>window.open(location.pathname+location.search,'_blank')}><MonitorUp/> Pop Out</button></div>
  </div>
}

function FullInspector({item,onClose}:{item:any;onClose:()=>void}) {
  if (!item) return null;
  const title = item.label || item.title || item.name || item.legalName || item.dbaName || item.driverId || item.id || 'Selected Record';
  const rows = Object.entries(item).filter(([k,v]) => typeof v === 'string' || typeof v === 'number').slice(0,18);
  return (
    <div className="scv-full-inspector">
      <div className="scv-full-inspector-head">
        <div>
          <span>OPTIONAL RECORD INSPECTOR</span>
          <h2>{title}</h2>
          <p>This is a full workspace overlay. It never steals permanent screen width.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={()=>window.open(window.location.href,'_blank','noopener,noreferrer')}><MonitorUp size={13}/> Open in new window</Button>
          <button className="scv-icon-btn" onClick={onClose} aria-label="Close inspector"><X size={18}/></button>
        </div>
      </div>
      <div className="scv-full-inspector-body">
        <section className="scv-detail-sheet">
          <div className="scv-detail-sheet-title"><b>Record details</b><Badge variant="info">SOURCE LINKED</Badge></div>
          <div className="scv-detail-grid">
            {rows.map(([k,v]) => <div key={k}><span>{k.replace(/([A-Z])/g,' $1')}</span><strong>{String(v)}</strong></div>)}
          </div>
        </section>
        <section className="scv-detail-sheet">
          <div className="scv-detail-sheet-title"><b>Operational chain</b><span>Evidence → owner → action → audit</span></div>
          <div className="scv-chain-row">
            {['Source evidence','Affected entity','Root cause','Corrective action','Approval','Audit record'].map((x,i)=><React.Fragment key={x}><div><small>0{i+1}</small><b>{x}</b></div>{i<5&&<ChevronRight size={16}/>}</React.Fragment>)}
          </div>
        </section>
      </div>
    </div>
  );
}

export function RootLayout({children}:{children:React.ReactNode}) {
  const location = useLocation();
  const navigate = useNavigate();
  const {activeTenant,activeCarrier,setActiveTenant,setActiveCarrier,selectedItem,setSelectedItem,platformProfile} = useAppContext();
  const [collapsed,setCollapsed] = React.useState(false);
  const [inspectorOpen,setInspectorOpen] = React.useState(false);
  const [search,setSearch] = React.useState('');
  const [carrierMenuOpen,setCarrierMenuOpen] = React.useState(false);
  const [notificationsOpen,setNotificationsOpen] = React.useState(false);
  const canonicalApplicationShell=isCanonicalApplicationShellPath(location.pathname);
  const portalLockId=canonicalApplicationShell?null:sessionStorage.getItem('scv.carrierPortalLock');
  const portalLockCarrier=portalLockId?MOCK_CARRIER_PROFILES.find(c=>c.carrierId===portalLockId)||null:null;
  const ownerRoles=new Set(['PLATFORM_OWNER','MASTER_ADMIN']);
  const visibleCarriers=ownerRoles.has(platformProfile?.role||'')
    ? MOCK_CARRIER_PROFILES
    : MOCK_CARRIER_PROFILES.filter(c=>(platformProfile?.carrierAccess||[]).includes(c.carrierId)||(platformProfile?.tenantAccess||[]).includes(c.tenantId));

  React.useEffect(()=>setInspectorOpen(false),[location.pathname]);

  // R8 SCOPE LOCK: carrierId in the route/query may establish scope, but ordinary admin
  // navigation never clears a selected carrier. The operator clears scope explicitly.
  React.useEffect(()=>{
    if(canonicalApplicationShell) return;
    const routeMatch=location.pathname.match(/^\/(?:carrier|carrier-portal|carriers)\/([^/]+)/);
    const queryCarrierId=new URLSearchParams(location.search).get('carrierId');
    const resolvedCarrierId=routeMatch?.[1]||queryCarrierId;
    if(!resolvedCarrierId) return;
    const carrier=MOCK_CARRIER_PROFILES.find(c=>c.carrierId===resolvedCarrierId);
    if(carrier && activeCarrier?.carrierId!==carrier.carrierId){
      setActiveCarrier(carrier);
      setActiveTenant(MOCK_TENANTS.find(t=>t.tenantId===carrier.tenantId)||null);
    }
  },[canonicalApplicationShell,location.pathname,location.search,activeCarrier?.carrierId,setActiveCarrier,setActiveTenant]);

  const logout = async()=>{ if(auth) await signOut(auth); };
  const chooseCarrier=(carrierId:string)=>{
    if(portalLockId && carrierId && carrierId!==portalLockId){return;}
    const nextCarrier=carrierId?visibleCarriers.find(c=>c.carrierId===carrierId)||null:null;
    setActiveCarrier(nextCarrier);
    setActiveTenant(nextCarrier?MOCK_TENANTS.find(t=>t.tenantId===nextCarrier.tenantId)||null:null);
    setCarrierMenuOpen(false);
    navigate(carrierSwitchPath(location.pathname,location.search,nextCarrier?.carrierId||null),{replace:true});
  };
  const openCarrierPortal=(newWindow=false)=>{
    if(!activeCarrier) return;
    sessionStorage.setItem('scv.returnToAdminRoute',`${location.pathname}${location.search}`);
    const target=`/carrier-portal/${activeCarrier.carrierId}?tab=command`;
    if(newWindow) window.open(target,'_blank','noopener,noreferrer'); else navigate(target);
  };

  const carrierPortal = location.pathname.startsWith('/carrier-portal/');
  const carrierOsRoute = /^\/(?:carrier|carrier-portal|carriers)\/[^/]+$/.test(location.pathname);
  const applicantPortal = location.pathname.startsWith('/driver-application/') || /\/carriers\/[^/]+\/applicants\/[^/]+\/application/.test(location.pathname);
  const focusedDriver = location.pathname.startsWith('/driver-workspace/') || location.pathname.startsWith('/driver-process/') || /\/carrier\/[^/]+\/driver\//.test(location.pathname) || /\/carriers\/[^/]+\/(?:drivers|applicants)\/[^/]+/.test(location.pathname);
  const staffApplication=applicantPortal&&new URLSearchParams(location.search).get('staff')==='1';
  // The preview navigation shell owns a single compact rail; keep the canonical app sidebar for other routes.
  if (location.pathname.startsWith('/phase-one')) return <>{children}</>;
  // Canonical Recruiting/Application routes own carrier identity and must never inherit the legacy fixture shell.
  if (canonicalApplicationShell) return <div className="scv-locked-portal-root scv-canonical-application-shell">{children}</div>;
  // Explicit Carrier Portal/Carrier OS routes own the full screen. Merely selecting a carrier does not.
  if (carrierOsRoute) return <div className="scv-locked-portal-root r8-carrier-route">{children}</div>;
  if (applicantPortal) return <div className="p4g-portal-only scv-focus-scroll">{staffApplication&&<WorkspaceTrail focused/>}{children}</div>;
  if (focusedDriver) return <div className="scv-focused-entity scv-focus-scroll r8-driver-route"><WorkspaceTrail focused/>{children}</div>;
  if(portalLockCarrier && location.pathname!=='/companies' && location.pathname!=='/') return <div className="scv-locked-portal-root"><CarrierPortalLockBar carrierName={portalLockCarrier.dbaName} usdot={portalLockCarrier.usdotNumber} tab={new URLSearchParams(location.search).get('tab')||routeName(location.pathname)}/>{children}</div>;

  return (
    <div className="scv-shell">
      <aside className={cn('scv-sidebar',collapsed&&'is-collapsed')}>
        <div className="scv-brand">
          <button onClick={()=>setCollapsed(v=>!v)} className="scv-brandmark"><ShieldCheck size={18}/></button>
          {!collapsed&&<div><b>SafetyCoreV</b><span>Managed Safety OS</span></div>}
        </div>
        <nav className="scv-nav">
          {groups.map(group=><div className="scv-nav-group" key={group.label}>
            {!collapsed&&<span className="scv-nav-label">{group.label}</span>}
            {group.items.map(([label,path,Icon])=>{
              const carrierTab=new URLSearchParams(location.search).get('tab');
              const expectedTab=GLOBAL_TO_CARRIER_TAB[path];
              const active = location.pathname===path || (location.pathname.startsWith('/carrier/')&&!location.pathname.includes('/driver/')&&expectedTab===carrierTab) || (path==='/drivers'&&(location.pathname.startsWith('/driver-workspace/')||/\/carrier\/[^/]+\/driver\//.test(location.pathname)||/\/carriers\/[^/]+\/drivers/.test(location.pathname))) || (path==='/recruiting'&&(location.pathname.startsWith('/driver-process/')||/\/carriers\/[^/]+\/(?:recruiting|applicants)/.test(location.pathname)));
              const target=scopedModulePath(path,activeCarrier?.carrierId||null);
              return <button key={path} title={collapsed?label:undefined} onClick={()=>navigate(target)} className={cn('scv-nav-item',active&&'is-active')}>
                <Icon size={16}/>{!collapsed&&<span>{label}</span>}{!collapsed&&active&&<ChevronRight size={13}/>} 
              </button>
            })}
          </div>)}
        </nav>
        <div className="scv-sidebar-foot">
          {!collapsed&&<div className="scv-user-card"><div className="scv-user-avatar">MC</div><div><b>{platformProfile?.displayName || 'Platform Safety'}</b><span>{platformProfile?.role || 'MASTER ADMIN'}</span></div></div>}
          <button className="scv-nav-item" onClick={logout}><LogOut size={16}/>{!collapsed&&<span>Sign out</span>}</button>
        </div>
      </aside>

      <main className="scv-main">
        <header className="scv-topbar">
          <div className="scv-crumbs">
            <span>SafetyCoreV</span><ChevronRight size={12}/>
            {activeTenant&&<><span>{activeTenant.tenantName}</span><ChevronRight size={12}/></>}
            {activeCarrier&&<><strong>{activeCarrier.dbaName}</strong><ChevronRight size={12}/></>}
            <span>{routeName(location.pathname)}</span>
          </div>
          <div className="scv-top-actions">
            <div className="scv-global-search"><Search size={14}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search carrier or module…"/>{search.trim()&&<div className="scv-search-results"><div className="scv-search-results-head">QUICK NAVIGATION</div>{visibleCarriers.filter(c=>`${c.dbaName} ${c.usdotNumber} ${c.mcNumber}`.toLowerCase().includes(search.toLowerCase())).slice(0,4).map(c=><button key={c.carrierId} onClick={()=>{setSearch('');chooseCarrier(c.carrierId)}}><Building2 size={13}/><span><b>{c.dbaName}</b><small>Select carrier scope · USDOT {c.usdotNumber}</small></span><ChevronRight size={12}/></button>)}{groups.flatMap(g=>g.items).filter(([label])=>label.toLowerCase().includes(search.toLowerCase())).slice(0,6).map(([label,path,Icon])=><button key={path} onClick={()=>{setSearch('');navigate(scopedModulePath(path,activeCarrier?.carrierId||null))}}><Icon size={13}/><span><b>{label}</b><small>{activeCarrier?activeCarrier.dbaName:'Portfolio'} scope</small></span><ChevronRight size={12}/></button>)}</div>}</div>
            <div className="scv-context-switcher">
              <button className={cn('scv-context-pill',carrierMenuOpen&&'is-open')} onClick={()=>setCarrierMenuOpen(v=>!v)}><Building2 size={13}/>{activeCarrier?activeCarrier.dbaName:'All Carriers'}<ChevronDown size={12}/></button>
              {carrierMenuOpen&&<div className="scv-context-menu">
                <div className="scv-context-menu-head"><span>SELECT CARRIER SCOPE</span><small>Selection changes data scope only — it never opens the portal</small></div>
                <button className={!activeCarrier?'active':''} onClick={()=>chooseCarrier('')}><Building2 size={13}/><span><b>All Carriers / Portfolio</b><small>Management view</small></span></button>
                {visibleCarriers.map(c=><button key={c.carrierId} className={activeCarrier?.carrierId===c.carrierId?'active':''} onClick={()=>chooseCarrier(c.carrierId)}><span className="scv-carrier-dot">{c.dbaName.split(' ').map(x=>x[0]).slice(0,2).join('')}</span><span><b>{c.dbaName}</b><small>USDOT {c.usdotNumber} · {c.driverCount} drivers</small></span><ChevronRight size={12}/></button>)}
                {activeCarrier&&<div className="scv-carrier-mode-actions"><button onClick={()=>openCarrierPortal(false)}><MonitorUp size={13}/><span><b>Open Carrier Portal</b><small>Leave Admin mode intentionally</small></span></button><button onClick={()=>openCarrierPortal(true)}><MonitorUp size={13}/><span><b>Open Portal in New Window</b><small>Keep this Admin workspace open</small></span></button></div>}
              </div>}
            </div>
            {selectedItem&&<button className="scv-icon-btn labeled" onClick={()=>setInspectorOpen(true)}><FileText size={14}/><span>Inspector</span></button>}
            <div className="scv-notification-wrap"><button className="scv-icon-btn" onClick={()=>setNotificationsOpen(v=>!v)}><Bell size={16}/><i/></button>{notificationsOpen&&<div className="scv-notification-menu"><div className="scv-notification-head"><span>OPERATING ALERTS</span><button onClick={()=>setNotificationsOpen(false)}>×</button></div>{[['DQ','3 annual controls due','/dq-files'],['Fleet','2 safety holds need review','/maintenance'],['Training','3 certificate reviews','/training'],['FMCSA','1 roadside inspection matched','/dot-inspections']].map(([domain,msg,path])=><button key={domain} onClick={()=>{setNotificationsOpen(false);navigate(scopedModulePath(path,activeCarrier?.carrierId||null))}}><span><b>{domain}</b><small>{msg}</small></span><ChevronRight size={12}/></button>)}</div>}</div>
            <button className="scv-icon-btn" onClick={()=>navigate('/implementation')}><Sparkles size={16}/></button>
          </div>
        </header>
        <WorkspaceTrail/>
        <div className="scv-statusbar">
          <div><span className="dot ok"/> Platform online</div>
          <div><b>{activeCarrier?'CARRIER SCOPE':'PORTFOLIO MODE'}</b></div>
          <div>Source confidence <strong>99.8%</strong></div>
          <div>Open safety actions <strong>47</strong></div>
          <div>Maintenance holds <strong>12</strong></div>
          <div className="grow"/>
          <button onClick={()=>activeCarrier?openCarrierPortal(true):navigate('/companies')}>{activeCarrier?'Open carrier portal':'Choose carrier'}</button>
        </div>
        <div className="scv-workspace">{children}</div>
        {inspectorOpen&&selectedItem&&<FullInspector item={selectedItem} onClose={()=>setInspectorOpen(false)}/>} 
      </main>
    </div>
  );
}
