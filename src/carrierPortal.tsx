import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Building2, CheckCircle2, CircleDot, Flame, LockKeyhole, ShieldAlert, ShieldCheck, TrafficCone, XCircle } from 'lucide-react';
import { Badge } from './components/UI';

export type Severity='OK'|'INFO'|'WATCH'|'WARNING'|'CRITICAL'|'FIRE';

export function severityFor(value:string|number):Severity{
  if(typeof value==='number') return value===100?'OK':value>=95?'INFO':value>=85?'WATCH':value>=70?'WARNING':'CRITICAL';
  const s=String(value).toUpperCase();
  if(/FIRE|EMERGENCY|OOS|OUT OF SERVICE|CRITICAL|EXPIRED|DISQUALIFIED|BLOCK/.test(s))return /FIRE|EMERGENCY/.test(s)?'FIRE':'CRITICAL';
  if(/WARNING|OVERDUE|HOLD|FAIL/.test(s))return 'WARNING';
  if(/WATCH|REVIEW|PENDING|DUE|CONDITIONAL/.test(s))return 'WATCH';
  if(/READY|CURRENT|PASS|COMPLETE|APPROVED|ACTIVE|CLEAR|CLEAN/.test(s))return 'OK';
  return 'INFO';
}

export function SeveritySignal({state,label}:{state:Severity|string;label?:string}){
  const sev=(['OK','INFO','WATCH','WARNING','CRITICAL','FIRE'].includes(state)?state:severityFor(state)) as Severity;
  const Icon=sev==='FIRE'?Flame:sev==='CRITICAL'?XCircle:sev==='WARNING'?ShieldAlert:sev==='WATCH'?AlertTriangle:sev==='OK'?CheckCircle2:CircleDot;
  return <span className={`r5-signal ${sev.toLowerCase()}`} title={label||sev}><Icon/>{label&&<b>{label}</b>}</span>;
}

export function CarrierPortalLockBar({carrierName,usdot,tab}:{carrierName:string;usdot:string;tab:string}){
  const nav=useNavigate();
  return <div className="r5-carrier-lockbar">
    <div className="r5-lock-id"><LockKeyhole/><span><small>LOCKED CARRIER PORTAL</small><b>{carrierName}</b><em>USDOT {usdot}</em></span></div>
    <div className="r5-lock-state"><ShieldCheck/><span><b>Single-carrier operating mode</b><small>Recruiting, drivers, DQ, training, fleet, maintenance and compliance remain locked to this carrier.</small></span></div>
    <div className="r5-lock-tab"><small>CURRENT MODULE</small><b>{tab.replace(/-/g,' ')}</b></div>
    <button onClick={()=>{sessionStorage.removeItem('scv.carrierPortalLock');nav('/companies')}}><Building2/> Exit Carrier Portal</button>
  </div>;
}
