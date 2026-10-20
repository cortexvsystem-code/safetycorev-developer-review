import React, { ReactNode, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db, auth } from './lib/firebase';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area, PieChart, Pie, Cell, LineChart, Line 
} from 'recharts';
import { 
  Users, 
  ShieldAlert, 
  Shield,
  TrendingUp, 
  Filter, 
  Download, 
  Info,
  ArrowUpRight,
  Database,
  Zap,
  Layers,
  Settings,
  Activity,
  Cpu,
  Search,
  Lock, Gauge, Building2, CalendarDays, FileSpreadsheet, Presentation, FileText,
  CircleDollarSign, ClipboardList, MapPinned, Target, AlertTriangle, CheckCircle2,
  ChevronDown, Maximize2, ExternalLink, SlidersHorizontal, Eye, BrainCircuit, Route, FilePieChart, PlusCircle
} from 'lucide-react';
import { useAppContext } from './context';
import { 
  MOCK_CARRIER_PROFILES, 
  MOCK_TENANTS, 
  MOCK_DOCUMENTS, 
  MOCK_TASKS, 
  MOCK_AUDITS, 
  MOCK_MODULES,
  MOCK_REGULATORY_CONNECTIONS,
  MOCK_DRIVERS
} from './mockData';
import { Card, Badge, Label, DataValue, Table, Th, Td, Button, cn } from './components/UI';
import { 
  RegulatoryConnection,
  Driver,
  CarrierProfile
} from './types';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';

// --- Components ---

function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="enterprise-page-header">
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="w-1 h-4 bg-cyan-500 rounded-full" />
          <h2 className="text-[17px] font-semibold text-slate-950 tracking-tight leading-none truncate">{title}</h2>
        </div>
        <p className="text-[10px] text-slate-500 max-w-4xl truncate">{description}</p>
      </div>
      <div className="flex gap-1.5 items-center shrink-0">{actions}</div>
    </div>
  );
}

const STAT_DATA = [
  { name: 'Mon', value: 40 },
  { name: 'Tue', value: 30 },
  { name: 'Wed', value: 65 },
  { name: 'Thu', value: 45 },
  { name: 'Fri', value: 90 },
  { name: 'Sat', value: 20 },
  { name: 'Sun', value: 15 },
];

function KPI({ label, value, trend, sub, onClick, tone = 'neutral' }: { label: string; value: string | number; trend?: string; sub?: string; onClick?: () => void; tone?: 'neutral'|'good'|'warn'|'bad'|'info' }) {
  const toneClass = tone === 'good' ? 'metric-good' : tone === 'warn' ? 'metric-warn' : tone === 'bad' ? 'metric-bad' : tone === 'info' ? 'metric-info' : '';
  return (
    <button onClick={onClick} className={cn("enterprise-metric-tile group", toneClass)}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <Label className="text-[8px] truncate">{label}</Label>
        {trend && <span className="text-[8px] font-bold text-emerald-700 whitespace-nowrap">{trend}</span>}
      </div>
      <div className="flex items-end gap-2 min-w-0 mt-1">
        <p className="text-[18px] font-semibold tracking-tight tabular-nums leading-none text-slate-950">{value}</p>
        {sub && <p className="text-[8px] text-slate-400 truncate pb-px">{sub}</p>}
      </div>
    </button>
  );
}


function openWorkspace(path: string, name: string) {
  window.open(path, name, 'popup=yes,width=1440,height=900,resizable=yes,scrollbars=yes');
}

const HEALTH_SPLIT = [
  { name: 'Ready', value: 68, color: '#10b981' },
  { name: 'Watch', value: 19, color: '#f59e0b' },
  { name: 'Critical', value: 8, color: '#ef4444' },
  { name: 'Source Gaps', value: 5, color: '#94a3b8' },
];

const RISK_TREND = [
  { name: 'Jan', safety: 78, dq: 82, maintenance: 76 },
  { name: 'Feb', safety: 81, dq: 84, maintenance: 78 },
  { name: 'Mar', safety: 80, dq: 87, maintenance: 74 },
  { name: 'Apr', safety: 84, dq: 89, maintenance: 80 },
  { name: 'May', safety: 88, dq: 91, maintenance: 83 },
  { name: 'Jun', safety: 86, dq: 93, maintenance: 85 },
];

const RETENTION_PERIODS = [
  { period: 'Last 30 Days', hires: 14, quits: 5, terminations: 2, active: 9, retention: 82, miles: '312k', loads: 226, revenue: '$684k', cost: '$91k', risk: 'WATCH' },
  { period: 'Month to Date', hires: 10, quits: 3, terminations: 1, active: 7, retention: 86, miles: '228k', loads: 171, revenue: '$514k', cost: '$68k', risk: 'STABLE' },
  { period: 'Quarter to Date', hires: 37, quits: 12, terminations: 5, active: 24, retention: 79, miles: '1.02m', loads: 742, revenue: '$2.31m', cost: '$278k', risk: 'WATCH' },
  { period: 'Year to Date', hires: 116, quits: 34, terminations: 18, active: 81, retention: 76, miles: '3.84m', loads: 2810, revenue: '$8.72m', cost: '$1.04m', risk: 'WATCH' },
  { period: 'Last Year YTD', hires: 124, quits: 49, terminations: 20, active: 73, retention: 68, miles: '3.55m', loads: 2634, revenue: '$7.95m', cost: '$1.18m', risk: 'BASELINE' },
  { period: 'Last Year Total', hires: 211, quits: 83, terminations: 31, active: 126, retention: 65, miles: '6.88m', loads: 5107, revenue: '$15.6m', cost: '$2.12m', risk: 'BASELINE' },
];

// --- Pages ---

