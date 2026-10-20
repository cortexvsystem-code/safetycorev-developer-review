import { GLOBAL_TO_CARRIER_TAB, scopedModulePath } from './scopeRouter';
export const INITIAL_APPLICATION_ACCESS_STAGES=['LEAD','CONTACTED','PREQUALIFIED','REHIRE_REVIEW'] as const;
export function canIssueInitialApplicationAccess(stage:string,closed=false){return !closed&&INITIAL_APPLICATION_ACCESS_STAGES.includes(stage as any)}
export function classifyGateImpact(requiredForHire:boolean,requiredForDispatch:boolean){return requiredForHire&&requiredForDispatch?'BOTH':requiredForHire?'HIRE':requiredForDispatch?'DISPATCH':'NEITHER'}
export function mappedCarrierTargets(carrierId:string,currentSearch=''){return Object.fromEntries(Object.entries(GLOBAL_TO_CARRIER_TAB).map(([path,tab])=>[path,{tab,url:scopedModulePath(path,carrierId,currentSearch)}]))}
export const DRIVER_MASTER_IN_PLACE_TABS=['applications','screening','safety','hire-gate','dq','hos','training','cap','accidents','maintenance','da','fmcsa','documents','voe','retention','performance'] as const;
export function isDriverMasterInPlaceTab(tab:string){return DRIVER_MASTER_IN_PLACE_TABS.includes(tab as any)}
