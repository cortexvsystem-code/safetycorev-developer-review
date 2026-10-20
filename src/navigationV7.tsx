import React from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Bell, BookOpenCheck, Building2, ChevronRight, ClipboardCheck, FileText, IdCard, Settings2, ShieldCheck, Truck, Users, Wrench, Zap } from 'lucide-react';
import { Badge, Button, Table, Td, Th } from './components/UI';
import { MOCK_CARRIER_PROFILES } from './mockData';
import { scopedModulePath } from './scopeRouter';

const workItems=[
  {domain:'DQ',title:'Annual MVR review due',count:3,severity:'warning',path:'/dq-files'},
  {domain:'Fleet',title:'Safety holds awaiting repair evidence',count:2,severity:'error',path:'/maintenance'},
  {domain:'Training',title:'Certificates awaiting verification',count:3,severity:'warning',path:'/training'},
  {domain:'FMCSA',title:'Roadside inspection needs source review',count:1,severity:'warning',path:'/dot-inspections'},
  {domain:'Recruiting',title:'Applications waiting on processor review',count:4,severity:'info',path:'/recruiting'},
];

export function MyWorkHubV7(){
  const nav=useNavigate();const location=useLocation();const [sp]=useSearchParams();const carrierId=sp.get('carrierId');const carrier=MOCK_CARRIER_PROFILES.find(c=>c.carrierId===carrierId);
  const go=(path:string)=>nav(scopedModulePath(path,carrierId||null,location.search));
  return <div className="v7-nav-page"><header className="v7-nav-hero"><div><Bell/><span><small>COMMAND · OWNED WORK</small><h1>My Work / Alerts</h1><p>One queue for the operator's actionable recruiting, DQ, fleet, training and roadside work. Carrier scope changes the data without changing this workspace.</p></span></div>{carrier&&<Badge variant="info">{carrier.dbaName}</Badge>}</header><div className="v7-work-kpis">{workItems.map(x=><button key={x.domain} onClick={()=>go(x.path)}><span>{x.domain}</span><b>{x.count}</b><small>{x.title}</small></button>)}</div><section className="v7-nav-panel"><div className="v7-nav-panel-head"><div><ClipboardCheck/><span><b>Owned work queue</b><small>Open the source workspace without losing carrier scope.</small></span></div><Badge variant="warning">{workItems.reduce((a,b)=>a+b.count,0)} OPEN</Badge></div><Table><thead><tr><Th>Domain</Th><Th>Work</Th><Th>Count</Th><Th>Scope</Th><Th>Action</Th></tr></thead><tbody>{workItems.map(x=><tr key={x.domain}><Td><b>{x.domain}</b></Td><Td>{x.title}</Td><Td><Badge variant={x.severity as any}>{x.count}</Badge></Td><Td>{carrier?.dbaName||'Portfolio / authorized carriers'}</Td><Td><Button size="sm" variant="outline" onClick={()=>go(x.path)}>Open <ChevronRight size={12}/></Button></Td></tr>)}</tbody></Table></section></div>
}

export function PermitBooksHubV7(){
  const nav=useNavigate();const [sp]=useSearchParams();const carrierId=sp.get('carrierId');const selected=carrierId?MOCK_CARRIER_PROFILES.find(c=>c.carrierId===carrierId):null;
  return <div className="v7-nav-page"><header className="v7-nav-hero"><div><FileText/><span><small>FLEET & MAINTENANCE</small><h1>Permit Books</h1><p>Select a carrier, then open its carrier-scoped permit-book roster. Permit books remain inside the locked carrier operating context.</p></span></div></header><section className="v7-nav-panel"><div className="v7-nav-panel-head"><div><Truck/><span><b>Carrier permit-book entry</b><small>Prevents cross-carrier document work.</small></span></div></div><div className="v7-carrier-cards">{MOCK_CARRIER_PROFILES.map(c=><button key={c.carrierId} className={selected?.carrierId===c.carrierId?'active':''} onClick={()=>nav(`/carrier/${c.carrierId}?tab=permits`)}><Building2/><span><b>{c.dbaName}</b><small>USDOT {c.usdotNumber} · {c.truckCount||0} units</small></span><ChevronRight/></button>)}</div></section></div>
}

export function PlatformSettingsHubV7(){
  const nav=useNavigate();
  const rows=[
    ['Users & Access','Role / carrier authorization and restricted-data access','/access',Users],
    ['Master Data','Carrier, driver, tractor, trailer, vendor and external-ID registry','/master-data',IdCard],
    ['Automation Center','Escalations, reminders and workflow triggers','/automation-center',Zap],
    ['Integrations','FMCSA, ELD, document, messaging and provider adapters','/integrations',Settings2],
    ['Compliance Rules','Requirement engine and policy controls','/compliance-engine',ShieldCheck],
    ['Audit / Compliance','Audit-ready activity and evidence review','/audit',BookOpenCheck],
  ];
  return <div className="v7-nav-page"><header className="v7-nav-hero"><div><Settings2/><span><small>ADMINISTRATION</small><h1>Platform Settings</h1><p>Administrative entry points are grouped here so operating modules stay focused on carrier work rather than platform configuration.</p></span></div></header><section className="v7-nav-panel"><div className="v7-settings-grid">{rows.map(([label,desc,path,Icon]:any)=><button key={path} onClick={()=>nav(path)}><Icon/><span><b>{label}</b><small>{desc}</small></span><ChevronRight/></button>)}</div></section><div className="v7-boundary"><AlertTriangle/><span><b>Access boundary</b><small>Navigation does not bypass authorization. Restricted D&A/SAP information remains role-gated inside the authenticated SafetyCoreV staff session.</small></span></div></div>
}
