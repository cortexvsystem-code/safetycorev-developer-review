import { createContext, useContext, useState, ReactNode } from 'react';
import { Tenant, CarrierProfile, PlatformUserProfile } from './types';
import { MOCK_TENANTS, MOCK_CARRIER_PROFILES } from './mockData';

interface AppContextType {
  activeTenant: Tenant | null;
  activeCarrier: CarrierProfile | null;
  setActiveTenant: (tenant: Tenant | null) => void;
  setActiveCarrier: (carrier: CarrierProfile | null) => void;
  selectedItem: any | null;
  setSelectedItem: (item: any | null) => void;
  platformProfile: PlatformUserProfile | null;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ 
  children, 
  profile 
}: { 
  children: ReactNode; 
  profile: PlatformUserProfile | null;
}) {
  // R8: Portfolio/Admin opens unscoped. Carrier selection is deliberate and persists as scope.
  const [activeTenant, setActiveTenant] = useState<Tenant | null>(null);
  const [activeCarrier, setActiveCarrier] = useState<CarrierProfile | null>(null);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);

  const handleSetTenant = (tenant: Tenant | null) => {
    setActiveTenant(tenant);
    // Reset carrier when tenant changes if carrier doesn't belong
    if (activeCarrier && tenant && activeCarrier.tenantId !== tenant.tenantId) {
      setActiveCarrier(null);
    }
  };

  return (
    <AppContext.Provider 
      value={{ 
        activeTenant, 
        activeCarrier, 
        setActiveTenant: handleSetTenant, 
        setActiveCarrier,
        selectedItem,
        setSelectedItem,
        platformProfile: profile
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
}
