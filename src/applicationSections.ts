export type ApplicationSectionDefinition = {
  key: string; label: string; family: string; order: number; driverVisible: boolean; staffVisible: boolean; required: boolean;
};

const REGISTRY: ApplicationSectionDefinition[] = [
  {key:'welcome',label:'Welcome / Instructions',family:'START',order:10,driverVisible:true,staffVisible:true,required:false},
  {key:'personal',label:'Identity / Personal',family:'IDENTITY',order:20,driverVisible:true,staffVisible:true,required:true},
  {key:'contact',label:'Contact',family:'IDENTITY',order:30,driverVisible:true,staffVisible:true,required:true},
  {key:'residence',label:'Residence History',family:'HISTORY',order:40,driverVisible:true,staffVisible:true,required:true},
  {key:'cdl',label:'CDL / License',family:'QUALIFICATIONS',order:50,driverVisible:true,staffVisible:true,required:true},
  {key:'experience',label:'Driving Experience',family:'QUALIFICATIONS',order:60,driverVisible:true,staffVisible:true,required:true},
  {key:'employment',label:'Employment / Activity History',family:'HISTORY',order:70,driverVisible:true,staffVisible:true,required:true},
  {key:'accidents',label:'Accidents',family:'HISTORY',order:80,driverVisible:true,staffVisible:true,required:true},
  {key:'violations',label:'Violations',family:'HISTORY',order:90,driverVisible:true,staffVisible:true,required:true},
  {key:'license-actions',label:'License Actions',family:'QUALIFICATIONS',order:100,driverVisible:true,staffVisible:true,required:true},
  {key:'drug',label:'Required Applicant Disclosures',family:'DISCLOSURES',order:110,driverVisible:true,staffVisible:true,required:true},
  {key:'military',label:'Military',family:'SUPPLEMENTAL',order:120,driverVisible:true,staffVisible:true,required:false},
  {key:'education',label:'Education',family:'SUPPLEMENTAL',order:130,driverVisible:true,staffVisible:true,required:false},
  {key:'references',label:'References',family:'SUPPLEMENTAL',order:140,driverVisible:true,staffVisible:true,required:false},
  {key:'additional',label:'Additional Information',family:'SUPPLEMENTAL',order:150,driverVisible:true,staffVisible:true,required:false},
  {key:'authorizations',label:'Notices / Authorizations',family:'DISCLOSURES',order:160,driverVisible:true,staffVisible:true,required:true},
  {key:'documents',label:'Documents / Evidence',family:'EVIDENCE',order:170,driverVisible:true,staffVisible:true,required:true},
  {key:'certifications',label:'Certification / Signature',family:'FINAL',order:180,driverVisible:true,staffVisible:true,required:true},
  {key:'review',label:'Final Review',family:'FINAL',order:190,driverVisible:true,staffVisible:true,required:true},
];

const REQUIREMENT_TO_SECTION: Record<string,string> = {
  IDENTITY_NAME:'personal', IDENTITY_DOB:'personal', CONTACT:'contact', PHYSICAL_ADDRESS:'residence',
  RESIDENCE_ROWS:'residence', RESIDENCE_36_MONTH_COVERAGE:'residence', CDL_IDENTITY:'cdl', DRIVING_EXPERIENCE:'experience',
  EMPLOYMENT_ROWS:'employment', EMPLOYMENT_36_MONTH_COVERAGE:'employment', CMV_LOOKBACK_ATTEST:'employment',
  ACCIDENT_HISTORY:'accidents', VIOLATION_HISTORY:'violations', LICENSE_ACTIONS:'license-actions', DRUG_ALCOHOL_DISCLOSURE:'drug',
  DUE_PROCESS_NOTICE:'authorizations', SCREENING_AUTH:'authorizations', PSP_AUTH:'authorizations', CLEARINGHOUSE_ACK:'authorizations', CONTACT_CONSENT:'authorizations', ESIGN_CONSENT:'authorizations',
  EVIDENCE_CDL_FRONT:'documents', EVIDENCE_CDL_BACK:'documents', PROTECTED_SSN:'review',
  CERTIFICATION_SIGNATURE_READINESS:'certifications', H1_SUBMISSION_AUTHORIZATION:'review',
};
export function getApplicationSections(){ return REGISTRY.map(x=>({...x})); }
export function getApplicationFamilies(){ const m=new Map<string,string[]>(); for(const s of REGISTRY){if(!m.has(s.family))m.set(s.family,[]);m.get(s.family)!.push(s.key)} return [...m].map(([family,keys])=>({family,keys:[...keys]})); }
export const requiredApplicationSectionKeys=REGISTRY.filter(x=>x.required).map(x=>x.key);
export function readinessSectionForCode(code:string){ const key=REQUIREMENT_TO_SECTION[String(code||'').trim().toUpperCase()]; return key&&REGISTRY.some(x=>x.key===key)?key:'review'; }
export function assertApplicationSectionRegistry(codes:string[]){const keys=new Set(REGISTRY.map(x=>x.key));return {duplicateKeys:REGISTRY.map(x=>x.key).filter((k,i,a)=>a.indexOf(k)!==i),unmapped:codes.filter(c=>!REQUIREMENT_TO_SECTION[c]||!keys.has(REQUIREMENT_TO_SECTION[c])),missingRequired:requiredApplicationSectionKeys.filter(k=>!keys.has(k))}}
