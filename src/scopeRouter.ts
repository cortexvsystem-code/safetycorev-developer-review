export const GLOBAL_TO_CARRIER_TAB: Record<string,string> = {
  '/carrier-command':'command',
  '/drivers':'drivers',
  '/trucks':'trucks',
  '/trailers':'trailers',
  '/maintenance':'maintenance',
  '/dvir-defects':'maintenance',
  '/permit-books':'permits',
  '/dot-inspections':'fmcsa',
  '/accidents':'accidents',
  '/dq-files':'dq',
  '/recruiting':'applications',
  '/applications':'applications',
  '/training':'training',
  '/drug-alcohol':'da',
  '/sap-rtd':'da',
  '/corrective-actions':'cap',
  '/reports':'reports',
  '/documents':'documents',
  '/hos-eld':'hos',
  '/voe':'voe',
  '/retention':'retention',
  '/driver-performance':'performance',
  '/matrix':'matrix',
};

export const CARRIER_TAB_TO_GLOBAL: Record<string,string> = {
  command:'/carrier-command', drivers:'/drivers', trucks:'/trucks', trailers:'/trailers',
  maintenance:'/maintenance', fmcsa:'/dot-inspections', accidents:'/accidents', dq:'/dq-files',
  applications:'/recruiting', training:'/training', da:'/drug-alcohol', cap:'/corrective-actions',
  reports:'/reports', documents:'/documents', hos:'/hos-eld', voe:'/voe', retention:'/retention',
  performance:'/driver-performance', matrix:'/matrix', permits:'/permit-books'
};

const MASTER_CONTEXT_KEYS = [
  'driverId','applicationId','hiringCycleId','stage','q','search','source','sort','focus','selected','queueScroll','origin','returnTo'
] as const;

export function withCarrierQuery(path:string, carrierId:string|null){
  const [base,query=''] = path.split('?');
  const sp = new URLSearchParams(query);
  if(carrierId) sp.set('carrierId',carrierId); else sp.delete('carrierId');
  const q=sp.toString();
  return `${base}${q?`?${q}`:''}`;
}

/**
 * SAFE-STEP 06 UX-01 Correction-02:
 * Carrier-scoped routine navigation stays inside the persistent Driver/Application Master.
 * Existing canonical Driver/Application/Hiring Cycle/filter/search context is carried forward.
 */
export function scopedModulePath(targetPath:string, carrierId?:string|null, currentSearch=''){
  const [targetBase,targetQuery=''] = targetPath.split('?');
  const tab = GLOBAL_TO_CARRIER_TAB[targetBase];
  if(!carrierId || !tab) return withCarrierQuery(targetPath, carrierId || null);

  const current = new URLSearchParams(currentSearch.startsWith('?')?currentSearch.slice(1):currentSearch);
  const target = new URLSearchParams(targetQuery);
  const next = new URLSearchParams();
  next.set('tab',tab);
  for(const key of MASTER_CONTEXT_KEYS){
    const value=target.get(key) ?? current.get(key);
    if(value) next.set(key,value);
  }
  for(const [key,value] of target.entries()) if(key!=='carrierId'&&key!=='tab'&&!next.has(key)) next.set(key,value);
  return `/carrier/${encodeURIComponent(carrierId)}?${next.toString()}`;
}

/** Carrier changes preserve the active master tab and selected canonical IDs where possible. */
export function carrierSwitchPath(pathname:string, search:string, nextCarrierId:string|null){
  const sp=new URLSearchParams(search);
  const portalMatch=pathname.match(/^\/carrier-portal\/([^/]+)/);
  const carrierMode=pathname.match(/^\/(?:carrier|carriers)\/([^/]+)$/);
  if(portalMatch||carrierMode){
    const tab=sp.get('tab')||'applications';
    if(nextCarrierId){
      const next=new URLSearchParams(sp);next.set('tab',tab);
      // canonical selected-record identity is carrier-bound; clear it on carrier switch.
      for(const key of ['driverId','applicationId','hiringCycleId','selected']) next.delete(key);
      return `/carrier/${encodeURIComponent(nextCarrierId)}?${next.toString()}`;
    }
    return withCarrierQuery(CARRIER_TAB_TO_GLOBAL[tab]||'/carrier-command', null);
  }

  if(nextCarrierId) sp.set('carrierId',nextCarrierId); else sp.delete('carrierId');
  const q=sp.toString();
  return `${pathname}${q?`?${q}`:''}`;
}
