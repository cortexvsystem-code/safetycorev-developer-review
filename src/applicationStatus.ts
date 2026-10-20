export const OPEN_APPLICATION_STATUSES = [
  'DRAFT',
  'IN_PROGRESS',
  'CORRECTION_REQUIRED',
  'RETURNED_FOR_CORRECTION',
  'UNDER_REVIEW',
] as const;

export type OpenApplicationStatus = typeof OPEN_APPLICATION_STATUSES[number];

export function isOpenApplicationStatus(status: string): status is OpenApplicationStatus {
  return OPEN_APPLICATION_STATUSES.includes(String(status || '').toUpperCase() as OpenApplicationStatus);
}

export function applicationCycleClass(status: string): 'APPLICATION' | 'HISTORY' {
  return isOpenApplicationStatus(status) ? 'APPLICATION' : 'HISTORY';
}

export function applicationWorkOwner(status: string): 'DRIVER' | 'SAFETY' | 'NONE' {
  const value = String(status || '').toUpperCase();
  if (value === 'UNDER_REVIEW') return 'SAFETY';
  if (['DRAFT', 'IN_PROGRESS', 'CORRECTION_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(value)) return 'DRIVER';
  return 'NONE';
}
