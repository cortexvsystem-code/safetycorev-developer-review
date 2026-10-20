import { 
  PlatformUser, 
  Tenant, 
  CarrierProfile, 
  ResponsibilityTask, 
  DocumentRecord, 
  AuditLog,
  ModuleDef,
  RegulatoryConnection,
  Driver
} from './types';

export const MOCK_USERS: PlatformUser[] = [
  { userId: 'USR-001', name: 'Miguel Admin', email: 'review-1sbxu2o@example.invalid', role: 'PLATFORM_OWNER' },
  { userId: 'USR-002', name: 'Sarah Consultant', email: 'review-12wx8pu@example.invalid', role: 'INTERNAL_CONSULTANT' },
  { userId: 'USR-003', name: 'John Tenant', email: 'review-1kou9sp@example.invalid', role: 'TENANT_ADMIN' },
];

export const MOCK_TENANTS: Tenant[] = [
  { id:'TNT-103', tenantId:'TNT-103', tenantName:'Atlas Freight Holdings', tenantType:'ENTERPRISE', status:'ACTIVE', primaryContactName:'Atlas Safety Director', primaryContactEmail:'review-12ujqbx@example.invalid', assignedConsultantId:'USR-001', carrierCount:1, driverCount:720, assetCount:1460, documentCount:10000, openTaskCount:46, riskLevel:'MEDIUM', sourceConfidence:94, createdAt:'2026-08-01T00:00:00Z', updatedAt:'2026-08-28T00:00:00Z' },
  { 
    id: 'TNT-101',
    tenantId: 'TNT-101', 
    tenantName: 'Global Logistics Group', 
    tenantType: 'ENTERPRISE', 
    status: 'ACTIVE', 
    primaryContactName: 'John Tenant',
    primaryContactEmail: 'review-1kou9sp@example.invalid',
    assignedConsultantId: 'USR-002',
    carrierCount: 2,
    driverCount: 230,
    assetCount: 215,
    documentCount: 450,
    openTaskCount: 12,
    riskLevel: 'MEDIUM',
    sourceConfidence: 98,
    createdAt: '2025-01-15T00:00:00Z',
    updatedAt: '2026-05-18T00:00:00Z'
  },
  { 
    id: 'TNT-102',
    tenantId: 'TNT-102', 
    tenantName: 'SafeRoute Systems', 
    tenantType: 'RENTAL', 
    status: 'ACTIVE', 
    primaryContactName: 'Sarah Smith',
    primaryContactEmail: 'review-1ojpz8t@example.invalid',
    assignedConsultantId: 'USR-001',
    carrierCount: 1,
    driverCount: 450,
    assetCount: 400,
    documentCount: 890,
    openTaskCount: 5,
    riskLevel: 'LOW',
    sourceConfidence: 100,
    createdAt: '2025-02-10T00:00:00Z',
    updatedAt: '2026-05-18T00:00:00Z'
  },
];

