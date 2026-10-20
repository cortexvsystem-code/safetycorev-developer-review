/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './lib/firebase';
import { AppProvider } from './context';
import { RootLayout } from './Layout';
import { Login } from './components/Login';
import { ProfilePending } from './components/ProfilePending';
import { Loader2, Shield } from 'lucide-react';
import { PlatformUserProfile } from './types';
import { 
  ExecutiveCommandCenter, 
  TenantCarrierManager, 
  AccessControl, 
  AuditVault, 
  ResponsibilityWorkflow, 
  DocumentVault, 
  MatrixIntelligencePlaceholder, 
  RetentionTruthPlaceholder, 
  ReportStudio, 
  Integrations,
  ModuleRegistry,
  DriverComplianceCenter,
  TenantCarrierBootstrap
} from './pages';
import { CarrierLifecycleCommandCenter, DriverAcquisitionCommandCenter, DriverMasterCommandCenter, FleetMaintenanceCommandCenter, SafetyComplianceOperations, RetentionTruthEnterprise, MatrixIntelligenceEnterprise, ReportStudioEnterprise } from './phase3b';
import { CompaniesCarriers, CarrierWorkspace, DriverWorkspace, TenantExperience, BulkDocumentIntake } from './phase4';
import { PortfolioCommandV2, CompaniesCarriersV2, TenantLaunchStudio, CarrierWorkspaceV2, DriverWorkspaceV2, OcrDiscovery, MaintenanceCommandV2, AssetWorkspaceV2, TenantAccessV2, MobileOperationsV2 } from './phase4b';
import { ComplianceRequirementEngine } from './phase4c';
import { CarrierLifecycle360Simulator } from './phase4d';
import { DailyOperationsCommandCenter, CarrierOnboardingOperations, OperationalModule, DocumentIntakeOperations } from './phase4e';
import { DriverOperationsIndex, DriverWorkspace360 } from './phase4f';
import { DriverRecruitingCommand, DriverRecruitingWorkspace, ApplicantDriverApplication } from './phase4g';
import { DriverApplicationPortalV2, GlobalDriverDocumentIntake, DriverLifecycleProcessV2, PaperApplicationWorkspace } from './phase4h';
import { CarrierExperience360 } from './phase4i';
import { AuditComplianceCommand } from './phaseAuditR3';
import { DriverDqBinderView, UnitPermitBookView } from './recovery';
import { DriverExitPortal } from './driverSeparation';
import { PortfolioSafetyCommand, CompaniesR3, MasterDataR3, RiskIntelligenceR3, TrainingHubR3, DqCenterR3, FmcsaCenterR3, MaintenanceHubR3, FleetAssetHubR3, AccidentsHubR3, DrugAlcoholHubR3, CorrectiveActionHubR3, HosHubR3, VoeHubR3, RetentionHubR3, ReportsHubR3, AccessHubR3, DocumentsHubR3, AutomationCenterR3 } from './r3core';
import { MyWorkHubV7, PermitBooksHubV7, PlatformSettingsHubV7 } from './navigationV7';
import { CarrierOperatingSystemR8 } from './r8OperatingSystems';
import { DriverApplicationMasterWorkspace } from './driverApplicationMasterWorkspace';
import { CanonicalHiringWorkspace } from './hiringWorkspace';
import { PhaseOneOperationsShell } from './components/workspace/PhaseOneOperationsShell';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlatformUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<any>(null);
  const publicPath=typeof window!=='undefined'?window.location.pathname:'';
  const publicSearch=typeof window!=='undefined'?new URLSearchParams(window.location.search):new URLSearchParams();
  const publicDriverSurface=(publicPath.startsWith('/driver-exit/')||(publicPath.startsWith('/driver-application/')&&publicSearch.get('staff')!=='1'));

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser && db) {
        setProfileLoading(true);
        setProfileError(null);
        try {
          const docRef = doc(db, "platformUsers", firebaseUser.uid);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            setProfile(docSnap.data() as PlatformUserProfile);
          } else {
            console.log("No such profile document!");
            setProfile(null);
          }
        } catch (error) {
          console.error("Error fetching profile:", error);
          setProfileError(error);
        } finally {
          setProfileLoading(false);
        }
      } else {
        setProfile(null);
      }
      
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (publicDriverSurface) {
    return <BrowserRouter><Routes><Route path="/driver-application/:driverId" element={<DriverApplicationPortalV2 />} /><Route path="/driver-exit/:driverId" element={<DriverExitPortal />} /></Routes></BrowserRouter>;
  }

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 flex-col gap-4 text-center">
        <div className="w-12 h-12 bg-slate-900 rounded flex items-center justify-center shadow-lg">
          <Shield className="text-white w-7 h-7" />
        </div>
        <div className="flex items-center gap-2 text-slate-400 font-mono text-[10px] tracking-widest">
          <Loader2 className="w-3 h-3 animate-spin text-indigo-500" />
          <span>VERIFYING_SECURE_VAULT_SESSION...</span>
        </div>
      </div>
    );
  }

  if (!isFirebaseConfigured || !user) {
    return <Login />;
  }

  if (!profile && !profileLoading) {
    return (
      <ProfilePending 
        email={user.email} 
        uid={user.uid} 
        status={profileError ? 'ERROR' : 'MISSING'} 
      />
    );
  }

  if (profileLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-900 flex-col gap-4">
        <Shield size={32} className="text-indigo-400 animate-pulse" />
        <p className="text-[9px] font-mono text-slate-500 uppercase tracking-[0.3em]">Resolving_Governance_Profile...</p>
      </div>
    );
  }

  return (
    <AppProvider profile={profile}>
      <BrowserRouter>
        <RootLayout>
          <Routes>
            <Route path="/" element={<PortfolioSafetyCommand />} />
            <Route path="/carrier-command" element={<CompaniesR3 />} />
            <Route path="/my-work" element={<MyWorkHubV7 />} />
            <Route path="/tenants" element={<TenantCarrierManager />} />
            <Route path="/access" element={<AccessHubR3 />} />
            <Route path="/audit" element={<AuditComplianceCommand />} />
            <Route path="/workflow" element={<ResponsibilityWorkflow />} />
            <Route path="/documents" element={<DocumentsHubR3 />} />
            <Route path="/drivers" element={<DriverOperationsIndex />} />
            <Route path="/recruiting" element={<DriverApplicationMasterWorkspace />} />
            <Route path="/phase-one/*" element={<PhaseOneOperationsShell />} />
            <Route path="/driver-process/:driverId" element={<DriverLifecycleProcessV2 />} />
            <Route path="/driver-application/:driverId" element={<DriverApplicationPortalV2 />} />
            <Route path="/paper-application/:driverId" element={<PaperApplicationWorkspace />} />
            <Route path="/driver-exit/:driverId" element={<DriverExitPortal />} />
            <Route path="/carrier-lifecycle" element={<CarrierLifecycleCommandCenter />} />
            <Route path="/driver-acquisition" element={<DriverAcquisitionCommandCenter />} />
            <Route path="/driver-master" element={<DriverMasterCommandCenter />} />
            <Route path="/fleet-maintenance" element={<FleetMaintenanceCommandCenter />} />
            <Route path="/safety-ops" element={<SafetyComplianceOperations />} />
            <Route path="/matrix" element={<RiskIntelligenceR3 />} />
            <Route path="/retention" element={<RetentionHubR3 />} />
            <Route path="/reports" element={<ReportsHubR3 />} />
            <Route path="/integrations" element={<Integrations />} />
            <Route path="/registry" element={<ModuleRegistry />} />
            <Route path="/bootstrap" element={<TenantCarrierBootstrap />} />
            <Route path="/companies" element={<CompaniesR3 />} />
            <Route path="/carrier/:carrierId" element={<DriverApplicationMasterWorkspace />} />
            <Route path="/carriers/:carrierId" element={<DriverApplicationMasterWorkspace />} />
            <Route path="/carriers/:carrierId/recruiting" element={<DriverApplicationMasterWorkspace />} />
            <Route path="/carriers/:carrierId/drivers" element={<DriverOperationsIndex />} />
            <Route path="/carriers/:carrierId/applicants/:driverId" element={<CanonicalHiringWorkspace />} />
            <Route path="/carriers/:carrierId/applicants/:driverId/application" element={<DriverApplicationPortalV2 />} />
            <Route path="/carriers/:carrierId/drivers/:driverId" element={<DriverWorkspace360 />} />
            <Route path="/carriers/:carrierId/drivers/:driverId/dq" element={<DriverWorkspace360 />} />
            <Route path="/carriers/:carrierId/drivers/:driverId/mvr" element={<DriverWorkspace360 />} />
            <Route path="/carriers/:carrierId/drivers/:driverId/hos" element={<DriverWorkspace360 />} />
            <Route path="/carriers/:carrierId/drivers/:driverId/safety" element={<DriverWorkspace360 />} />
            <Route path="/carriers/:carrierId/drivers/:driverId/fleet" element={<DriverWorkspace360 />} />
            <Route path="/carriers/:carrierId/drivers/:driverId/employment" element={<DriverWorkspace360 />} />
            <Route path="/carrier-portal/:carrierId" element={<DriverApplicationMasterWorkspace />} />
            <Route path="/driver-workspace/:driverId" element={<DriverWorkspace360 />} />
            <Route path="/carrier/:carrierId/driver/:driverId" element={<DriverWorkspace360 />} />
            <Route path="/tenant-preview" element={<CarrierExperience360 />} />
            <Route path="/intake" element={<OcrDiscovery />} />
            <Route path="/implementation" element={<CarrierOnboardingOperations />} />
            <Route path="/maintenance-center" element={<MaintenanceCommandV2 />} />
            <Route path="/asset/:unitId" element={<AssetWorkspaceV2 />} />
            <Route path="/mobile" element={<MobileOperationsV2 />} />
            <Route path="/compliance-engine" element={<ComplianceRequirementEngine />} />
            <Route path="/lifecycle-simulator" element={<CarrierLifecycle360Simulator />} />
            <Route path="/automation-center" element={<AutomationCenterR3 />} />
            <Route path="/trucks" element={<FleetAssetHubR3 kind="trucks" />} />
            <Route path="/trailers" element={<FleetAssetHubR3 kind="trailers" />} />
            <Route path="/maintenance" element={<MaintenanceHubR3 />} />
            <Route path="/dvir-defects" element={<MaintenanceHubR3 />} />
            <Route path="/permit-books" element={<PermitBooksHubV7 />} />
            <Route path="/dq-files" element={<DqCenterR3 />} />
            <Route path="/dot-inspections" element={<FmcsaCenterR3 />} />
            <Route path="/accidents" element={<AccidentsHubR3 />} />
            <Route path="/drug-alcohol" element={<DrugAlcoholHubR3 />} />
            <Route path="/sap-rtd" element={<DrugAlcoholHubR3 />} />
            <Route path="/training" element={<TrainingHubR3 />} />
            <Route path="/voe" element={<VoeHubR3 />} />
            <Route path="/hos-eld" element={<HosHubR3 />} />
            <Route path="/corrective-actions" element={<CorrectiveActionHubR3 />} />
            <Route path="/applications" element={<DriverApplicationMasterWorkspace />} />
            <Route path="/document-intake" element={<DocumentIntakeOperations />} />
            <Route path="/driver-start" element={<DriverApplicationMasterWorkspace />} />
            <Route path="/driver-intake" element={<GlobalDriverDocumentIntake />} />
            <Route path="/driver-dq-binder/:driverId" element={<DriverDqBinderView />} />
            <Route path="/unit-permit-book/:unitId" element={<UnitPermitBookView />} />
            <Route path="/master-data" element={<MasterDataR3 />} />
            <Route path="/platform-settings" element={<PlatformSettingsHubV7 />} />
          </Routes>
        </RootLayout>
      </BrowserRouter>
    </AppProvider>
  );
}
