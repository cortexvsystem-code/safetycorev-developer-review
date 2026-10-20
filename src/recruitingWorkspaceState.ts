export type RecruitingSelectedRecord = {
  carrierId: string;
  driverId: string;
  applicationId: string;
  hiringCycleId: string;
};

export type RecruitingWorkspaceState = {
  carrierId: string;
  stage: string;
  query: string;
  selected?: RecruitingSelectedRecord;
  focus?: string;
  scrollTop: number;
};

export type RecruitingSelectionStatus = 'NONE' | 'VALID' | 'INVALID' | 'OUT_OF_SCOPE';

export type RecruitingWorkspaceRead = RecruitingWorkspaceState & {
  selectionStatus: RecruitingSelectionStatus;
};

export type RecruitingRowIdentity = {
  carrier_id: string;
  driver_id: string;
  application_id: string;
  hiring_cycle_id: string;
  stage?: string;
  [key: string]: unknown;
};

const SELECTED_KEYS = ['driverId', 'applicationId', 'selectedCarrier', 'hiringCycleId', 'focus'] as const;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SAFE_FOCUS = /^[A-Za-z0-9_-]{1,40}$/;

export function isSafeRecruitingId(value: string): boolean {
  return SAFE_ID.test(value);
}

export function readRecruitingWorkspaceState(
  params: URLSearchParams,
  options: { routeCarrierId?: string | null; portalLock?: string | null } = {},
): RecruitingWorkspaceRead {
  const carrierId = options.portalLock || options.routeCarrierId || params.get('carrierId') || 'ALL';
  const stage = (params.get('stage') || 'ALL').trim() || 'ALL';
  const query = params.get('q') || '';
  const scrollRaw = Number(params.get('scrollTop') || 0);
  const scrollTop = Number.isFinite(scrollRaw) && scrollRaw >= 0 ? scrollRaw : 0;
  const focusRaw = params.get('focus') || '';
  const focus = focusRaw && SAFE_FOCUS.test(focusRaw) ? focusRaw : undefined;

  const raw = {
    carrierId: params.get('selectedCarrier') || '',
    driverId: params.get('driverId') || '',
    applicationId: params.get('applicationId') || '',
    hiringCycleId: params.get('hiringCycleId') || '',
  };
  const hasAnySelection = Object.values(raw).some(Boolean) || Boolean(focusRaw);
  if (!hasAnySelection) return { carrierId, stage, query, focus, scrollTop, selectionStatus: 'NONE' };

  const hasAll = Object.values(raw).every(Boolean);
  const safe = hasAll && Object.values(raw).every(isSafeRecruitingId) && (!focusRaw || Boolean(focus));
  if (!safe) return { carrierId, stage, query, focus, scrollTop, selectionStatus: 'INVALID' };
  if (carrierId !== 'ALL' && raw.carrierId !== carrierId) {
    return { carrierId, stage, query, focus, scrollTop, selectionStatus: 'OUT_OF_SCOPE' };
  }
  return { carrierId, stage, query, focus, scrollTop, selected: raw, selectionStatus: 'VALID' };
}

export function encodeRecruitingSearchParams(
  current: URLSearchParams,
  state: RecruitingWorkspaceState,
  options: { carrierInPath?: boolean } = {},
): URLSearchParams {
  const next = new URLSearchParams(current);
  for (const key of ['carrierId', 'stage', 'q', 'driverId', 'applicationId', 'selectedCarrier', 'hiringCycleId', 'focus', 'scrollTop']) next.delete(key);
  if (!options.carrierInPath && state.carrierId && state.carrierId !== 'ALL') next.set('carrierId', state.carrierId);
  if (state.stage && state.stage !== 'ALL') next.set('stage', state.stage);
  if (state.query) next.set('q', state.query);
  if (state.selected) {
    next.set('driverId', state.selected.driverId);
    next.set('applicationId', state.selected.applicationId);
    next.set('selectedCarrier', state.selected.carrierId);
    next.set('hiringCycleId', state.selected.hiringCycleId);
  }
  if (state.focus) next.set('focus', state.focus);
  return next;
}

export function selectionFromRow(row: RecruitingRowIdentity): RecruitingSelectedRecord {
  return {
    carrierId: String(row.carrier_id),
    driverId: String(row.driver_id),
    applicationId: String(row.application_id),
    hiringCycleId: String(row.hiring_cycle_id),
  };
}

export function selectHiringRecord(
  current: RecruitingWorkspaceState,
  row: RecruitingRowIdentity,
  focus?: string,
): RecruitingWorkspaceState {
  return { ...current, selected: selectionFromRow(row), focus: focus && SAFE_FOCUS.test(focus) ? focus : undefined };
}

export function closeHiringRecord(current: RecruitingWorkspaceState): RecruitingWorkspaceState {
  const { selected: _selected, focus: _focus, ...rest } = current;
  return rest;
}

export function clearRecruitingFilters(current: RecruitingWorkspaceState): RecruitingWorkspaceState {
  return { ...current, stage: 'ALL', query: '' };
}

export function changeCarrierScope(nextCarrierId: string, current: RecruitingWorkspaceState): RecruitingWorkspaceState {
  return { ...current, carrierId: nextCarrierId || 'ALL', selected: undefined, focus: undefined };
}

export function recruitingSelectionHistoryMode(current: RecruitingWorkspaceState): 'push' | 'replace' {
  return current.selected ? 'replace' : 'push';
}

export function rowMatchesRecruitingWorkspace(row: Record<string, unknown>, state: RecruitingWorkspaceState): boolean {
  if (state.stage !== 'ALL' && String(row.stage || '') !== state.stage) return false;
  const needle = state.query.trim().toLowerCase();
  if (!needle) return true;
  const searchable = [
    row.driver_name, row.driver_id, row.application_id, row.position_title, row.recruiter,
    row.source, row.current_blocker, row.next_required_action,
  ].map(v => String(v || '')).join(' ').toLowerCase();
  return searchable.includes(needle);
}

export function sameRecruitingSelection(row: RecruitingRowIdentity, selected?: RecruitingSelectedRecord): boolean {
  return Boolean(selected &&
    row.carrier_id === selected.carrierId &&
    row.driver_id === selected.driverId &&
    row.application_id === selected.applicationId &&
    row.hiring_cycle_id === selected.hiringCycleId);
}

export function recruitingQueueScrollKey(state: Pick<RecruitingWorkspaceState, 'carrierId' | 'stage' | 'query'>): string {
  return `scv.ui.recruiting.scroll:${encodeURIComponent(state.carrierId)}:${encodeURIComponent(state.stage)}:${encodeURIComponent(state.query)}`;
}

export function buildRecruitingDqPath(selected: RecruitingSelectedRecord, returnTo: string): string {
  const q = new URLSearchParams();
  q.set('applicationId', selected.applicationId);
  q.set('hiringCycleId', selected.hiringCycleId);
  q.set('origin', 'recruiting-command');
  q.set('returnTo', returnTo);
  return `/carriers/${encodeURIComponent(selected.carrierId)}/drivers/${encodeURIComponent(selected.driverId)}/dq?${q.toString()}`;
}

export function selectedQueryKeysPresent(params: URLSearchParams): string[] {
  return SELECTED_KEYS.filter(key => params.has(key));
}
