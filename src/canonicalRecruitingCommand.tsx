import React from 'react';
import { AlertTriangle, Building2, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Badge, Button, Table, Td, Th } from './components/UI';
import { listApplicationCenterCarriers, type CarrierApplicationProfileView } from './applicationApi';
import { listHiringCommand, type HiringCommandRow } from './hiringApi';
import { canonicalApplicationRecoveryPath } from './applicationFinishGate';

export type CanonicalRecruitingCarrier = {
  id: string;
  name: string;
  profile: CarrierApplicationProfileView;
};

type SourceState = 'LOADING' | 'READY' | 'SOURCE_UNAVAILABLE';

function toCarrier(row: CarrierApplicationProfileView): CanonicalRecruitingCarrier {
  return { id: row.carrier_id, name: row.dba_name || row.legal_name, profile: row };
}

export function useCanonicalRecruitingCarriers() {
  const [items, setItems] = React.useState<CanonicalRecruitingCarrier[]>([]);
  const [state, setState] = React.useState<SourceState>('LOADING');
  const [error, setError] = React.useState('');
  const reload = React.useCallback(async () => {
    setState('LOADING');
    setError('');
    try {
      const rows = await listApplicationCenterCarriers();
      setItems(rows.map(toCarrier));
      setState('READY');
    } catch (e: any) {
      setItems([]);
      setError(e?.message || 'Canonical carrier source unavailable.');
      setState('SOURCE_UNAVAILABLE');
    }
  }, []);
  React.useEffect(() => { void reload(); }, [reload]);
  return { items, state, error, reload };
}

