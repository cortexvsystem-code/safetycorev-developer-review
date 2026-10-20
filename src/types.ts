/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * SafetyCoreV Multi-Tenant Foundation Data Model
 * Prepared for future Firestore integration.
 */

export type Role = 
  | 'PLATFORM_OWNER' 
  | 'MASTER_ADMIN'
  | 'INTERNAL_CONSULTANT'
  | 'TENANT_OWNER'
  | 'TENANT_ADMIN' 
  | 'CARRIER_ADMIN' 
  | 'SAFETY_MANAGER' 
  | 'COMPLIANCE_MANAGER' 
  | 'DOCUMENT_REVIEWER' 
  | 'AUDITOR' 
  | 'DRIVER'
  | 'APPLICANT'
  | 'RECRUITER'
  | 'CONSULTANT';

export interface PlatformUserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  roleLabel: string;
  accountStatus: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'ARCHIVED';
  platformAccess: boolean;
  tenantAccess: string[]; // List of tenantIds
  carrierAccess: string[]; // List of carrierIds
  defaultWorkspace: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
  sourceConfidence: number;
  auditRequired: boolean;
}

export interface TenantMembership {
  id: string;
  tenantId: string;
  userId: string;
  role: Role;
  permissions: string[];
  carrierIds: string[];
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface CarrierAccess {
  id: string;
  tenantId: string;
  carrierId: string;
  userId: string;
  accessLevel: 'READ' | 'WRITE' | 'ADMIN';
  permissions: string[];
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = 
  | 'NEW_DETECTED'
  | 'ASSIGNED'
  | 'IN_REVIEW'
  | 'NEEDS_CORRECTION'
  | 'CORRECTION_SUBMITTED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'REOPENED'
  | 'ESCALATED'
  | 'COMPLETED'
  | 'ARCHIVED';

export interface PlatformUser {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

export interface Tenant {
  id: string;
  tenantId: string;
  tenantName: string;
  tenantType: 'RENTAL' | 'ENTERPRISE' | 'INTERNAL' | 'GOVERNMENT';
  status: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
  primaryContactName: string;
  primaryContactEmail: string;
  assignedConsultantId: string;
  carrierCount: number;
  driverCount: number;
  assetCount: number;
  documentCount: number;
  openTaskCount: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  sourceConfidence: number;
  createdAt: string;
  updatedAt: string;
}

export interface CarrierProfile {
  id: string;
  tenantId: string;
  carrierId: string;
  legalName: string;
  dbaName: string;
  usdotNumber: string;
  mcNumber: string;
  carrierStatus: 'ACTIVE' | 'SUSPENDED' | 'OUT_OF_SERVICE';
  terminalCount: number;
  driverCount: number;
  truckCount: number;
  trailerCount: number;
  assignedConsultantId: string;
  safetyManagerName: string;
  carrierAdminEmail: string;
  complianceStatus: 'SATISFACTORY' | 'CONDITIONAL' | 'UNSATISFACTORY' | 'NOT_RATED';
  sourceConfidence: number;
  createdAt: string;
  updatedAt: string;
}

export interface ModuleDef {
  id: string;
  family: string;
  name: string;
  purpose: string;
  phase: number | string;
  status: 'ACTIVE' | 'PLANNED' | 'DEVELOPMENT' | 'ALPHA' | 'BETA' | 'PREVIEW';
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  primaryUsers: Role[];
  dataEntities: string[];
  governanceReq: string;
  reportReq: boolean;
  confidenceReq: number;
  portalVisibility: 'CONSULTING' | 'PORTAL' | 'SHARED';
  dependencies: string[];
}

export interface ResponsibilityTask {
  taskId: string;
  tenantId: string;
  carrierId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  ownerId: string;
  reviewerId?: string;
  approverId?: string;
  dueDate: string;
  createdAt: string;
  auditLogId: string;
  sourceConfidence: number; // 0-100
}

export interface DocumentRecord {
  documentId: string;
  tenantId: string;
  carrierId: string;
  title: string;
  type: 'DQ_FILE' | 'HOS' | 'MAINTENANCE' | 'INSURANCE' | 'ACCIDENT' | 'CDL' | 'MED_CARD' | 'MVR' | 'CLEARINGHOUSE_CONSENT';
  status: 'PENDING' | 'VERIFIED' | 'EXPIRED' | 'REJECTED';
  source: 'MANUAL_UPLOAD' | 'API_SYNC' | 'AI_EXTRACTED';
  confidence: number;
  missingData: string[];
  lastActionDate: string;
  nextAction?: string;
  reviewerId?: string;
}

export interface RegulatoryConnection {
  connectionId: string;
  tenantId: string;
  carrierId: string;
  provider: 'FMCSA_PORTAL' | 'CLEARINGHOUSE' | 'SAFER' | 'SMS' | 'SAMSARA' | 'MOTIVE' | 'GEOTAB' | 'GOOGLE_MAPS' | 'WEATHER' | 'OCR' | 'PAYROLL' | 'RECRUITING';
  accessType: string;
  status: string;
  authorizedRoles: Role[];
  sourceConfidence: number;
  missingData: string[];
  ownerUserId: string;
  auditRequired: boolean;
  nextAction: string;
  lastReviewDate: string;
  nextReviewDate: string;
  
  // Extended fields
  dotNumber?: string;
  mcNumber?: string;
  companyOfficialStatus?: string;
  associateStatus?: string;
  loginGovStatus?: string;
  dotPinStatus?: string;
  authorizedContact?: string;
  
  // Clearinghouse fields
  ctpaDesignation?: string;
  queryPlanStatus?: string;
  queryBalance?: number;
  annualQueryDueDate?: string;
  generalConsentStatus?: string;
  preEmploymentQueryStatus?: string;
  driverConsentStatus?: string;
  sapWorkflowStatus?: string;
  evidencePlaceholder?: string;
}

export interface Driver {
  driverId: string;
  tenantId: string;
  carrierId: string;
  name: string;
  email: string;
  cdlNumber: string;
  cdlStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  medCardStatus: 'VALID' | 'EXPIRING' | 'EXPIRED';
  mvrStatus: 'CLEAR' | 'REVIEW_REQUIRED' | 'NEEDS_UPDATE';
  clearinghouseStatus: 'READY' | 'PENDING_CONSENT' | 'PROHIBITED' | 'SAFETY_HOLD' | 'RTD_SAP_REVIEW' | 'SOURCE_PENDING';
  employmentVerification: 'COMPLETED' | 'PENDING' | 'INCOMPLETE';
  roadTestStatus: 'PASSED' | 'PENDING' | 'EXEMPT';
  lastAnnualReview?: string;
  missingDocs: string[];
  sourceConfidence: number;
  nextAction: string;
  reviewerId?: string;
}

export interface AuditLog {
  auditLogId: string;
  timestamp: string;
  userId: string;
  tenantId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, any>;
}

// Future Firestore structural comments (as requested)
/**
 * FUTURE FIRESTORE COLLECTION MODEL:
 * 
 * /platformUsers/{userId}
 * /tenants/{tenantId}
 * /tenants/{tenantId}/memberships/{userId}
 * /tenants/{tenantId}/carriers/{carrierId}
 * /tenants/{tenantId}/carriers/{carrierId}/drivers/{driverId}
 * /tenants/{tenantId}/carriers/{carrierId}/assets/{assetId}
 * /tenants/{tenantId}/carriers/{carrierId}/documents/{documentId}
 * /tenants/{tenantId}/carriers/{carrierId}/tasks/{taskId}
 * /tenants/{tenantId}/carriers/{carrierId}/correctiveActions/{actionId}
 * /tenants/{tenantId}/auditLogs/{auditLogId}
 * /tenants/{tenantId}/reports/{reportId}
 * /tenants/{tenantId}/integrations/{integrationId}
 */