export function ExecutiveCommandCenter() {
  const { setSelectedItem, setActiveCarrier, setActiveTenant } = useAppContext();
  const navigate = useNavigate();
  const selectMetric = (label: string, value: string, formula: string, rootCause: string, action: string) => setSelectedItem({
    kind: 'KPI', label, value, formula, rootCause, action, source: 'MOCK', sourceConfidence: 94,
    includedRecords: 'All authorized carrier records in current global scope', excludedRecords: 'Records with unresolved tenant/carrier mapping'
  });
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="enterprise-page">
      <PageHeader
        title="SafetyCoreV Executive Command Center"
        description="Global FMCSA safety, compliance, workforce and evidence intelligence across every authorized carrier."
        actions={<>
          <Button size="sm" variant="outline" onClick={() => navigate('/tenants')} className="gap-1.5"><Building2 size={12}/> Companies / Carriers</Button>
          <Button size="sm" variant="outline" onClick={() => navigate('/reports')} className="gap-1.5"><FilePieChart size={12}/> Executive Report</Button>
          <Button size="sm" onClick={() => openWorkspace('/', 'SafetyCoreV_Command_2')} className="gap-1.5"><Maximize2 size={12}/> Monitor 2</Button>
        </>}
      />

      <div className="enterprise-scope-strip">
        <div className="scope-chip scope-chip-active">Mode: All Carriers</div>
        <div className="scope-chip">30–50 Carrier Capacity</div>
        <div className="scope-chip">Date: Rolling 90D</div>
        <div className="scope-chip">Source: Mixed / API Ready</div>
        <div className="scope-chip">Confidence: 94%</div>
        <div className="ml-auto flex gap-1.5"><Button size="sm" variant="ghost">Saved View ▾</Button><Button size="sm" variant="ghost">Filters</Button></div>
      </div>

      <div className="enterprise-metric-rail">
        <KPI label="Enterprise Compliance" value="91.4%" trend="+2.8" sub="weighted all carriers" tone="good" onClick={() => selectMetric('Enterprise Compliance','91.4%','weighted verified controls / eligible controls','DQ expiration and maintenance proof gaps','Open carrier weakness drilldown')} />
        <KPI label="Carriers High Risk" value="7" sub="of 42 active" tone="bad" onClick={() => selectMetric('Carriers High Risk','7','carriers exceeding configured risk threshold','HOS + maintenance + DQ source gaps','Open Matrix Intelligence')} />
        <KPI label="DQ Ready" value="88.7%" trend="+1.6" sub="4,802 drivers" tone="info" onClick={() => navigate('/drivers')} />
        <KPI label="Open Corrective Actions" value="82" sub="11 overdue" tone="warn" onClick={() => navigate('/workflow')} />
        <KPI label="Evidence Confidence" value="94.8%" sub="source-linked" tone="good" onClick={() => navigate('/audit')} />
        <KPI label="Retention Truth" value="76%" trend="+8 YoY" sub="90-day cohort" tone="info" onClick={() => navigate('/retention')} />
        <KPI label="API / Sync Health" value="97.6%" sub="ELD + FMCSA ready" tone="good" onClick={() => navigate('/integrations')} />
      </div>

      <div className="grid grid-cols-12 gap-3 min-h-0">
        <Card className="col-span-7 enterprise-panel">
          <div className="enterprise-panel-header">
            <div><Label>Fleet Safety Posture</Label><p className="panel-subtitle">Cross-carrier trend — click chart or metric to investigate source records.</p></div>
            <div className="flex gap-1"><Badge variant="success">LIVE MODEL READY</Badge><Badge variant="neutral">ALL CARRIERS</Badge></div>
          </div>
          <div className="h-[210px] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={RISK_TREND} onClick={() => selectMetric('Safety Posture Trend','86','monthly normalized safety controls','SE terminal documentation drift','Compare affected carriers and launch corrective action')}>
                <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="#e8eef5" />
                <XAxis dataKey="name" fontSize={9} tickLine={false} axisLine={false} />
                <YAxis domain={[60,100]} fontSize={9} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{fontSize:10,border:'1px solid #dbe4ee',borderRadius:6}} />
                <Line type="monotone" dataKey="safety" stroke="#0f4c81" strokeWidth={2} dot={false}/>
                <Line type="monotone" dataKey="dq" stroke="#0ea5a4" strokeWidth={1.5} dot={false}/>
                <Line type="monotone" dataKey="maintenance" stroke="#f59e0b" strokeWidth={1.5} dot={false}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="col-span-2 enterprise-panel">
          <div className="enterprise-panel-header"><Label>Portfolio Health</Label></div>
          <div className="h-[170px] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={HEALTH_SPLIT} dataKey="value" nameKey="name" innerRadius={44} outerRadius={62} paddingAngle={2} onClick={(_,i) => setSelectedItem({kind:'KPI',label:HEALTH_SPLIT[i]?.name || 'Portfolio Health',value:HEALTH_SPLIT[i]?.value,formula:'carrier portfolio classification',rootCause:'click carrier list for source records',action:'Open carrier scope',sourceConfidence:95})}>{HEALTH_SPLIT.map(x => <Cell key={x.name} fill={x.color}/>)}</Pie></PieChart>
            </ResponsiveContainer>
          </div>
          <div className="px-3 pb-3 grid grid-cols-2 gap-x-2 gap-y-1 text-[9px]">{HEALTH_SPLIT.map(x=><div key={x.name} className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{background:x.color}}/><span className="text-slate-500">{x.name}</span><b className="ml-auto">{x.value}%</b></div>)}</div>
        </Card>

        <Card className="col-span-3 enterprise-panel">
          <div className="enterprise-panel-header"><div><Label>Management Attention</Label><p className="panel-subtitle">Highest-value actions now</p></div><Button size="sm" variant="ghost" onClick={() => navigate('/workflow')}>Open Queue</Button></div>
          <div className="divide-y divide-slate-100">
            {MOCK_TASKS.slice(0,5).map((task,i)=><button key={task.taskId} onClick={()=>setSelectedItem(task)} onDoubleClick={()=>openWorkspace('/workflow',`Task_${task.taskId}`)} className="w-full px-3 py-2 text-left hover:bg-slate-50 flex gap-2 items-start">
              <span className={cn('priority-dot mt-1', i===0?'bg-red-500':i<3?'bg-amber-500':'bg-blue-500')}/>
              <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><span className="text-[10px] font-semibold truncate">{task.title}</span><span className="text-[8px] text-slate-400 whitespace-nowrap">{task.dueDate}</span></div><p className="text-[8px] text-slate-400 truncate">{task.carrierId} · {task.status.replaceAll('_',' ')}</p></div>
            </button>)}
          </div>
        </Card>

        <Card className="col-span-8 enterprise-panel">
          <div className="enterprise-panel-header"><div><Label>Carrier Command Ranking</Label><p className="panel-subtitle">Global view — single click inspect, double click opens separate carrier workspace.</p></div><Button size="sm" variant="ghost" onClick={()=>navigate('/tenants')}>View All</Button></div>
          <Table>
            <thead><tr><Th>Carrier</Th><Th>USDOT / MC</Th><Th>Drivers</Th><Th>Trucks</Th><Th>Compliance</Th><Th>DQ</Th><Th>Open Risk</Th><Th>Source</Th></tr></thead>
            <tbody>{MOCK_CARRIER_PROFILES.slice(0,7).map((c,i)=><tr key={c.carrierId} className="enterprise-row" onClick={()=>setSelectedItem(c)} onDoubleClick={()=>{setActiveCarrier(c);navigate('/tenants');openWorkspace('/tenants',`Carrier_${c.carrierId}`)}}>
              <Td><div className="font-semibold text-slate-900">{c.dbaName}</div><div className="text-[8px] text-slate-400">{c.legalName}</div></Td>
              <Td className="font-mono text-[9px]">{c.usdotNumber} / {c.mcNumber}</Td><Td>{c.driverCount}</Td><Td>{c.truckCount}</Td>
              <Td><Badge variant={c.complianceStatus==='SATISFACTORY'?'success':c.complianceStatus==='CONDITIONAL'?'warning':'error'}>{c.complianceStatus}</Badge></Td>
              <Td><DataValue>{[94,88,91,79,96,84,89][i%7]}%</DataValue></Td><Td><DataValue className={i<2?'text-red-600':'text-slate-700'}>{[14,11,8,7,5,4,3][i%7]}</DataValue></Td><Td><Badge variant="info">{c.sourceConfidence}%</Badge></Td>
            </tr>)}</tbody>
          </Table>
        </Card>

        <Card className="col-span-4 enterprise-panel">
          <div className="enterprise-panel-header"><div><Label>Root-Cause Radar</Label><p className="panel-subtitle">Signals prioritized by operational impact</p></div><BrainCircuit size={15} className="text-cyan-600"/></div>
          <div className="p-2 grid gap-1.5">
            {[['HOS pre-planning exposure','7 carriers','High','ELD + manager notes'],['Maintenance evidence latency','11 units','High','Inspection + repair proof'],['30-day retention drop','3 terminals','Watch','Recruiting + HR + ELD miles'],['DQ expiration cluster','23 drivers','Urgent','CDL/Med/MVR'],['Seasonal coverage risk','2 regions','Watch','PTO + load history']].map(([a,b,c,d])=><button key={a} onClick={()=>setSelectedItem({kind:'KPI',label:a,value:b,formula:'cross-source risk signal',rootCause:d,action:'Open affected records and corrective action',sourceConfidence:91})} className="root-cause-row"><div><p className="text-[10px] font-semibold">{a}</p><p className="text-[8px] text-slate-400">Source: {d}</p></div><div className="text-right"><b className="text-[10px]">{b}</b><p className={cn('text-[8px] font-bold',c==='Urgent'||c==='High'?'text-red-600':'text-amber-600')}>{c}</p></div></button>)}
          </div>
        </Card>
      </div>
    </motion.div>
  );
}