export const MOCK_CARRIER_PROFILES: CarrierProfile[] = [
  { id:'CAR-500', tenantId:'TNT-103', carrierId:'CAR-500', legalName:'Atlas Freight LLC', dbaName:'Atlas Freight LLC', usdotNumber:'1234567', mcNumber:'MC-654321', carrierStatus:'ACTIVE', terminalCount:4, driverCount:720, truckCount:650, trailerCount:810, assignedConsultantId:'USR-001', safetyManagerName:'Atlas Safety Director', carrierAdminEmail:'review-12ujqbx@example.invalid', complianceStatus:'CONDITIONAL', sourceConfidence:94, createdAt:'2026-08-01T00:00:00Z', updatedAt:'2026-08-28T00:00:00Z' },
  { 
    id: 'CAR-501', 
    tenantId: 'TNT-101', 
    carrierId: 'CAR-501', 
    legalName: 'Mercury Freight Services LLC', 
    dbaName: 'Mercury Freight',
    usdotNumber: '1234567', 
    mcNumber: 'MC-123456', 
    carrierStatus: 'ACTIVE', 
    terminalCount: 3,
    driverCount: 142,
    truckCount: 120,
    trailerCount: 150,
    assignedConsultantId: 'USR-002',
    safetyManagerName: 'Robert Miller',
    carrierAdminEmail: 'review-1jysr7v@example.invalid',
    complianceStatus: 'SATISFACTORY',
    sourceConfidence: 100,
    createdAt: '2025-01-20T00:00:00Z',
    updatedAt: '2026-05-18T00:00:00Z'
  },
  { 
    id: 'CAR-502', 
    tenantId: 'TNT-101', 
    carrierId: 'CAR-502', 
    legalName: 'Jupiter Hauling & Logistics Inc', 
    dbaName: 'Jupiter Hauling',
    usdotNumber: '7654321', 
    mcNumber: 'MC-456789', 
    carrierStatus: 'ACTIVE', 
    terminalCount: 1,
    driverCount: 88,
    truckCount: 95,
    trailerCount: 110,
    assignedConsultantId: 'USR-002',
    safetyManagerName: 'Elena Vance',
    carrierAdminEmail: 'review-rv3pzr@example.invalid',
    complianceStatus: 'CONDITIONAL',
    sourceConfidence: 95,
    createdAt: '2025-01-25T00:00:00Z',
    updatedAt: '2026-05-18T00:00:00Z'
  },
  { 
    id: 'CAR-503', 
    tenantId: 'TNT-102', 
    carrierId: 'CAR-503', 
    legalName: 'Swift Move Logistics Network', 
    dbaName: 'Swift Move Logistics',
    usdotNumber: '9988776', 
    mcNumber: 'MC-789012', 
    carrierStatus: 'ACTIVE', 
    terminalCount: 12,
    driverCount: 450,
    truckCount: 400,
    trailerCount: 550,
    assignedConsultantId: 'USR-001',
    safetyManagerName: 'James Logan',
    carrierAdminEmail: 'review-oftz9f@example.invalid',
    complianceStatus: 'SATISFACTORY',
    sourceConfidence: 100,
    createdAt: '2025-02-15T00:00:00Z',
    updatedAt: '2026-05-18T00:00:00Z'
  },
];

export const MOCK_TASKS: ResponsibilityTask[] = [
  {
    taskId: 'TSK-9001',
    tenantId: 'TNT-101',
    carrierId: 'CAR-501',
    title: 'Update MVR Records',
    description: 'Driver MVRs for Q1 need updating to maintain compliance.',
    status: 'IN_REVIEW',
    priority: 'HIGH',
    ownerId: 'USR-003',
    dueDate: '2026-06-15',
    createdAt: '2026-05-10',
    auditLogId: 'AUD-001',
    sourceConfidence: 98
  },
  {
    taskId: 'TSK-9002',
    tenantId: 'TNT-101',
    carrierId: 'CAR-502',
    title: 'Correct HOS Violations',
    description: 'Address repeating logs errors for Driver #12.',
    status: 'NEEDS_CORRECTION',
    priority: 'CRITICAL',
    ownerId: 'USR-003',
    dueDate: '2026-05-25',
    createdAt: '2026-05-12',
    auditLogId: 'AUD-002',
    sourceConfidence: 100
  },
];

export const MOCK_DOCUMENTS: DocumentRecord[] = [
  {
    documentId: 'DOC-8001',
    tenantId: 'TNT-101',
    carrierId: 'CAR-501',
    title: 'Q1 Driver Qualification Review',
    type: 'DQ_FILE',
    status: 'VERIFIED',
    source: 'AI_EXTRACTED',
    confidence: 96,
    missingData: [],
    lastActionDate: '2026-05-01',
    reviewerId: 'USR-002'
  },
  {
    documentId: 'DOC-8002',
    tenantId: 'TNT-101',
    carrierId: 'CAR-501',
    title: 'Liability Insurance Certification',
    type: 'INSURANCE',
    status: 'PENDING',
    source: 'MANUAL_UPLOAD',
    confidence: 100,
    missingData: ['Policy Number', 'Effective Date'],
    lastActionDate: '2026-05-15',
    nextAction: 'Verify Policy ID',
    reviewerId: 'USR-002'
  },
];

