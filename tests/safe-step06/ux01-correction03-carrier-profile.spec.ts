import { deriveCarrierApplicationProfile, type CarrierApplicationProfileReadinessInput } from '../../src/carrierApplicationProfileModel';

function assert(condition: unknown, message: string) { if (!condition) throw new Error(message); }
function profile(patch: Partial<NonNullable<CarrierApplicationProfileReadinessInput>> = {}): NonNullable<CarrierApplicationProfileReadinessInput> {
  return {
    physical_address_line1: '100 Safety Way', physical_address_line2: null, physical_city: 'Hidalgo', physical_state: 'TX', physical_postal_code: '78557',
    mailing_same_as_physical: true, mailing_address_line1: null, mailing_address_line2: null, mailing_city: null, mailing_state: null, mailing_postal_code: null,
    application_address_kind: 'PHYSICAL', ...patch,
  };
}

const cases: Array<[string, () => void]> = [
  ['happy: physical address complete', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},profile()); assert(r.applicationProfileComplete,'physical profile should be complete'); assert(r.effectiveApplicationAddress?.kind==='PHYSICAL','physical kind expected'); }],
  ['happy: mailing selected and complete', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},profile({application_address_kind:'MAILING',mailing_same_as_physical:false,mailing_address_line1:'PO Box 12',mailing_city:'Hidalgo',mailing_state:'TX',mailing_postal_code:'78557'})); assert(r.applicationProfileComplete,'mailing profile should be complete'); assert(r.effectiveApplicationAddress?.line1==='PO Box 12','mailing line should be selected'); }],
  ['happy: mailing selected but same as physical', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},profile({application_address_kind:'MAILING',mailing_same_as_physical:true})); assert(r.applicationProfileComplete,'same-as-physical should reuse physical address'); assert(r.effectiveApplicationAddress?.kind==='PHYSICAL','effective address should be physical'); }],
  ['happy: line2 is optional', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},profile({physical_address_line2:null})); assert(r.missingApplicationProfileFields.length===0,'line2 must not be required'); }],
  ['happy: whitespace around required values is accepted when non-empty', () => { const r=deriveCarrierApplicationProfile({legal_name:' Carrier A '},profile({physical_city:' Hidalgo '})); assert(r.applicationProfileComplete,'trimmed non-empty values should be ready'); }],
  ['adversarial: no persisted profile', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},null); assert(!r.applicationProfileComplete,'missing profile must fail closed'); assert(r.missingApplicationProfileFields.includes('physical_address_line1'),'line1 missing expected'); }],
  ['adversarial: blank legal name', () => { const r=deriveCarrierApplicationProfile({legal_name:'   '},profile()); assert(!r.applicationProfileComplete,'blank legal name must fail'); assert(r.missingApplicationProfileFields.includes('legal_name'),'legal_name missing expected'); }],
  ['adversarial: physical postal code missing', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},profile({physical_postal_code:''})); assert(!r.applicationAddressComplete,'missing postal must fail address readiness'); assert(r.missingApplicationProfileFields.includes('physical_postal_code'),'physical postal missing expected'); }],
  ['adversarial: mailing selected without mailing fields', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},profile({application_address_kind:'MAILING',mailing_same_as_physical:false})); assert(!r.applicationProfileComplete,'empty mailing address must fail'); assert(r.missingApplicationProfileFields.length===4,'four mailing required fields expected'); }],
  ['adversarial: partial mailing address does not fall back to physical', () => { const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},profile({application_address_kind:'MAILING',mailing_same_as_physical:false,mailing_address_line1:'PO Box 12'})); assert(!r.applicationProfileComplete,'partial mailing must fail rather than fallback'); assert(r.effectiveApplicationAddress===null,'no effective address when incomplete'); }],
  ['operator: changing selected application address deterministically changes output', () => { const p=profile({mailing_same_as_physical:false,mailing_address_line1:'PO Box 12',mailing_city:'Hidalgo',mailing_state:'TX',mailing_postal_code:'78557'}); const physical=deriveCarrierApplicationProfile({legal_name:'Carrier A'},p); const mailing=deriveCarrierApplicationProfile({legal_name:'Carrier A'},{...p,application_address_kind:'MAILING'}); assert(physical.effectiveApplicationAddress?.line1==='100 Safety Way','physical expected'); assert(mailing.effectiveApplicationAddress?.line1==='PO Box 12','mailing expected'); }],
  ['operator: readiness is derived, not stored', () => { const input:any={...profile(),applicationProfileComplete:false}; const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},input); assert(r.applicationProfileComplete,'caller-supplied readiness flag must be ignored'); }],
  ['operator: optional contact data does not affect address readiness', () => { const input:any={...profile(),phone:null,email:null}; const r=deriveCarrierApplicationProfile({legal_name:'Carrier A'},input); assert(r.applicationProfileComplete,'optional contact cannot block profile readiness'); }],
];

for (const [name, run] of cases) { run(); console.log(`PASS ${name}`); }
console.log(`PASS ${cases.length} Correction-03 carrier-profile simulations`);
