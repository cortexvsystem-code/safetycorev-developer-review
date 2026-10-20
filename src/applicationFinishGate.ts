export type CanonicalCarrierScope = {
  requestedCarrierId: string;
  canonicalCarrierId: string;
  status: 'GLOBAL' | 'AUTHORIZED' | 'REJECTED';
  rejectedCarrierId?: string;
};

export function resolveCanonicalCarrierScope(
  routeCarrierId: string | undefined,
  queryCarrierId: string | null | undefined,
  authorizedCarrierIds: string[],
  sourceReady: boolean,
): CanonicalCarrierScope {
  const requestedCarrierId = String(routeCarrierId || queryCarrierId || '').trim();
  if (!sourceReady) return { requestedCarrierId, canonicalCarrierId: '', status: requestedCarrierId ? 'REJECTED' : 'GLOBAL' };
  if (!requestedCarrierId) return { requestedCarrierId: '', canonicalCarrierId: '', status: 'GLOBAL' };
  if (authorizedCarrierIds.includes(requestedCarrierId)) {
    return { requestedCarrierId, canonicalCarrierId: requestedCarrierId, status: 'AUTHORIZED' };
  }
  return { requestedCarrierId, canonicalCarrierId: '', status: 'REJECTED', rejectedCarrierId: requestedCarrierId };
}

export function clearRejectedCarrierSearch(search: string) {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  ['carrierId', 'driverId', 'applicationId', 'hiringCycleId', 'staff', 'focusSection'].forEach(key => q.delete(key));
  return q.toString();
}

export function canonicalApplicationRecoveryPath(pathname: string, search: string) {
  const safeSearch = clearRejectedCarrierSearch(search);
  return `/recruiting${safeSearch ? `?${safeSearch}` : ''}`;
}

export function isCanonicalApplicationShellPath(pathname: string) {
  return pathname === '/recruiting'
    || pathname === '/applications'
    || pathname === '/driver-start'
    || /^\/(?:carrier|carrier-portal|carriers)\/[^/]+$/.test(pathname)
    || /^\/carriers\/[^/]+\/recruiting\/?$/.test(pathname)
    || /^\/carriers\/[^/]+\/applicants\/[^/]+\/application\/?$/.test(pathname)
    || /^\/driver-application\/[^/]+\/?$/.test(pathname);
}

export function applicationTruthLabels() {
  return {
    applicationComplete: 'APPLICATION COMPLETE',
    safetyApproved: 'SAFETY APPROVED',
    hireApproved: 'HIRE APPROVED',
    dispatchReady: 'DISPATCH READY',
  } as const;
}