export function CanonicalRecruitingCommand() {
  const { carrierId: routeCarrierId = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { items: carriers, state: carrierSourceState, error: carrierError, reload: reloadCarriers } = useCanonicalRecruitingCarriers();
  const requestedCarrier = routeCarrierId || sp.get('carrierId') || '';
  const [carrierId, setCarrierId] = React.useState('');
  const [rows, setRows] = React.useState<HiringCommandRow[]>([]);
  const [sourceState, setSourceState] = React.useState<SourceState>('LOADING');
  const [sourceMessage, setSourceMessage] = React.useState('');
  const [search, setSearch] = React.useState(sp.get('search') || '');

  React.useEffect(() => {
    if (carrierSourceState !== 'READY') return;
    if (!requestedCarrier) {
      setCarrierId('');
      return;
    }
    if (carriers.some(c => c.id === requestedCarrier)) {
      setCarrierId(requestedCarrier);
      return;
    }
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('scv.carrierPortalLock') === requestedCarrier) {
      sessionStorage.removeItem('scv.carrierPortalLock');
    }
    setCarrierId('');
    setSourceMessage(`Carrier ${requestedCarrier} is not authorized by the canonical server source. Select an authorized carrier.`);
    if (routeCarrierId) {
      navigate(canonicalApplicationRecoveryPath(location.pathname, location.search), { replace: true });
    } else {
      const q = new URLSearchParams(sp);
      q.delete('carrierId'); q.delete('driverId'); q.delete('applicationId'); q.delete('hiringCycleId');
      setSp(q, { replace: true, preventScrollReset: true });
    }
  }, [carrierSourceState, carriers, requestedCarrier, routeCarrierId, navigate, location.pathname, location.search, setSp, sp]);

  const load = React.useCallback(async () => {
    if (carrierSourceState === 'SOURCE_UNAVAILABLE') {
      setRows([]);
      setSourceState('SOURCE_UNAVAILABLE');
      setSourceMessage(carrierError || 'Canonical carrier source unavailable.');
      return;
    }
    if (carrierSourceState !== 'READY') {
      setSourceState('LOADING');
      return;
    }
    const ids = carrierId ? (carriers.some(c => c.id === carrierId) ? [carrierId] : []) : carriers.map(c => c.id);
    if (!ids.length) {
      setRows([]);
      setSourceState('READY');
      return;
    }
    setSourceState('LOADING');
    const successful: HiringCommandRow[] = [];
    const failures: string[] = [];
    for (const id of ids) {
      try {
        const result = await listHiringCommand(id, 1, 250);
        successful.push(...result.items);
      } catch (e: any) {
        failures.push(`${id}: ${e?.message || 'request failed'}`);
      }
    }
    setRows(successful);
    if (failures.length === ids.length) {
      setSourceState('SOURCE_UNAVAILABLE');
      setSourceMessage(failures[0] || 'Canonical Hiring Command source unavailable.');
    } else {
      setSourceState('READY');
      if (failures.length) setSourceMessage(`Some authorized carrier scopes could not be loaded: ${failures.join(' | ')}`);
    }
  }, [carrierSourceState, carrierError, carrierId, carriers]);

  React.useEffect(() => { void load(); }, [load]);

  const selectCarrier = (id: string) => {
    const q = new URLSearchParams(sp);
    if (id) q.set('carrierId', id); else q.delete('carrierId');
    q.delete('driverId'); q.delete('applicationId'); q.delete('hiringCycleId');
    if (routeCarrierId) {
      const search = q.toString();
      navigate(`/recruiting${search ? `?${search}` : ''}`, { replace: true });
    } else {
      setSp(q, { replace: true, preventScrollReset: true });
    }
    setCarrierId(id);
  };

  const selectRow = (row: HiringCommandRow) => {
    const q = new URLSearchParams(sp);
    q.set('carrierId', row.carrier_id);
    q.set('driverId', row.driver_id);
    q.set('applicationId', row.application_id);
    q.set('hiringCycleId', row.hiring_cycle_id);
    q.set('tab', 'applications');
    setSp(q, { replace: true, preventScrollReset: true });
  };

  const visible = rows.filter(row => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [row.driver_name, row.driver_id, row.application_id, row.hiring_cycle_id, row.stage, row.current_blocker, row.next_required_action, row.recruiter, row.source]
      .filter(Boolean).join(' ').toLowerCase().includes(q);
  });
  const carrierName = (id: string) => carriers.find(c => c.id === id)?.name || id;

  return <section className="h6-command-shell" data-runtime-source="canonical-authenticated-server">
    <div className="h6-command-top"><div><ShieldCheck/><span><small>CANONICAL RECRUITING SOURCE</small><h1>Recruiting Command</h1><p>Carrier identity and hiring records are loaded only through authenticated server APIs. No fixture carrier fallback is permitted.</p></span></div><div className="h6-command-actions"><Button variant="outline" onClick={() => { void reloadCarriers(); void load(); }}><RefreshCw size={13}/> Refresh</Button></div></div>
    <div className="h6-command-toolbar">
      <label><span>Carrier</span><select value={carrierId} onChange={e => selectCarrier(e.target.value)} disabled={carrierSourceState !== 'READY'}><option value="">All assigned carriers</option>{carriers.map(c => <option key={c.id} value={c.id}>{c.name}{c.profile.applicationAddressComplete ? '' : ' — profile incomplete'}</option>)}</select></label>
      <label className="grow"><span>Search Driver / Applicant</span><div className="h6-search"><Search size={14}/><input value={search} onChange={e => { setSearch(e.target.value); const q = new URLSearchParams(sp); if (e.target.value) q.set('search', e.target.value); else q.delete('search'); setSp(q, { replace: true, preventScrollReset: true }); }} placeholder="Name, Driver ID, Application ID, blocker, recruiter…"/></div></label>
      <div className="h6-source-state"><span>SOURCE</span><Badge variant={sourceState === 'READY' ? 'success' : sourceState === 'LOADING' ? 'info' : 'error'}>{sourceState}</Badge></div>
    </div>
    {sourceMessage && <div className="p4h-notice"><AlertTriangle size={14}/><span>{sourceMessage}</span></div>}
    {carrierSourceState === 'LOADING' && <div className="h6-source-unavailable"><RefreshCw/><b>Loading authorized carriers…</b><span>Waiting for the authenticated canonical carrier source.</span></div>}
    {carrierSourceState === 'SOURCE_UNAVAILABLE' && <div className="h6-source-unavailable"><AlertTriangle/><b>Canonical carrier source unavailable.</b><span>{carrierError || 'No fixture/local carrier records are substituted.'}</span></div>}
    {carrierSourceState === 'READY' && <div className="h6-ledger-scroll"><Table><thead><tr><Th>Applicant / Driver</Th><Th>Carrier</Th><Th>Stage</Th><Th>Application</Th><Th>Current Blocker / Next Required Action</Th><Th>Open</Th></tr></thead><tbody>{visible.map(row => <tr key={row.hiring_cycle_id} onClick={() => selectRow(row)}><Td><b>{row.driver_name}</b><small>{row.driver_id} · {row.application_id}</small></Td><Td>{carrierName(row.carrier_id)}</Td><Td><Badge variant="info">{row.stage.replaceAll('_', ' ')}</Badge></Td><Td><b>{row.application_percent}%</b><small>{row.application_status}</small></Td><Td><b>{row.current_blocker || 'No current blocker'}</b><small>{row.next_required_action}</small></Td><Td><Button size="sm" onClick={e => { e.stopPropagation(); selectRow(row); }}>Open</Button></Td></tr>)}</tbody></Table>
      {sourceState === 'READY' && !visible.length && <div className="h6-source-unavailable"><Users/><b>No hiring cycles match the current filters.</b><span>The canonical source returned zero matching hiring records. This is a normal empty state, not SOURCE_UNAVAILABLE.</span></div>}
      {sourceState === 'SOURCE_UNAVAILABLE' && <div className="h6-source-unavailable"><AlertTriangle/><b>Canonical Hiring Command source unavailable.</b><span>{sourceMessage || 'No fixture/local records are substituted.'}</span></div>}
    </div>}
    {carriers.length > 0 && <div className="r7-source-boundary"><Building2 size={13}/><b>Authorized carrier source:</b> {carriers.map(c => `${c.name} (${c.id})`).join(' · ')}</div>}
  </section>;
}