export const MOCK_AUDITS: AuditLog[] = [
  {
    auditLogId: 'AUD-001',
    timestamp: '2026-05-17T10:00:00Z',
    userId: 'USR-001',
    tenantId: 'TNT-101',
    action: 'CREATE_TASK',
    entityType: 'ResponsibilityTask',
    entityId: 'TSK-9001',
    metadata: { reason: 'Automated Compliance Check' }
  },
];

export const MOCK_MODULES: ModuleDef[] = [
  // A. Platform / Master Admin Foundation
  { id: 'MOD-001', family: 'Platform Foundation', name: 'Executive Command Center', purpose: 'Unified global safety posture monitoring', phase: 1.1, status: 'ACTIVE', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER', 'CONSULTANT'], dataEntities: ['Carrier', 'Tenant', 'Task'], governanceReq: 'Full Logging', reportReq: true, confidenceReq: 99, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-002', family: 'Platform Foundation', name: 'Tenant / Carrier Control Center', purpose: 'Multi-tenant isolation management', phase: 1.1, status: 'ACTIVE', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Tenant', 'Carrier'], governanceReq: 'Strict Isolation', reportReq: false, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-003', family: 'Platform Foundation', name: 'Access Control & User Governance', purpose: 'RBAC and Permission management', phase: 1.1, status: 'ACTIVE', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER', 'TENANT_ADMIN'], dataEntities: ['User', 'Role'], governanceReq: 'IAM Audit', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-004', family: 'Platform Foundation', name: 'Audit Trail & Activity Vault', purpose: 'Immutable chronological record', phase: 1.1, status: 'ACTIVE', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER', 'AUDITOR'], dataEntities: ['AuditLog'], governanceReq: 'WORM Storage', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-005', family: 'Platform Foundation', name: 'Responsibility Governance Workflow', purpose: 'Task ownership tracking', phase: 1.1, status: 'ACTIVE', priority: 'HIGH', primaryUsers: ['CONSULTANT', 'SAFETY_MANAGER'], dataEntities: ['Task'], governanceReq: 'Approval Loops', reportReq: true, confidenceReq: 95, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-006', family: 'Platform Foundation', name: 'Rule Parameters / Admin Controls', purpose: 'System threshold configuration', phase: 1.2, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Config'], governanceReq: 'Version Control', reportReq: false, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-007', family: 'Platform Foundation', name: 'Platform Settings / Tenant Settings', purpose: 'Account specific customization', phase: 1.2, status: 'PLANNED', priority: 'LOW', primaryUsers: ['TENANT_ADMIN'], dataEntities: ['Tenant'], governanceReq: 'Local Admin', reportReq: false, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },

  // B. Core Safety / Compliance
  { id: 'MOD-008', family: 'Core Safety', name: 'Document Vault', purpose: 'Compliance record storage', phase: 1.1, status: 'ACTIVE', priority: 'HIGH', primaryUsers: ['DOCUMENT_REVIEWER'], dataEntities: ['Document'], governanceReq: 'Expiry Alerts', reportReq: true, confidenceReq: 90, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-009', family: 'Core Safety', name: 'Driver Qualification / DQ File Center', purpose: 'Driver compliance management', phase: 1.2, status: 'DEVELOPMENT', priority: 'CRITICAL', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Driver', 'Document'], governanceReq: 'Form Verification', reportReq: true, confidenceReq: 98, portalVisibility: 'SHARED', dependencies: ['MOD-008'] },
  { id: 'MOD-010', family: 'Core Safety', name: 'FMCSA / DOT Compliance Center', purpose: 'Safety rating and DOT maintenance', phase: 2.1, status: 'PLANNED', priority: 'CRITICAL', primaryUsers: ['CONSULTANT'], dataEntities: ['Carrier'], governanceReq: 'FMCSA Sync', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-011', family: 'Core Safety', name: 'Accident / Litigation Vault', purpose: 'Secure accident record management', phase: 2.2, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Accident', 'Legal'], governanceReq: 'Privilege Protection', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-012', family: 'Core Safety', name: 'Inspection / CSA / Violation Intelligence', purpose: 'Inspection data analysis', phase: 2.1, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['CONSULTANT'], dataEntities: ['Inspection'], governanceReq: 'Violation Trends', reportReq: true, confidenceReq: 95, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-013', family: 'Core Safety', name: 'Drug & Alcohol / SAP Workflow', purpose: 'Clearinghouse and testing management', phase: 2.2, status: 'PLANNED', priority: 'CRITICAL', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['TestResult'], governanceReq: 'HIPAA Compliance', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-014', family: 'Core Safety', name: 'Maintenance / DVIR / Repair Defense', purpose: 'Asset maintenance tracking', phase: 2.3, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Asset', 'Repair'], governanceReq: 'Signature Log', reportReq: true, confidenceReq: 90, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-015', family: 'Core Safety', name: 'Safety Training / Policy Acknowledgment', purpose: 'Learning management system', phase: 2.3, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['DRIVER'], dataEntities: ['TrainingRecord'], governanceReq: 'e-Signature', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-016', family: 'Core Safety', name: 'Safety Scorecards', purpose: 'Performance metrics visualization', phase: 2.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Scorecard'], governanceReq: 'Score Auditing', reportReq: true, confidenceReq: 95, portalVisibility: 'SHARED', dependencies: [] },

  // C. Workforce / Recruiting / Retention
  { id: 'MOD-017', family: 'Workforce', name: 'Driver Retention Truth Workspace', purpose: 'Turnover reality mapping', phase: 1.1, status: 'PREVIEW', priority: 'HIGH', primaryUsers: ['CONSULTANT'], dataEntities: ['Driver'], governanceReq: 'Retention Formula', reportReq: true, confidenceReq: 95, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-018', family: 'Workforce', name: 'Recruiting Campaign Center', purpose: 'Lead generation and ROI', phase: 3.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['RECRUITER'], dataEntities: ['Lead'], governanceReq: 'Ad Spend Audit', reportReq: true, confidenceReq: 85, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-019', family: 'Workforce', name: 'Applicant / Onboarding Center', purpose: 'Workflow from lead to hire', phase: 3.1, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['RECRUITER'], dataEntities: ['Applicant'], governanceReq: 'FCRA Compliance', reportReq: true, confidenceReq: 98, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-020', family: 'Workforce', name: 'Driver Profile Master Workspace', purpose: 'Single point of truth for drivers', phase: 1.2, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Driver'], governanceReq: 'PXI Security', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-021', family: 'Workforce', name: 'Experience / Position Fit Intelligence', purpose: 'Matching drivers to routes', phase: 3.2, status: 'PLANNED', priority: 'LOW', primaryUsers: ['RECRUITER'], dataEntities: ['Experience'], governanceReq: 'Bias Check', reportReq: true, confidenceReq: 80, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-022', family: 'Workforce', name: 'Driver Availability / Return-to-Work', purpose: 'Worker comp and leave tracking', phase: 3.2, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['LeaveRecord'], governanceReq: 'ADA compliance', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-023', family: 'Workforce', name: 'Retention Calendar Intelligence', purpose: 'Predictive calendar of critical milestones', phase: 3.3, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['CONSULTANT'], dataEntities: ['Milestone'], governanceReq: 'Alert Sequence', reportReq: true, confidenceReq: 90, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-024', family: 'Workforce', name: 'Recruiter / Source ROI Intelligence', purpose: 'Marketing efficiency analysis', phase: 3.3, status: 'PLANNED', priority: 'LOW', primaryUsers: ['RECRUITER'], dataEntities: ['ROI'], governanceReq: 'Attribution Model', reportReq: true, confidenceReq: 85, portalVisibility: 'CONSULTING', dependencies: [] },

  // D. Matrix / Intelligence / Corrective Action
  { id: 'MOD-025', family: 'Matrix Intelligence', name: 'Matrix Intelligence Command', purpose: 'Predictive risk command center', phase: 1.1, status: 'PREVIEW', priority: 'CRITICAL', primaryUsers: ['CONSULTANT'], dataEntities: ['RiskScore'], governanceReq: 'Algorithm Review', reportReq: true, confidenceReq: 98, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-026', family: 'Matrix Intelligence', name: 'Corrective Action Center', purpose: 'Closing the loop on safety drift', phase: 2.1, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Action'], governanceReq: 'Evidence Verification', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: ['MOD-005'] },
  { id: 'MOD-027', family: 'Matrix Intelligence', name: 'Evidence & Source Confidence Center', purpose: 'Tracking origin of trust', phase: 2.2, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['AUDITOR'], dataEntities: ['SourceMetaData'], governanceReq: 'Trust Scoring', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-028', family: 'Matrix Intelligence', name: 'AI / VP Intelligence Inspector', purpose: 'High-level pattern scanning', phase: 2.2, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Pattern'], governanceReq: 'Explainability', reportReq: true, confidenceReq: 95, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-029', family: 'Matrix Intelligence', name: 'Risk / Root Cause Analysis Center', purpose: 'Deeper dive into incidents', phase: 2.3, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['CONSULTANT'], dataEntities: ['RootCause'], governanceReq: 'Formal Method', reportReq: true, confidenceReq: 90, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-030', family: 'Matrix Intelligence', name: 'Watchlist / Radar Center', purpose: 'Monitoring high-risk entities', phase: 2.3, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['CONSULTANT'], dataEntities: ['Watchlist'], governanceReq: 'Escalation Logic', reportReq: true, confidenceReq: 95, portalVisibility: 'CONSULTING', dependencies: [] },

  // E. Operations / Fleet / Dispatch Intelligence
  { id: 'MOD-031', family: 'Operations', name: 'Carrier / MC Master Profile', purpose: 'Operating authority source', phase: 1.2, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Carrier'], governanceReq: 'Public Record Sync', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-032', family: 'Operations', name: 'Fleet / Asset Master', purpose: 'Truck and trailer repository', phase: 1.2, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['SAFETY_MANAGER'], dataEntities: ['Asset'], governanceReq: 'Lifecycle Log', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-033', family: 'Operations', name: 'Fleet Utilization / Revenue Matrix', purpose: 'Efficiency vs Safety monitoring', phase: 4.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['TENANT_ADMIN'], dataEntities: ['Revenue'], governanceReq: 'Revenue Audit', reportReq: true, confidenceReq: 95, portalVisibility: 'PORTAL', dependencies: [] },
  { id: 'MOD-034', family: 'Operations', name: 'Operations / Dispatch Workspace', purpose: 'Safety-aware dispatch console', phase: 4.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['CARRIER_ADMIN'], dataEntities: ['Dispatch'], governanceReq: 'Eligibility Blocking', reportReq: true, confidenceReq: 99, portalVisibility: 'PORTAL', dependencies: [] },
  { id: 'MOD-035', family: 'Operations', name: 'Load / Trip / Dispatch Evidence', purpose: 'Linking trips to document truth', phase: 4.2, status: 'PLANNED', priority: 'LOW', primaryUsers: ['AUDITOR'], dataEntities: ['TripRecord'], governanceReq: 'Matching Logic', reportReq: true, confidenceReq: 95, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-036', family: 'Operations', name: 'Omni Right-Click Action System', purpose: 'Cross-module rapid action tool', phase: 4.2, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Interaction'], governanceReq: 'Workflow Trace', reportReq: false, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-037', family: 'Operations', name: 'Map / Geography Intelligence', purpose: 'Spatial risk visualization', phase: 4.3, status: 'PLANNED', priority: 'LOW', primaryUsers: ['CONSULTANT'], dataEntities: ['GeoPoint'], governanceReq: 'Privacy Masking', reportReq: true, confidenceReq: 90, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-038', family: 'Operations', name: 'Smart Route / Fuel / HOS Intelligence', purpose: 'Optimizing for safety hours', phase: 4.3, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['DRIVER'], dataEntities: ['Route'], governanceReq: 'Hours Prediction', reportReq: true, confidenceReq: 95, portalVisibility: 'SHARED', dependencies: [] },

  // F. Reports / Exports / Executive Intelligence
  { id: 'MOD-039', family: 'Reports', name: 'Report Studio', purpose: 'Custom report builder', phase: 1.1, status: 'ALPHA', priority: 'HIGH', primaryUsers: ['CONSULTANT'], dataEntities: ['Report'], governanceReq: 'Data Lineage', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-040', family: 'Reports', name: 'Export Center (PPT/PDF/XLS)', purpose: 'Stakeholder file generation', phase: 1.1, status: 'BETA', priority: 'HIGH', primaryUsers: ['CONSULTANT', 'SAFETY_MANAGER'], dataEntities: ['Export'], governanceReq: 'Access Policy', reportReq: false, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-041', family: 'Reports', name: 'Executive Board / VP Library', purpose: 'High-level summaries', phase: 5.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Summary'], governanceReq: 'Presentation Logic', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-042', family: 'Reports', name: 'Data Lineage / Source Explanation', purpose: 'Understanding the why', phase: 5.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['AUDITOR'], dataEntities: ['Lineage'], governanceReq: 'Footnote Mapping', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-043', family: 'Reports', name: 'Dashboard / KPI Drilldown Engine', purpose: 'Interactive live monitoring', phase: 5.2, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['CONSULTANT', 'SAFETY_MANAGER'], dataEntities: ['KPI'], governanceReq: 'Real-time Guardrails', reportReq: true, confidenceReq: 98, portalVisibility: 'SHARED', dependencies: [] },

  // G. Integrations / Backend / API
  { id: 'MOD-044', family: 'Integrations', name: 'Secure API Integration Center', purpose: 'External pipe management', phase: 1.1, status: 'ACTIVE', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Integration'], governanceReq: 'Secret Masking', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-045', family: 'Integrations', name: 'FMCSA / SAFER / CSA Integration', purpose: 'Primary regulator sync', phase: 2.1, status: 'DEVELOPMENT', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['CarrierRecord'], governanceReq: 'Sync Interval', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-046', family: 'Integrations', name: 'ELD / Telematics Integration', purpose: 'Live asset sync', phase: 2.1, status: 'DEVELOPMENT', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['ELD_Log'], governanceReq: 'Stream Integrity', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-047', family: 'Integrations', name: 'Google Maps / Routes / Places', purpose: 'Geo intelligence provider', phase: 3.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['MapData'], governanceReq: 'API Quota', reportReq: false, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-048', family: 'Integrations', name: 'Weather / Traffic / Construction', purpose: 'Environmental risk data', phase: 4.1, status: 'PLANNED', priority: 'LOW', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['WeatherLog'], governanceReq: 'Source Diversification', reportReq: false, confidenceReq: 80, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-049', family: 'Integrations', name: 'OCR / Document Parsing', purpose: 'Turning images to data', phase: 1.1, status: 'ACTIVE', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['OCRExtract'], governanceReq: 'Regex Verification', reportReq: true, confidenceReq: 98, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-050', family: 'Integrations', name: 'Communication Proxy (Email/SMS)', purpose: 'Masked notification engine', phase: 2.2, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Messsage'], governanceReq: 'Opt-out Registry', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },

  // H. Data Administration
  { id: 'MOD-051', family: 'Data Admin', name: 'Firestore Schema / Model Center', purpose: 'Structural integrity monitoring', phase: 1.1, status: 'ACTIVE', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Schema'], governanceReq: 'Rule Deploy Trace', reportReq: false, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-052', family: 'Data Admin', name: 'Data Import / Migration Center', purpose: 'Bulk data ingestion', phase: 6.1, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['MigrationJob'], governanceReq: 'Checksum Verify', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-053', family: 'Data Admin', name: 'Data Export / Portability Center', purpose: 'GDPR / CCPA / Bulk exit', phase: 6.1, status: 'PLANNED', priority: 'LOW', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['ExportJob'], governanceReq: 'Identity Verify', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-054', family: 'Data Admin', name: 'Reset / Purge Administration', purpose: 'Emergency data clearing', phase: 6.2, status: 'PLANNED', priority: 'CRITICAL', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['PurgeLog'], governanceReq: 'Dual Approval', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-055', family: 'Data Admin', name: 'Source Confidence Control', purpose: 'Overriding AI precision scores', phase: 2.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['CONSULTANT'], dataEntities: ['ConfidenceSetting'], governanceReq: 'Bias Report', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },

  // I. Future Business / SaaS
  { id: 'MOD-056', family: 'Business Ops', name: 'Subscription / Billing', purpose: 'Platform monetization', phase: 7.1, status: 'PLANNED', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Invoice'], governanceReq: 'Stripe Metadata Sync', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
  { id: 'MOD-057', family: 'Business Ops', name: 'Support / Admin Ticket Center', purpose: 'Internal issue resolution', phase: 7.1, status: 'PLANNED', priority: 'LOW', primaryUsers: ['CONSULTANT'], dataEntities: ['Ticket'], governanceReq: 'SLA Tracking', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-058', family: 'Business Ops', name: 'Help / Knowledge Center', purpose: 'User documentation', phase: 7.2, status: 'PLANNED', priority: 'LOW', primaryUsers: ['CONSULTANT', 'SAFETY_MANAGER'], dataEntities: ['Article'], governanceReq: 'Version Control', reportReq: false, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-059', family: 'Business Ops', name: 'Notification / Alert Center', purpose: 'Global alert bus', phase: 2.2, status: 'PLANNED', priority: 'HIGH', primaryUsers: ['CONSULTANT', 'SAFETY_MANAGER'], dataEntities: ['Notification'], governanceReq: 'Priority Queue', reportReq: true, confidenceReq: 100, portalVisibility: 'SHARED', dependencies: [] },
  { id: 'MOD-060', family: 'Business Ops', name: 'System Health Monitoring', purpose: 'Uptime and Latency dashboard', phase: 1.1, status: 'ACTIVE', priority: 'MEDIUM', primaryUsers: ['PLATFORM_OWNER'], dataEntities: ['Metric'], governanceReq: 'Real-time Ping', reportReq: true, confidenceReq: 100, portalVisibility: 'CONSULTING', dependencies: [] },
];

export const MOCK_REGULATORY_CONNECTIONS: RegulatoryConnection[] = [
  {
    connectionId: 'CONN-001',
    tenantId: 'TNT-101',
    carrierId: 'CAR-501',
    provider: 'FMCSA_PORTAL',
    accessType: 'Company Official',
    status: 'Access Confirmed',
    authorizedRoles: ['PLATFORM_OWNER', 'CONSULTANT', 'CARRIER_ADMIN'],
    sourceConfidence: 100,
    missingData: [],
    ownerUserId: 'USR-003',
    auditRequired: true,
    nextAction: 'Quarterly Audit Review',
    lastReviewDate: '2026-05-01',
    nextReviewDate: '2026-08-01',
    dotNumber: '1234567',
    companyOfficialStatus: 'VERIFIED',
    loginGovStatus: 'READY',
    authorizedContact: 'John Tenant'
  },
  {
    connectionId: 'CONN-002',
    tenantId: 'TNT-101',
    carrierId: 'CAR-502',
    provider: 'FMCSA_PORTAL',
    accessType: 'Associate Access',
    status: 'Login.gov Setup Needed',
    authorizedRoles: ['CONSULTANT'],
    sourceConfidence: 60,
    missingData: ['Associate Authorization Form', 'Login.gov Email Verification'],
    ownerUserId: 'USR-002',
    auditRequired: true,
    nextAction: 'Follow up with Carrier Admin',
    lastReviewDate: '2026-05-10',
    nextReviewDate: '2026-05-20',
    dotNumber: '7654321',
    companyOfficialStatus: 'PENDING',
    loginGovStatus: 'INCOMPLETE'
  },
  {
    connectionId: 'CONN-003',
    tenantId: 'TNT-101',
    carrierId: 'CAR-501',
    provider: 'CLEARINGHOUSE',
    accessType: 'C/TPA Workflow',
    status: 'Ready',
    authorizedRoles: ['CONSULTANT', 'SAFETY_MANAGER'],
    sourceConfidence: 95,
    missingData: [],
    ownerUserId: 'USR-003',
    auditRequired: true,
    nextAction: 'Annual Limited Query Batch',
    lastReviewDate: '2026-04-15',
    nextReviewDate: '2026-10-15',
    ctpaDesignation: 'ACTIVE',
    queryPlanStatus: 'ACTIVE',
    queryBalance: 142,
    annualQueryDueDate: '2026-12-31',
    generalConsentStatus: 'VERIFIED'
  },
  {
    connectionId: 'CONN-004',
    tenantId: 'TNT-101',
    carrierId: 'CAR-502',
    provider: 'CLEARINGHOUSE',
    accessType: 'C/TPA Workflow',
    status: 'C/TPA Designation Needed',
    authorizedRoles: ['CONSULTANT'],
    sourceConfidence: 40,
    missingData: ['C/TPA Designation in Portal'],
    ownerUserId: 'USR-002',
    auditRequired: true,
    nextAction: 'Submit Designation Request',
    lastReviewDate: '2026-05-12',
    nextReviewDate: '2026-05-15',
    ctpaDesignation: 'PENDING',
    queryPlanStatus: 'MISSING'
  }
];

export const MOCK_DRIVERS: Driver[] = [
  {
    driverId: 'DRV-001',
    tenantId: 'TNT-101',
    carrierId: 'CAR-501',
    name: 'James Logan',
    email: 'review-1he3974@example.invalid',
    cdlNumber: 'CDL-123456',
    cdlStatus: 'ACTIVE',
    medCardStatus: 'VALID',
    mvrStatus: 'CLEAR',
    clearinghouseStatus: 'READY',
    employmentVerification: 'COMPLETED',
    roadTestStatus: 'PASSED',
    lastAnnualReview: '2026-01-10',
    missingDocs: [],
    sourceConfidence: 100,
    nextAction: 'Routine Monitoring',
    reviewerId: 'USR-002'
  },
  {
    driverId: 'DRV-002',
    tenantId: 'TNT-101',
    carrierId: 'CAR-501',
    name: 'Robert Miller',
    email: 'review-1eam0fi@example.invalid',
    cdlNumber: 'CDL-778899',
    cdlStatus: 'ACTIVE',
    medCardStatus: 'EXPIRING',
    mvrStatus: 'NEEDS_UPDATE',
    clearinghouseStatus: 'PENDING_CONSENT',
    employmentVerification: 'PENDING',
    roadTestStatus: 'PASSED',
    missingDocs: ['Annual MVR Release', 'Med Card Update'],
    sourceConfidence: 85,
    nextAction: 'Send Document Reminder',
    reviewerId: 'USR-002'
  },
  {
    driverId: 'DRV-003',
    tenantId: 'TNT-101',
    carrierId: 'CAR-502',
    name: 'Elena Vance',
    email: 'review-pprsgt@example.invalid',
    cdlNumber: 'CDL-445566',
    cdlStatus: 'ACTIVE',
    medCardStatus: 'EXPIRED',
    mvrStatus: 'REVIEW_REQUIRED',
    clearinghouseStatus: 'SAFETY_HOLD',
    employmentVerification: 'INCOMPLETE',
    roadTestStatus: 'PASSED',
    missingDocs: ['Current Med Card', 'Previous Employer VOE'],
    sourceConfidence: 92,
    nextAction: 'Mark Out of Service',
    reviewerId: 'USR-002'
  }
];
