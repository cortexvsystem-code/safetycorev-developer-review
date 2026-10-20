export type ContextLensWorkspaceSnapshot = {
  carrierId: string;
  module: string;
  selectedDriverId?: string;
  selectedApplicationId?: string;
  selectedHiringCycleId?: string;
  stage: string;
  query: string;
  sort?: string;
  filters?: Record<string,string>;
  scrollTop: number;
};

export type ContextLensState = ContextLensWorkspaceSnapshot & {
  contextLensOpen: true;
  routeJump: false;
  lensKind: 'WHY_BLOCKED' | 'INSPECT_EVIDENCE' | 'EXPLAIN';
  subjectId?: string;
};

export function openContextLensInPlace(snapshot: ContextLensWorkspaceSnapshot, lensKind: ContextLensState['lensKind'], subjectId?: string): ContextLensState {
  return { ...snapshot, contextLensOpen:true, routeJump:false, lensKind, subjectId };
}
