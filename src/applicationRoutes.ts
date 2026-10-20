export type StaffApplicationRouteInput = {
  carrierId: string;
  driverId: string;
  applicationId?: string | null;
  origin?: string;
  print?: boolean;
  focusSection?: string;
};

function segment(value: string) { return encodeURIComponent(String(value || '').trim()); }

export function applicantWorkspacePath(carrierId: string, driverId: string, query: Record<string, string | undefined> = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  const search = params.toString();
  return `/carriers/${segment(carrierId)}/applicants/${segment(driverId)}${search ? `?${search}` : ''}`;
}

export function staffApplicationPath(input: StaffApplicationRouteInput) {
  const params = new URLSearchParams();
  params.set('staff', '1');
  if (input.origin) params.set('origin', input.origin);
  if (input.applicationId) params.set('applicationId', input.applicationId);
  if (input.print) params.set('print', '1');
  if (input.focusSection) params.set('focusSection', input.focusSection);
  // No applicationId means "current open application" and must be server-resolved.
  return `/carriers/${segment(input.carrierId)}/applicants/${segment(input.driverId)}/application?${params.toString()}`;
}

export function driverProcessPath(carrierId: string, driverId: string, query: Record<string, string | undefined> = {}) {
  return applicantWorkspacePath(carrierId, driverId, query);
}

export function parseRouteForTest(path: string) {
  const url = new URL(path, 'https://safetycorev.test');
  return { pathname: url.pathname, search: Object.fromEntries(url.searchParams.entries()) };
}