export function TenantCarrierManager() {
  const { activeTenant, setActiveTenant, activeCarrier, setActiveCarrier, setSelectedItem } = useAppContext();
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <PageHeader 
        title="Tenant & Carrier Management" 
        description="Master control for multi-tenant isolation and carrier profiles assigned to specific internal consultants."
        actions={<Button size="sm">Provision New Account</Button>}
      />

      <div className="space-y-6">
        <div>
          <Label className="block mb-2">1. Client Tenants (Accounts)</Label>
          <div className="grid grid-cols-4 gap-3">
            {MOCK_TENANTS.map(tenant => (
              <Card 
                key={tenant.tenantId} 
                className={cn(
                  "p-3 cursor-pointer transition-all border-2",
                  activeTenant?.tenantId === tenant.tenantId ? "border-slate-900 bg-white" : "border-transparent bg-white hover:border-slate-200"
                )}
                onClick={() => { setActiveTenant(tenant); setSelectedItem(tenant); }}
              >
                <div className="flex justify-between items-start mb-1">
                  <h4 className="text-[11px] font-bold truncate pr-1">{tenant.tenantName}</h4>
                  <Badge variant={tenant.status === 'ACTIVE' ? 'success' : 'error'} className="scale-[0.8] origin-right">{tenant.status}</Badge>
                </div>
                <div className="flex justify-between text-[9px] mt-2">
                  <span className="text-slate-400 font-bold">TYPE</span>
                  <span className="font-bold text-slate-600">{tenant.tenantType}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {activeTenant && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>2. Carriers within {activeTenant.tenantName}</Label>
              <Badge variant="neutral" className="text-[9px]">Scope: Isolated Data</Badge>
            </div>
            <Card>
              <Table>
                <thead>
                  <tr>
                    <Th>Carrier Profile</Th>
                    <Th>DOT / MC</Th>
                    <Th>Metrics</Th>
                    <Th>Safety Rating</Th>
                    <Th>Last Data Review</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </thead>
                <tbody>
                  {MOCK_CARRIER_PROFILES.filter(c => c.tenantId === activeTenant.tenantId).map(carrier => (
                    <tr 
                      key={carrier.carrierId} 
                      className={cn(
                        "hover:bg-slate-50 cursor-pointer transition-colors",
                        activeCarrier?.carrierId === carrier.carrierId ? "bg-slate-50" : ""
                      )}
                      onClick={() => { setActiveCarrier(carrier); setSelectedItem(carrier); }}
                    >
                      <Td className="font-bold text-slate-900">
                        <div className="flex flex-col">
                          <span>{carrier.legalName}</span>
                          <span className="text-[9px] text-slate-400 font-normal">Consultant: {carrier.assignedConsultantId || 'Unassigned'}</span>
                        </div>
                      </Td>
                      <Td>
                        <div className="flex flex-col">
                          <DataValue>DOT {carrier.usdotNumber}</DataValue>
                          <DataValue className="text-slate-400">{carrier.mcNumber}</DataValue>
                        </div>
                      </Td>
                      <Td>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 max-w-[120px]">
                           <span className="text-[9px] text-slate-400">DRIVERS:</span>
                           <DataValue>{carrier.driverCount}</DataValue>
                           <span className="text-[9px] text-slate-400">TRUCKS:</span>
                           <DataValue>{carrier.truckCount}</DataValue>
                        </div>
                      </Td>
                      <Td>
                        <Badge variant={carrier.complianceStatus === 'SATISFACTORY' ? 'success' : 'warning'} className="scale-90 origin-left">
                          {carrier.complianceStatus}
                        </Badge>
                      </Td>
                      <Td className="text-[10px] font-mono tabular-nums">
                        {typeof carrier.updatedAt === 'string' ? carrier.updatedAt.split('T')[0] : 'N/A'}
                      </Td>
                      <Td className="text-right">
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0"><ArrowUpRight size={12} /></Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function AccessControl() {
  return (
    <div>
      <PageHeader title="Identity & Access Governance" description={`RBAC matrix for Consulting Team and Carrier Staff. Coverage: ${MOCK_MODULES.length} modules mapped.`} />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 p-4">
          <Label className="block mb-4">Permission Matrix (Mock Visualization)</Label>
          <Table className="border border-slate-100">
            <thead>
              <tr>
                <Th className="bg-slate-50 w-48">Feature / Module</Th>
                <Th className="text-center">Platform Owner</Th>
                <Th className="text-center">Consultant</Th>
                <Th className="text-center">Carrier Admin</Th>
                <Th className="text-center">Carrier Staff</Th>
              </tr>
            </thead>
            <tbody>
              {[
                { feature: 'View All Carriers', p: 'Y', c: 'Y', ca: 'N', cs: 'N' },
                { feature: 'Manage Billing', p: 'Y', c: 'N', ca: 'N', cs: 'N' },
                { feature: 'Audit Logs', p: 'Y', c: 'Y', ca: 'Y', cs: 'N' },
                { feature: 'Document Approval', p: 'N', c: 'Y', ca: 'Y', cs: 'N' },
                { feature: 'Data Extraction', p: 'Y', c: 'Y', ca: 'N', cs: 'N' },
              ].map((row, i) => (
                <tr key={i}>
                  <Td className="font-bold text-slate-700 bg-slate-50/20">{row.feature}</Td>
                  <Td className="text-center"><Badge variant={row.p === 'Y' ? 'success' : 'neutral'}>{row.p}</Badge></Td>
                  <Td className="text-center"><Badge variant={row.c === 'Y' ? 'success' : 'neutral'}>{row.c}</Badge></Td>
                  <Td className="text-center"><Badge variant={row.ca === 'Y' ? 'success' : 'neutral'}>{row.ca}</Badge></Td>
                  <Td className="text-center"><Badge variant={row.cs === 'Y' ? 'success' : 'neutral'}>{row.cs}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-sm">
             <div className="flex gap-2">
                <ShieldAlert size={14} className="text-blue-500 shrink-0 mt-0.5" />
                <p className="text-[10px] text-blue-700 leading-relaxed">
                   <strong>Governance Note:</strong> This matrix is a frontend simulation. Permissions are enforced server-side via custom JWT claims. API keys and sensitive auth logic are handled via the secure backend infrastructure.
                </p>
             </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function AuditVault() {
  const { setSelectedItem } = useAppContext();
  return (
    <div>
      <PageHeader title="Compliance Audit Vault" description={`Immutable chronological integrity record. Audit coverage: 100% of ${MOCK_MODULES.length} registered modules.`} />
      <Card>
        <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <Label>System Event Log</Label>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" className="h-7 text-[10px] gap-1">
              <Filter size={12} /> Filter Scope
            </Button>
            <Button variant="secondary" size="sm" className="h-7 text-[10px]">Sync Feed</Button>
          </div>
        </div>
        <Table>
          <thead>
            <tr>
              <Th>Log Timestamp</Th>
              <Th>Principal</Th>
              <Th>Action Taken</Th>
              <Th>Target Entity</Th>
              <Th>Integrity Status</Th>
            </tr>
          </thead>
          <tbody>
            {MOCK_AUDITS.map(log => (
              <tr key={log.auditLogId} className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => setSelectedItem(log)}>
                <Td className="font-mono text-[10px] tabular-nums text-slate-400">{log.timestamp}</Td>
                <Td className="text-[11px] font-bold">{log.userId}</Td>
                <Td><Badge variant="neutral" className="scale-90 origin-left">{log.action}</Badge></Td>
                <Td>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold">{log.entityType}</span>
                    <DataValue className="text-[9px] text-slate-400">{log.entityId}</DataValue>
                  </div>
                </Td>
                <Td><Badge variant="success" className="scale-90 origin-left">VERIFIED_BLOCK</Badge></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

export function ResponsibilityWorkflow() {
  const { setSelectedItem } = useAppContext();
  return (
    <div>
      <PageHeader title="Responsibility Workflow" description="Corrective action lifecycle and task ownership tracking for carrier safety compliance." />
      <div className="grid grid-cols-4 gap-3 mb-4">
        <KPI label="Open Tasks" value="12" sub="Pending Review" />
        <KPI label="Avg resolution" value="4.2d" sub="Last 30 Days" />
        <KPI label="Escalated" value="2" sub="Critical Attention" />
        <KPI label="Completed" value="156" sub="FY2026 To Date" />
      </div>
      <Card>
        <Table>
          <thead>
            <tr>
              <Th>Lvl</Th>
              <Th>Carrier / Business Unit</Th>
              <Th>Responsibility / Corrective Action</Th>
              <Th>Lifecycle Status</Th>
              <Th>Deadline</Th>
              <Th>Assigned Lead</Th>
            </tr>
          </thead>
          <tbody>
            {MOCK_TASKS.map(task => (
              <tr key={task.taskId} className="hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => setSelectedItem(task)}>
                <Td><Badge variant={task.priority === 'CRITICAL' ? 'error' : 'warning'} className="scale-90 origin-left">{task.priority}</Badge></Td>
                <Td className="text-[11px] font-bold">{task.carrierId}</Td>
                <Td>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold">{task.title}</span>
                    <span className="text-[9px] text-slate-400 truncate max-w-xs">{task.description}</span>
                  </div>
                </Td>
                <Td><Badge variant="neutral" className="scale-90 origin-left">{task.status}</Badge></Td>
                <Td className="text-[10px] font-mono tabular-nums">{task.dueDate}</Td>
                <Td className="text-[10px] font-bold">{task.ownerId}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

export function DocumentVault() {
  const { setSelectedItem } = useAppContext();
  return (
    <div>
      <PageHeader title="Compliance Document Vault" description="Optical intelligence and metadata-linked records for driver and asset compliance." />
      <Card>
        <Table>
          <thead>
            <tr>
              <Th>Document Subject</Th>
              <Th>Compliance Class</Th>
              <Th>Verification Status</Th>
              <Th>Source Engine</Th>
              <Th>AI Confidence</Th>
              <Th>Last Data Sync</Th>
            </tr>
          </thead>
          <tbody>
            {MOCK_DOCUMENTS.map(doc => (
              <tr key={doc.documentId} className="hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => setSelectedItem(doc)}>
                <Td className="flex flex-col">
                   <span className="text-[11px] font-bold text-slate-900">{doc.title}</span>
                   <span className="text-[9px] text-slate-400">UID: {doc.documentId}</span>
                </Td>
                <Td className="font-bold text-[10px] text-slate-600">{doc.type}</Td>
                <Td><Badge variant={doc.status === 'VERIFIED' ? 'success' : 'warning'} className="scale-90 origin-left">{doc.status}</Badge></Td>
                <Td className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{doc.source}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-1 bg-slate-100 rounded-full overflow-hidden shrink-0">
                      <div className="h-full bg-slate-900" style={{ width: `${doc.confidence}%` }} />
                    </div>
                    <DataValue className="text-[9px]">{doc.confidence}%</DataValue>
                  </div>
                </Td>
                <Td className="text-[10px] font-mono tabular-nums">{doc.lastActionDate}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

export function MatrixIntelligencePlaceholder() {
  const { setSelectedItem } = useAppContext();
  const [mode,setMode] = React.useState('Weakness Matrix');
  const risks = [
    ['ABC Logistics','HOS Pre-Planning','ELD + dispatch notes','High','14h clock / parking gap','Review trip planning','92%'],
    ['Delta Freight','Seasonal Staffing','PTO + load history','Watch','Seat coverage','Confirm holiday coverage','78%'],
    ['Bravo Express','Maintenance Proof','DVIR + repair vault','High','Audit readiness','Request repair proof','96%'],
    ['Northline LLC','Recruiting Promise','Exit notes + campaign','Watch','New-hire churn','Review promise vs actual','84%'],
    ['Rio Carrier','DQ Document Control','DQ vault + OCR','High','Driver qualification','Launch missing-doc campaign','98%'],
  ];
  return <div className="enterprise-page">
    <PageHeader title="Carrier Intelligence Command Center" description="Cross-carrier weakness, root cause, evidence, corrective-action and executive report intelligence." actions={<><Button size="sm" variant="outline"><SlidersHorizontal size={12}/> Filters</Button><Button size="sm" variant="outline"><Presentation size={12}/> Board Report</Button><Button size="sm" onClick={()=>openWorkspace('/matrix','Matrix_Intelligence_Monitor_2')}><Maximize2 size={12}/> Monitor 2</Button></>}/>
    <div className="enterprise-scope-strip"><div className="scope-chip scope-chip-active">All Carriers</div><div className="scope-chip">Last 90 Days</div><div className="scope-chip">Risk: All</div><div className="scope-chip">Confidence ≥ 75%</div><div className="scope-chip">Saved: Executive Risk</div></div>
    <div className="enterprise-mode-rail">{['Executive Overview','Weakness Matrix','Corrective Actions','Risk Heatmap','Evidence / Source','Report Studio'].map(x=><button key={x} className={cn('mode-tab',mode===x&&'mode-tab-active')} onClick={()=>setMode(x)}>{x}</button>)}</div>
    <div className="enterprise-metric-rail mb-2"><KPI label="Carrier Risk Score" value="74" sub="High Watch" tone="warn"/><KPI label="Open Corrective" value="19" sub="7 urgent" tone="bad"/><KPI label="Data Confidence" value="91%" sub="source linked" tone="good"/><KPI label="Missing Data" value="43" sub="source gaps" tone="warn"/><KPI label="Report Readiness" value="86%" sub="board ready" tone="info"/></div>
    <div className="grid grid-cols-12 gap-2 min-h-0">
      <Card className="col-span-3 enterprise-panel"><div className="enterprise-panel-header"><Label>Carrier Risk Ranking</Label></div><div className="divide-y divide-slate-100">{risks.map((r,i)=><button key={r[0]} onClick={()=>setSelectedItem({kind:'KPI',label:r[1],value:r[0],formula:'weighted cross-source signal',rootCause:r[4],action:r[5],source:r[2],sourceConfidence:parseInt(r[6])})} className="w-full p-2 flex items-center gap-2 hover:bg-slate-50 text-left"><span className="rank-number">{i+1}</span><div className="min-w-0 flex-1"><p className="text-[10px] font-semibold truncate">{r[0]}</p><p className="text-[8px] text-slate-400 truncate">{r[1]}</p></div><Badge variant={r[3]==='High'?'error':'warning'}>{r[3]}</Badge></button>)}</div></Card>
      <Card className="col-span-9 enterprise-panel overflow-hidden"><div className="enterprise-panel-header"><div><Label>{mode}</Label><p className="panel-subtitle">Selected mode occupies the primary workspace; rows remain source-linked and drillable.</p></div><span className="text-[8px] text-slate-400">Double-click future external workspace</span></div>
        {mode==='Weakness Matrix'||mode==='Executive Overview' ? <Table><thead><tr><Th>Carrier</Th><Th>Weakness Signal</Th><Th>Source</Th><Th>Confidence</Th><Th>Risk</Th><Th>Impact</Th><Th>Corrective Action</Th></tr></thead><tbody>{risks.map(r=><tr key={r[0]} className="enterprise-row" onClick={()=>setSelectedItem({kind:'KPI',label:r[1],value:r[0],formula:'weighted cross-source signal',rootCause:r[4],action:r[5],source:r[2],sourceConfidence:parseInt(r[6])})}><Td className="font-semibold">{r[0]}</Td><Td>{r[1]}</Td><Td className="text-[9px]">{r[2]}</Td><Td><Badge variant="info">{r[6]}</Badge></Td><Td><Badge variant={r[3]==='High'?'error':'warning'}>{r[3]}</Badge></Td><Td>{r[4]}</Td><Td className="font-medium text-blue-700">{r[5]}</Td></tr>)}</tbody></Table> : mode==='Corrective Actions' ? <div className="p-2"><Table><thead><tr><Th>Action</Th><Th>Carrier</Th><Th>Owner</Th><Th>Due</Th><Th>Evidence</Th><Th>Status</Th></tr></thead><tbody>{MOCK_TASKS.map(t=><tr className="enterprise-row" key={t.taskId} onClick={()=>setSelectedItem(t)}><Td className="font-semibold">{t.title}</Td><Td>{t.carrierId}</Td><Td>{t.ownerId}</Td><Td>{t.dueDate}</Td><Td>{t.auditLogId}</Td><Td><Badge variant="warning">{t.status.replaceAll('_',' ')}</Badge></Td></tr>)}</tbody></Table></div> : mode==='Report Studio' ? <div className="report-preview"><div className="report-preview-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={STAT_DATA}><CartesianGrid vertical={false} stroke="#e5edf5"/><XAxis dataKey="name" fontSize={9}/><YAxis fontSize={9}/><Bar dataKey="value" fill="#0f4c81" radius={[2,2,0,0]}/></BarChart></ResponsiveContainer></div><div className="report-preview-narrative"><Label>Executive Interpretation</Label><p>Open corrective actions are concentrated in HOS planning and maintenance evidence. Source confidence is sufficient for management review but 43 source gaps remain.</p><div className="flex gap-1.5 mt-3"><Button size="sm" variant="outline"><Presentation size={11}/> PPT</Button><Button size="sm" variant="outline"><FileText size={11}/> PDF</Button><Button size="sm" variant="outline"><FileSpreadsheet size={11}/> Excel</Button></div></div></div> : <div className="empty-workspace-state"><MapPinned size={30}/><h3>{mode}</h3><p>Controlled enterprise workspace placeholder. This mode will consume carrier-scoped API/source data without crowding the main matrix.</p></div>}
      </Card>
    </div>
  </div>;
}

export function RetentionTruthPlaceholder() {
  const { setSelectedItem } = useAppContext();
  const [mode,setMode] = React.useState('Period Matrix');
  return <div className="enterprise-page">
    <PageHeader title="Workforce Retention Intelligence Center" description="Driver stability, recruiting ROI, production, safety and root-cause intelligence across all companies or a single carrier." actions={<><Badge variant="info">Hires alone are not turnover</Badge><Button size="sm" variant="outline"><CalendarDays size={12}/> Custom Range</Button><Button size="sm" onClick={()=>openWorkspace('/retention','Retention_Monitor_2')}><Maximize2 size={12}/> Monitor 2</Button></>}/>
    <div className="enterprise-scope-strip"><div className="scope-chip scope-chip-active">All Companies</div><div className="scope-chip">Manager: All</div><div className="scope-chip">Position: All</div><div className="scope-chip">Experience: All</div><div className="scope-chip">Source: All</div></div>
    <div className="enterprise-mode-rail">{['Period Matrix','Driver Drilldown','Experience / Hiring','Source ROI','Geography','VP Report Studio'].map(x=><button key={x} className={cn('mode-tab',mode===x&&'mode-tab-active')} onClick={()=>setMode(x)}>{x}</button>)}</div>
    <div className="enterprise-metric-rail mb-2"><KPI label="30-Day Retention" value="82%" trend="+7 YoY" tone="good"/><KPI label="90-Day Retention" value="71%" trend="+9 YoY" tone="info"/><KPI label="New-Hire Churn" value="18%" sub="preventable 9%" tone="warn"/><KPI label="Cost / Safe Day" value="$184" sub="selected model" tone="info"/><KPI label="Training ROI" value="1.8x" tone="good"/><KPI label="Seat Coverage" value="86%" tone="warn"/></div>
    {mode==='Period Matrix' ? <Card className="enterprise-panel"><div className="enterprise-panel-header"><div><Label>Calendar / Date-Range Intelligence Matrix</Label><p className="panel-subtitle">Compare current performance to prior periods. Click any period to investigate exact drivers and root causes.</p></div><div className="flex gap-1"><Button size="sm" variant="ghost">30D</Button><Button size="sm" variant="ghost">MTD</Button><Button size="sm" variant="ghost">YTD</Button><Button size="sm" variant="ghost">Custom</Button></div></div><Table><thead><tr><Th>Period</Th><Th>Hires</Th><Th>Quits</Th><Th>Terms</Th><Th>Net Active</Th><Th>Retention</Th><Th>Miles</Th><Th>Loads</Th><Th>Revenue</Th><Th>Driver Spend</Th><Th>Risk</Th></tr></thead><tbody>{RETENTION_PERIODS.map(p=><tr key={p.period} className="enterprise-row" onClick={()=>setSelectedItem({kind:'KPI',label:p.period,value:`${p.retention}% retention`,formula:'retained eligible drivers / eligible cohort',rootCause:`${p.quits} quits + ${p.terminations} terminations; compare safety, training, home-time, miles and recruiter source`,action:'Open driver-level cohort and assign retention review',source:'Recruiting + HR + ELD + safety records',sourceConfidence:89})}><Td className="font-semibold">{p.period}</Td><Td>{p.hires}</Td><Td>{p.quits}</Td><Td>{p.terminations}</Td><Td>{p.active}</Td><Td><DataValue>{p.retention}%</DataValue></Td><Td>{p.miles}</Td><Td>{p.loads}</Td><Td>{p.revenue}</Td><Td>{p.cost}</Td><Td><Badge variant={p.risk==='STABLE'?'success':p.risk==='WATCH'?'warning':'neutral'}>{p.risk}</Badge></Td></tr>)}</tbody></Table></Card> : mode==='Driver Drilldown' ? <Card className="enterprise-panel"><div className="enterprise-panel-header"><Label>Driver Retention Deep Dive</Label><span className="panel-subtitle">Single click inspect · double-click opens dedicated driver window</span></div><Table><thead><tr><Th>Driver</Th><Th>Carrier</Th><Th>CDL / Experience</Th><Th>Days Active</Th><Th>Miles</Th><Th>Loads</Th><Th>Revenue</Th><Th>Spend</Th><Th>Status</Th><Th>Next Action</Th></tr></thead><tbody>{MOCK_DRIVERS.map((d,i)=><tr key={d.driverId} className="enterprise-row" onClick={()=>setSelectedItem(d)} onDoubleClick={()=>openWorkspace(`/drivers?driver=${d.driverId}`,`Driver_${d.driverId}`)}><Td className="font-semibold">{d.name}</Td><Td>{d.carrierId}</Td><Td>{['1–2 years','Brand-new CDL','7–10 years','20+ years'][i%4]}</Td><Td>{[96,20,142,63][i%4]}</Td><Td>{['14,220','1,840','21,410','8,930'][i%4]}</Td><Td>{[18,3,27,11][i%4]}</Td><Td>{['$41.2k','$4.95k','$62.8k','$24.1k'][i%4]}</Td><Td>{['$8.2k','$2.47k','$10.3k','$7.8k'][i%4]}</Td><Td><Badge variant={i===1?'error':'success'}>{i===1?'SEPARATED':'ACTIVE'}</Badge></Td><Td>{i===1?'Exit interview / root cause':'Monitor 30/60/90'}</Td></tr>)}</tbody></Table></Card> : mode==='Experience / Hiring' ? <Card className="enterprise-panel"><div className="enterprise-panel-header"><Label>Experience & Hiring Criteria Intelligence</Label></div><Table><thead><tr><Th>Experience Bucket</Th><Th>30D Ret.</Th><Th>90D Ret.</Th><Th>Avg Days</Th><Th>Miles / Day</Th><Th>Safety Rate</Th><Th>Cost / Hire</Th><Th>ROI</Th><Th>Signal</Th></tr></thead><tbody>{[['Brand-new CDL','78%','61%','44','260','92%','$4,980','1.4x','Training-sensitive'],['1–2 years','91%','78%','96','412','95%','$3,640','2.1x','Best balance'],['3–5 years','94%','84%','142','448','96%','$3,910','2.4x','Strong'],['7–10 years','88%','75%','118','435','94%','$4,210','2.0x','Stable'],['20+ years','80%','64%','63','390','97%','$5,480','1.5x','Fit / home-time risk']].map(r=><tr key={r[0]} className="enterprise-row" onClick={()=>setSelectedItem({kind:'KPI',label:r[0],value:r[2],formula:'retention by verified experience bucket',rootCause:r[8],action:'Compare recruiting source, position and carrier fit',sourceConfidence:86})}>{r.map((v,i)=><Td key={i} className={i===0?'font-semibold':''}>{v}</Td>)}</tr>)}</tbody></Table></Card> : mode==='VP Report Studio' ? <div className="report-preview"><Card className="report-preview-chart enterprise-panel"><div className="enterprise-panel-header"><Label>Retention Executive Trend</Label></div><ResponsiveContainer width="100%" height="90%"><BarChart data={RETENTION_PERIODS.slice(0,5)}><CartesianGrid vertical={false} stroke="#e5edf5"/><XAxis dataKey="period" fontSize={8}/><YAxis fontSize={8}/><Bar dataKey="retention" fill="#0f4c81" radius={[2,2,0,0]}/></BarChart></ResponsiveContainer></Card><Card className="report-preview-narrative enterprise-panel"><Label>VP Interpretation</Label><h3 className="text-[15px] font-semibold mt-2">Retention improved 8 points YoY</h3><p>Best-performing cohort is 3–5 years experience. Early separation remains concentrated in home-time mismatch, missed check-ins and incomplete training. Revenue contribution should be reviewed alongside safety and total driver spend before changing hiring criteria.</p><div className="flex gap-1.5 mt-4"><Button size="sm" variant="outline"><Presentation size={11}/> PowerPoint</Button><Button size="sm" variant="outline"><FileText size={11}/> PDF</Button><Button size="sm" variant="outline"><FileSpreadsheet size={11}/> Excel</Button></div></Card></div> : <div className="empty-workspace-state"><Target size={30}/><h3>{mode}</h3><p>Focused workspace placeholder. This mode will receive source-linked recruiting, geography, ELD and cost data without adding page clutter.</p></div>}
  </div>;
}

export function ReportStudio() {
  return (
    <div>
      <PageHeader 
        title="Report Studio & Intelligence" 
        description={`Complex data visualization for compliance reviews. Sourcing data from ${MOCK_MODULES.length} system modules.`}
        actions={
          <div className="flex gap-1">
            <Button size="sm" variant="outline" className="text-[10px]">XLS</Button>
            <Button size="sm" variant="outline" className="text-[10px]">PDF</Button>
            <Button size="sm" variant="outline" className="text-[10px]">PPT</Button>
          </div>
        }
      />
      
      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-8 p-4 h-[300px] flex flex-col">
          <div className="flex justify-between items-center mb-4">
             <Label>Carrier Safety Trend Analysis</Label>
             <Badge variant="success" className="text-[8px] uppercase tracking-tighter">Verified Stream</Badge>
          </div>
          <div className="flex-1">
            <ResponsiveContainer width="100%" height="100%">
               <BarChart data={STAT_DATA}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={9} tickLine={false} axisLine={false} />
                  <YAxis fontSize={9} tickLine={false} axisLine={false} />
                  <Tooltip 
                    cursor={{fill: '#f8fafc'}}
                    contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '1px', fontSize: '10px' }}
                  />
                  <Bar dataKey="value" fill="#0f172a" radius={[1, 1, 0, 0]} />
               </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="col-span-4 p-4 bg-slate-50/50 border-slate-200 flex flex-col">
           <Label className="mb-3">Intelligence Recommendation</Label>
           <div className="p-3 bg-white border border-slate-100 rounded-sm mb-4">
              <div className="flex gap-2 mb-2">
                 <Info size={14} className="text-blue-500 mt-0.5" />
                 <p className="text-[11px] font-bold text-slate-800">Regional Drift Detected</p>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed mb-4">
                 Your safety posture is currently <span className="font-bold text-slate-900">above average</span> globally. However, we detected a 5.2% negative drift in HOS documentation accuracy in the <span className="underline decoration-amber-400">SE Terminal</span>.
              </p>
              <div className="flex items-center justify-between p-2 bg-slate-50 border border-slate-100 rounded-sm">
                 <span className="text-[9px] font-bold text-slate-400 uppercase">Confidence</span>
                 <DataValue className="text-emerald-600">99.2%</DataValue>
              </div>
           </div>
           <div className="mt-auto">
              <Button size="sm" className="w-full text-[10px]">Initialize Corrective Action</Button>
           </div>
        </Card>

        <Card className="col-span-12">
          <div className="p-2 border-b border-slate-50 bg-slate-50/30 flex justify-between items-center">
             <Label>Tabular Data Preview</Label>
             <DataValue className="text-[8px] uppercase text-slate-300">Data Sourced via OCR/ELD Sync</DataValue>
          </div>
          <Table>
             <thead>
                <tr>
                   <Th>Core Metric</Th>
                   <Th>Value</Th>
                   <Th>Status</Th>
                   <Th>Source Intelligence</Th>
                   <Th>Audit Ref</Th>
                </tr>
             </thead>
             <tbody>
                {[
                  { m: 'MVR Verification Timeliness', v: '98.2%', s: 'STABLE', i: 'OCRE_EXTRACTOR_X1', r: 'AUD-882' },
                  { m: 'HOS Violation Rate (ELD)', v: '0.02', s: 'OUTPERFORM', i: 'ELD_SYNC_NATIVE', r: 'AUD-901' },
                  { m: 'Maintenance Log Completeness', v: '91.0%', s: 'DRIFTING', i: 'OCRE_EXTRACTOR_X1', r: 'AUD-772' },
                ].map((row, i) => (
                  <tr key={i}>
                    <Td className="font-bold text-slate-700">{row.m}</Td>
                    <Td><DataValue>{row.v}</DataValue></Td>
                    <Td><Badge variant={row.s === 'OUTPERFORM' ? 'success' : row.s === 'STABLE' ? 'neutral' : 'warning'} className="scale-75 origin-left">{row.s}</Badge></Td>
                    <Td className="text-[9px] font-mono text-slate-400">{row.i}</Td>
                    <Td className="text-[9px] font-mono text-slate-300">{row.r}</Td>
                  </tr>
                ))}
             </tbody>
          </Table>
        </Card>
      </div>
    </div>
  );
}

export function Integrations() {
  const { setSelectedItem } = useAppContext();
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <PageHeader 
        title="Secure Regulatory & Hub Data Conduits" 
        description={`Multi-tenant integration layers. Managing ${MOCK_REGULATORY_CONNECTIONS.length + 6} distinct connection modules across FMCSA, ELD, and OCR systems.`} 
        actions={
          <Button size="sm" variant="outline" className="gap-2">
            <Shield size={12} className="text-slate-400" /> Connection Audit Log
          </Button>
        }
      />

      <div className="space-y-6">
        {/* SECTION 1 - FMCSA & CLEARINGHOUSE GOVERNANCE */}
        <section>
          <div className="flex items-center justify-between mb-2">
             <Label className="flex items-center gap-1.5 uppercase tracking-wider text-[10px] text-slate-500 font-bold">
                <Shield size={12} className="text-indigo-500" /> Regulatory Access Governance
             </Label>
             <Badge variant="neutral" className="text-[8px]">NON-PASSWORD VAULT</Badge>
          </div>
          <Card className="overflow-hidden">
            <Table>
              <thead>
                <tr className="bg-slate-50/50">
                  <Th>Tenant / Carrier</Th>
                  <Th>Provider</Th>
                  <Th>Access / Role</Th>
                  <Th>Governance Status</Th>
                  <Th>Next Review</Th>
                  <Th>Conf</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {MOCK_REGULATORY_CONNECTIONS.map(conn => (
                  <tr 
                    key={conn.connectionId} 
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => setSelectedItem(conn)}
                  >
                    <Td>
                       <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-900">{conn.tenantId}</span>
                          <span className="text-[9px] text-slate-400 font-mono tracking-tighter">{conn.carrierId}</span>
                       </div>
                    </Td>
                    <Td>
                       <div className="flex items-center gap-2">
                          <Badge variant="neutral" className="scale-75 origin-left bg-slate-900 text-white border-none">{conn.provider}</Badge>
                       </div>
                    </Td>
                    <Td>
                        <div className="flex flex-col">
                           <span className="text-[10px] font-medium">{conn.accessType}</span>
                           <span className="text-[8px] text-slate-400 italic">Auth: {conn.authorizedRoles.join(', ')}</span>
                        </div>
                    </Td>
                    <Td>
                       <Badge 
                        variant={
                          conn.status === 'Access Confirmed' ? 'success' : 
                          conn.status === 'Ready' ? 'success' : 
                          conn.status.includes('Needed') || conn.status.includes('Missing') ? 'error' : 'warning'
                        } 
                        className="scale-90 origin-left"
                       >
                         {conn.status}
                       </Badge>
                    </Td>
                    <Td className="font-mono text-[10px] tabular-nums">{conn.nextReviewDate}</Td>
                    <Td>
                       <DataValue className="text-[10px] text-slate-400 font-bold">{conn.sourceConfidence}%</DataValue>
                    </Td>
                    <Td className="text-right">
                       <Button variant="ghost" size="sm" className="h-6 w-6 p-0"><ArrowUpRight size={12} /></Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <div className="mt-2 p-2 bg-slate-50 border border-slate-100 rounded-sm">
             <p className="text-[9px] text-slate-500 leading-relaxed italic">
                <strong>Access Note:</strong> SafetyCoreV tracks FMCSA Portal access readiness, authorization, evidence, and review status. It does not store FMCSA Portal passwords or bypass Login.gov.
             </p>
          </div>
        </section>

        {/* SECTION 2 - INFRASTRUCTURE & ELD HUB */}
        <section>
          <Label className="block mb-2 uppercase tracking-wider text-[10px] text-slate-500 font-bold">Infrastructure & Telematics Conduit Hub</Label>
          <div className="grid grid-cols-12 gap-3">
             {[
               { name: 'Samsara ELD NATIVE', type: 'Telematics', status: 'CONNECTED', conf: 100, last: '2026-05-17 14:10' },
               { name: 'Geotab ERP Sync', type: 'Infrastructure', status: 'PENDING', conf: 0, last: 'INITIALIZING' },
               { name: 'Matrix OCR Engine V1', type: 'Internal AI', status: 'CONNECTED', conf: 99.8, last: 'RUNNING' },
               { name: 'Google Maps Route API', type: 'Geography', status: 'CONNECTED', conf: 100, last: 'RUNNING' },
               { name: 'Fleet Payroll Sync', type: 'Financial', status: 'PLANNED', conf: 0, last: 'PHASE 4' },
               { name: 'Weather Intelligence', type: 'Environment', status: 'CONNECTED', conf: 85, last: 'RUNNING' },
             ].map(conn => (
               <Card key={conn.name} className="col-span-4 p-2.5 flex flex-col gap-2 bg-slate-50/30">
                 <div className="flex items-center justify-between">
                   <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-5 h-5 bg-white border border-slate-100 rounded flex items-center justify-center shrink-0">
                         <Database size={10} className="text-slate-400" />
                      </div>
                      <div className="min-w-0">
                         <p className="text-[10px] font-bold truncate leading-tight">{conn.name}</p>
                         <p className="text-[7px] text-slate-400 font-mono uppercase">{conn.type}</p>
                      </div>
                   </div>
                   <Badge variant={conn.status === 'CONNECTED' ? 'success' : 'neutral'} className="scale-[0.7] origin-right">{conn.status}</Badge>
                 </div>
                 <div className="flex justify-between items-center text-[9px] pt-1 border-t border-slate-100">
                    <span className="text-slate-400">Heartbeat</span>
                    <span className="font-mono text-slate-600">{conn.last}</span>
                 </div>
               </Card>
             ))}
          </div>
        </section>
      </div>

      <div className="mt-8 p-4 bg-slate-900 text-white rounded-none border-t-2 border-indigo-500">
         <div className="flex gap-4">
            <Shield size={24} className="text-indigo-400 shrink-0" />
            <div className="space-y-2">
               <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-300">Security & Integration Protocol</p>
               <p className="text-[10px] text-slate-400 leading-relaxed max-w-2xl">
                  Frontend is not the security boundary. Secrets must not live in frontend. Future official API tokens must use Cloud Functions and Google Cloud Secret Manager. 
                  Every connection is strictly tenantId/carrierId scoped. Any change to access metadata, consent records, or status creates an immutable audit trail entry.
               </p>
            </div>
         </div>
      </div>
    </motion.div>
  );
}

export function DriverComplianceCenter() {
  const { setSelectedItem, activeCarrier } = useAppContext();
  const [globalMode,setGlobalMode] = React.useState(true);
  const drivers = globalMode || !activeCarrier ? MOCK_DRIVERS : MOCK_DRIVERS.filter(d=>d.carrierId===activeCarrier.carrierId);
  return <motion.div initial={{opacity:0}} animate={{opacity:1}} className="enterprise-page">
    <PageHeader title="Driver Qualification Command Center" description="Global multi-carrier DQ workbench with carrier-specific mode, bulk document intake, OCR review and source-linked driver files." actions={<><Button size="sm" variant={globalMode?'primary':'outline'} onClick={()=>setGlobalMode(true)}>All Carriers</Button><Button size="sm" variant={!globalMode?'primary':'outline'} onClick={()=>setGlobalMode(false)} disabled={!activeCarrier}>Selected Carrier</Button><Button size="sm" variant="outline"><PlusCircle size={12}/> Bulk Upload</Button></>}/>
    <div className="enterprise-scope-strip"><div className="scope-chip scope-chip-active">Mode: {globalMode?'All Carriers':activeCarrier?.dbaName}</div><div className="scope-chip">Document Queue: 14</div><div className="scope-chip">OCR Review: 6</div><div className="scope-chip">Expiring ≤30D: 23</div><div className="scope-chip">Source Confidence: 96%</div></div>
    <div className="enterprise-metric-rail"><KPI label="Drivers in Scope" value={drivers.length} sub={globalMode?'cross-carrier':'carrier only'} tone="info"/><KPI label="DQ Ready" value="88.7%" tone="good"/><KPI label="Expiring Docs" value="23" tone="warn"/><KPI label="Safety Holds" value="4" tone="bad"/><KPI label="OCR Changes" value="6" sub="human confirm" tone="warn"/><KPI label="VOE Pending" value="17" tone="info"/></div>
    <Card className="enterprise-panel mt-2"><div className="enterprise-panel-header"><div><Label>Driver DQ File Matrix</Label><p className="panel-subtitle">Global uploads may update multiple carriers; carrier mode limits every action to the selected carrier.</p></div><div className="flex gap-1"><Button size="sm" variant="ghost">Columns</Button><Button size="sm" variant="ghost">Saved View</Button><Button size="sm" variant="ghost">Export</Button></div></div><Table><thead><tr><Th>Driver / Carrier</Th><Th>CDL</Th><Th>Medical</Th><Th>MVR</Th><Th>Clearinghouse</Th><Th>VOE</Th><Th>OCR / Changes</Th><Th>Confidence</Th><Th>Next Action</Th></tr></thead><tbody>{drivers.map((d,i)=><tr key={d.driverId} className="enterprise-row" onClick={()=>setSelectedItem(d)} onDoubleClick={()=>openWorkspace(`/drivers?driver=${d.driverId}`,`DQ_${d.driverId}`)}><Td><div className="font-semibold">{d.name}</div><div className="text-[8px] text-slate-400">{d.carrierId} · {d.driverId}</div></Td><Td><Badge variant={d.cdlStatus==='ACTIVE'?'success':'error'}>{d.cdlStatus}</Badge></Td><Td><Badge variant={d.medCardStatus==='VALID'?'success':d.medCardStatus==='EXPIRING'?'warning':'error'}>{d.medCardStatus}</Badge></Td><Td><Badge variant={d.mvrStatus==='CLEAR'?'success':'warning'}>{d.mvrStatus}</Badge></Td><Td><Badge variant={d.clearinghouseStatus==='READY'?'success':'warning'}>{d.clearinghouseStatus}</Badge></Td><Td><Badge variant={d.employmentVerification==='COMPLETED'?'success':'warning'}>{d.employmentVerification}</Badge></Td><Td>{i%2===0?<span className="text-[9px] text-amber-700 font-semibold">Restriction / expiry compare</span>:<span className="text-[9px] text-emerald-700">No material change</span>}</Td><Td><DataValue>{d.sourceConfidence}%</DataValue></Td><Td className="font-medium text-blue-700">{d.nextAction}</Td></tr>)}</tbody></Table></Card>
    <div className="grid grid-cols-3 gap-2 mt-2"><Card className="enterprise-panel p-3"><Label>Automated Intake</Label><p className="text-[10px] mt-1">Driver text/app upload → identify driver/carrier → OCR → compare old/new → human confirmation → audit trail.</p></Card><Card className="enterprise-panel p-3"><Label>OCR Change Control</Label><p className="text-[10px] mt-1">Flag CDL class, endorsements, restrictions, address, expiration, state, medical status and document quality before official update.</p></Card><Card className="enterprise-panel p-3"><Label>Governance</Label><p className="text-[10px] mt-1">Reviewer, approver, old value, new value, source document, confidence and timestamp stay linked to every accepted change.</p></Card></div>
  </motion.div>;
}

export function ModuleRegistry() {
  const { setSelectedItem } = useAppContext();
  const [filterFamily, setFilterFamily] = React.useState<string>('ALL');
  
  const families = ['ALL', ...Array.from(new Set(MOCK_MODULES.map(m => m.family)))];
  
  const filteredModules = filterFamily === 'ALL' 
    ? MOCK_MODULES 
    : MOCK_MODULES.filter(m => m.family === filterFamily);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <PageHeader 
        title="Master Module Registry" 
        description={`Platform architecture blueprint and functional module roadmap for SafetyCoreV. ${MOCK_MODULES.length} core modules registered.`}
        actions={
          <div className="flex gap-2">
             <Button variant="outline" size="sm" className="h-7 text-[10px] gap-1">
                <Download size={12} /> Registry Manifest
             </Button>
          </div>
        }
      />

      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2 scrollbar-none">
         {families.map(f => (
            <Badge 
              key={f} 
              variant={filterFamily === f ? 'info' : 'neutral'}
              className="cursor-pointer whitespace-nowrap text-[9px] px-2 py-0.5"
              onClick={() => setFilterFamily(f)}
            >
               {f}
            </Badge>
         ))}
      </div>

      <Card className="overflow-hidden">
        <Table>
          <thead>
            <tr className="bg-slate-50/50">
              <Th className="w-10">ID</Th>
              <Th>Module Family / Component</Th>
              <Th>Functional Purpose</Th>
              <Th>Ph</Th>
              <Th>Status</Th>
              <Th>Priority</Th>
              <Th>Portal</Th>
              <Th className="text-right">Action</Th>
            </tr>
          </thead>
          <tbody>
            {filteredModules.map(module => (
              <tr 
                key={module.id} 
                className="hover:bg-slate-50 cursor-pointer transition-colors group"
                onClick={() => setSelectedItem(module)}
              >
                <Td className="font-mono text-[9px] text-slate-400">{module.id}</Td>
                <Td>
                   <div className="flex flex-col">
                      <span className="text-[11px] font-bold text-slate-900 leading-tight">{module.name}</span>
                      <span className="text-[8px] text-slate-400 uppercase font-mono tracking-tighter">{module.family}</span>
                   </div>
                </Td>
                <Td className="text-[10px] text-slate-500 italic max-w-xs truncate">{module.purpose}</Td>
                <Td className="font-mono text-[10px]">{module.phase}</Td>
                <Td>
                   <Badge 
                     variant={
                       module.status === 'ACTIVE' ? 'success' : 
                       module.status === 'DEVELOPMENT' ? 'info' : 
                       module.status === 'PREVIEW' ? 'warning' : 'neutral'
                     } 
                     className="scale-[0.7] origin-left"
                   >
                      {module.status}
                   </Badge>
                </Td>
                <Td>
                   <Badge 
                     variant={
                       module.priority === 'CRITICAL' ? 'error' : 
                       module.priority === 'HIGH' ? 'warning' : 'neutral'
                     } 
                     className="scale-[0.7] origin-left"
                   >
                      {module.priority}
                   </Badge>
                </Td>
                <Td>
                   <Badge variant="neutral" className="scale-[0.7] origin-left bg-slate-100 text-slate-400">{module.portalVisibility}</Badge>
                </Td>
                <Td className="text-right">
                   <Button variant="ghost" size="sm" className="h-6 w-6 p-0 group-hover:bg-slate-200 transition-colors">
                      <ArrowUpRight size={12} className="text-slate-400 group-hover:text-slate-900" />
                   </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      
      <div className="mt-4 grid grid-cols-4 gap-3">
         <div className="p-2 border border-dashed border-slate-200 rounded-sm bg-slate-50/50 flex flex-col gap-1">
            <span className="text-[8px] font-bold text-slate-400 uppercase text-center">Total Modules</span>
            <span className="text-sm font-bold text-center">{MOCK_MODULES.length}</span>
         </div>
         <div className="p-2 border border-dashed border-slate-200 rounded-sm bg-slate-50/50 flex flex-col gap-1 text-center">
            <span className="text-[8px] font-bold text-slate-400 uppercase">Active/Beta</span>
            <span className="text-sm font-bold text-emerald-600">{MOCK_MODULES.filter(m => m.status === 'ACTIVE' || m.status === 'BETA').length}</span>
         </div>
         <div className="p-2 border border-dashed border-slate-200 rounded-sm bg-slate-50/50 flex flex-col gap-1 text-center">
            <span className="text-[8px] font-bold text-slate-400 uppercase">Consulting Scope</span>
            <span className="text-sm font-bold text-slate-600">{MOCK_MODULES.filter(m => m.portalVisibility === 'CONSULTING').length}</span>
         </div>
      </div>
    </motion.div>
  );
}

export function TenantCarrierBootstrap() {
  const [scanState, setScanState] = React.useState({
    scannedCount: 0,
    lastScanned: 'N/A',
    status: 'BRIDGE_SAFE_FALLBACK',
    message: 'Foundation Bootstrap loaded safely — live bridge pending.',
    userUidStatus: 'Checking...',
    userUid: 'N/A',
    membershipFound: 'N/A',
    carrierAccessFound: 'N/A',
    tenantFound: 'N/A',
    carrierFound: 'N/A'
  });

  const triggerSafeRead = async () => {
    const currentUser = auth?.currentUser;
    if (!currentUser) {
      setScanState(prev => ({
        ...prev,
        scannedCount: prev.scannedCount + 1,
        lastScanned: new Date().toLocaleTimeString(),
        status: 'AUTH_REQUIRED',
        userUidStatus: 'Not Authenticated',
        userUid: 'N/A',
        membershipFound: 'No',
        carrierAccessFound: 'No',
        tenantFound: 'No',
        carrierFound: 'No',
        message: 'No authenticated user found. Auth is required to read live Firestore records.'
      }));
      return;
    }

    const uid = currentUser.uid;

    try {
      let membershipFound = 'No';
      let carrierAccessFound = 'No';
      let tenantFound = 'No';
      let carrierFound = 'No';

      // 1. memberships/{currentUser.uid}
      try {
        const memRef = doc(db as any, 'memberships', uid);
        const memSnap = await getDoc(memRef);
        if (memSnap.exists()) {
          membershipFound = 'Yes';
        }
      } catch (e: any) {
        console.warn('Membership read blocked or failed:', e);
        if (e && e.code === 'permission-denied') {
          membershipFound = 'BLOCKED_BY_RULES';
        }
      }

      // 2. carrieraccess/{currentUser.uid}
      try {
        const caRef = doc(db as any, 'carrieraccess', uid);
        const caSnap = await getDoc(caRef);
        if (caSnap.exists()) {
          carrierAccessFound = 'Yes';
        }
      } catch (e: any) {
        console.warn('CarrierAccess read blocked or failed:', e);
        if (e && e.code === 'permission-denied') {
          carrierAccessFound = 'BLOCKED_BY_RULES';
        }
      }

      // 3. tenants/safetycorev_internal
      try {
        const tenantRef = doc(db as any, 'tenants', 'safetycorev_internal');
        const tenantSnap = await getDoc(tenantRef);
        if (tenantSnap.exists()) {
          tenantFound = 'Yes';
        }
      } catch (e: any) {
        console.warn('Tenant read blocked or failed:', e);
        if (e && e.code === 'permission-denied') {
          tenantFound = 'BLOCKED_BY_RULES';
        }
      }

      // 4. tenants/safetycorev_internal/carriers/exclusive_truck_lines_llc
      try {
        const carrierRef = doc(db as any, 'tenants', 'safetycorev_internal', 'carriers', 'exclusive_truck_lines_llc');
        const carrierSnap = await getDoc(carrierRef);
        if (carrierSnap.exists()) {
          carrierFound = 'Yes';
        }
      } catch (e: any) {
        console.warn('Carrier read blocked or failed:', e);
        if (e && e.code === 'permission-denied') {
          carrierFound = 'BLOCKED_BY_RULES';
        }
      }

      // Compute status based on exact document reads
      let finalStatus = 'MISSING_RECORDS';
      let finalMessage = 'Safe exact-document reads executed. Some or all reference records are missing.';

      const anyBlocked = [membershipFound, carrierAccessFound, tenantFound, carrierFound].some(v => v === 'BLOCKED_BY_RULES');

      if (anyBlocked) {
        finalStatus = 'RULES_BLOCKED';
        finalMessage = 'One or more exact-document reads were blocked by active security rules.';
      } else if (
        membershipFound === 'Yes' &&
        carrierAccessFound === 'Yes' &&
        tenantFound === 'Yes' &&
        carrierFound === 'Yes'
      ) {
        finalStatus = 'LIVE_RECORDS_FOUND';
        finalMessage = 'Success! All 4 precise Live Firestore documents resolved successfully.';
      }

      setScanState(prev => ({
        ...prev,
        scannedCount: prev.scannedCount + 1,
        lastScanned: new Date().toLocaleTimeString(),
        status: finalStatus,
        message: finalMessage,
        userUidStatus: 'Authenticated',
        userUid: uid,
        membershipFound,
        carrierAccessFound,
        tenantFound,
        carrierFound
      }));

    } catch (err: any) {
      console.error('Fatal read bridge scan error:', err);
      setScanState(prev => ({
        ...prev,
        scannedCount: prev.scannedCount + 1,
        lastScanned: new Date().toLocaleTimeString(),
        status: 'BRIDGE_SAFE_FALLBACK',
        message: `An unexpected system error occurred during scan: ${err?.message || err}`,
        userUidStatus: 'Authenticated',
        userUid: uid,
      }));
    }
  };

  useEffect(() => {
    triggerSafeRead();
  }, []);

  return (
    <div className="flex flex-col h-full bg-slate-50/50 p-6 rounded-lg border border-slate-100 font-sans">
      <div className="flex items-center justify-between mb-6 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Foundation Bootstrap — Live Tenant / Carrier Bridge
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Transition workbench for securely binding live Firestore collections to multi-tenant governance templates.
          </p>
        </div>
        <div>
          <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-sm leading-none">
            Step 3A-15B LIVE READ TEST
          </span>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6 flex-1">
        <div className="col-span-12 lg:col-span-8 space-y-6">
          <div className="p-6 bg-white border border-slate-200 rounded-lg shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div className="space-y-1">
                <span className="text-[10px] font-mono text-indigo-600 uppercase tracking-widest block font-bold">
                  System Guardrail Active
                </span>
                <h2 className="text-base font-bold text-slate-900">
                  Secure Isolated Environment
                </h2>
              </div>
              <button 
                onClick={triggerSafeRead}
                className="inline-flex items-center justify-center px-4 py-2 border border-indigo-600 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-md shadow-sm transition-colors cursor-pointer"
              >
                Re-scan Tenant / Carrier Data
              </button>
            </div>

            <div className="mb-6 p-4 bg-slate-900 text-slate-100 rounded-md font-mono text-xs space-y-2 leading-relaxed">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">System State / Bridge Status:</span>
                <span className="text-emerald-400 font-bold">{scanState.status}</span>
              </div>
              <div>
                <span className="text-slate-400">Operational Notice:</span>
                <p className="text-slate-200 mt-1">
                  {scanState.message}
                </p>
              </div>
              {scanState.scannedCount > 0 && (
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="text-indigo-400">Total Scans Performed:</span>
                  <span className="text-indigo-300 font-bold">{scanState.scannedCount}</span>
                </div>
              )}
            </div>

            <div className="mb-6 border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200">
                <h3 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
                  Precise Live Records Checklist
                </h3>
              </div>
              <div className="p-4 space-y-3.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium font-sans">Current user UID status:</span>
                  <span className={`font-semibold px-2 py-0.5 rounded ${scanState.userUidStatus === 'Authenticated' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                    {scanState.userUidStatus} {scanState.userUid !== 'N/A' && `(${scanState.userUid})`}
                  </span>
                </div>
                
                <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-2.5">
                  <span className="text-slate-500 font-medium font-sans">
                    Membership record (<span className="font-mono text-[10px]">memberships/{"{uid}"}</span>):
                  </span>
                  <span className={`font-semibold px-2 py-0.5 rounded ${scanState.membershipFound === 'Yes' ? 'bg-emerald-50 text-emerald-700' : scanState.membershipFound === 'BLOCKED_BY_RULES' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                    {scanState.membershipFound}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-2.5">
                  <span className="text-slate-500 font-medium font-sans">
                    Carrier access record (<span className="font-mono text-[10px]">carrieraccess/{"{uid}"}</span>):
                  </span>
                  <span className={`font-semibold px-2 py-0.5 rounded ${scanState.carrierAccessFound === 'Yes' ? 'bg-emerald-50 text-emerald-700' : scanState.carrierAccessFound === 'BLOCKED_BY_RULES' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                    {scanState.carrierAccessFound}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-2.5">
                  <span className="text-slate-500 font-medium font-sans">
                    Tenant record (<span className="font-mono text-[10px]">tenants/safetycorev_internal</span>):
                  </span>
                  <span className={`font-semibold px-2 py-0.5 rounded ${scanState.tenantFound === 'Yes' ? 'bg-emerald-50 text-emerald-700' : scanState.tenantFound === 'BLOCKED_BY_RULES' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                    {scanState.tenantFound}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-2.5">
                  <span className="text-slate-500 font-medium font-sans">
                    Carrier record (<span className="font-mono text-[10px]">..exclusive_truck_lines_llc</span>):
                  </span>
                  <span className={`font-semibold px-2 py-0.5 rounded ${scanState.carrierFound === 'Yes' ? 'bg-emerald-50 text-emerald-700' : scanState.carrierFound === 'BLOCKED_BY_RULES' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                    {scanState.carrierFound}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-2.5">
                  <span className="text-slate-500 font-medium">Last Scan Time:</span>
                  <span className="font-mono text-slate-700 font-semibold">{scanState.lastScanned}</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                Multi-Tenant Isolation Blueprint
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Core infrastructure is structured to support client tenant contexts and sub-collection sandboxing. Live collections (tenants, carriers, memberships, carrieraccess) are processed purely over secure Firestore rules.
              </p>
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-6">
          <div className="p-6 bg-indigo-50/50 border border-indigo-100 rounded-lg">
            <h3 className="text-sm font-bold text-indigo-950 mb-3 block">
              Platform Safe Fallback Details
            </h3>
            <p className="text-xs text-indigo-900 leading-relaxed mb-4">
              This environment has locked external dependencies (Recharts models, Framer Motion nodes, etc.) on the bootstrap dashboard to prevent structural page initialization crashes.
            </p>
            <div className="text-[10px] font-mono text-indigo-700 space-y-1">
              <div className="flex justify-between">
                <span>Governance Isolation:</span>
                <span className="font-bold">STANDALONE</span>
              </div>
              <div className="flex justify-between">
                <span>Rules Mode:</span>
                <span className="font-bold">SAFE_FALLBACK</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
