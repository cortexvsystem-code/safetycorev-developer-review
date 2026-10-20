export type CarrierApplicationAddressKind = 'PHYSICAL' | 'MAILING';
export type CarrierApplicationAddress = {
  kind: CarrierApplicationAddressKind;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
};

export type CarrierApplicationProfileReadinessInput = {
  physical_address_line1?: string | null;
  physical_address_line2?: string | null;
  physical_city?: string | null;
  physical_state?: string | null;
  physical_postal_code?: string | null;
  mailing_same_as_physical?: boolean | null;
  mailing_address_line1?: string | null;
  mailing_address_line2?: string | null;
  mailing_city?: string | null;
  mailing_state?: string | null;
  mailing_postal_code?: string | null;
  application_address_kind?: CarrierApplicationAddressKind | null;
} | null;

function hasText(value: unknown) { return Boolean(String(value ?? '').trim()); }
function missingAddress(prefix: 'physical' | 'mailing', profile: CarrierApplicationProfileReadinessInput) {
  const fields = [`${prefix}_address_line1`, `${prefix}_city`, `${prefix}_state`, `${prefix}_postal_code`] as const;
  return fields.filter(field => !hasText(profile?.[field]));
}

export function deriveCarrierApplicationProfile(
  carrier: { legal_name?: string | null },
  profile: CarrierApplicationProfileReadinessInput,
) {
  const legalMissing = hasText(carrier.legal_name) ? [] : ['legal_name'];
  const kind: CarrierApplicationAddressKind = profile?.application_address_kind === 'MAILING' ? 'MAILING' : 'PHYSICAL';
  const usePhysical = kind === 'PHYSICAL' || profile?.mailing_same_as_physical !== false;
  const addressMissing = missingAddress(usePhysical ? 'physical' : 'mailing', profile);
  const applicationAddressComplete = addressMissing.length === 0;
  const applicationProfileComplete = legalMissing.length === 0 && applicationAddressComplete;
  const effectiveApplicationAddress: CarrierApplicationAddress | null = applicationAddressComplete && profile ? {
    kind: usePhysical ? 'PHYSICAL' : 'MAILING',
    line1: String(usePhysical ? profile.physical_address_line1 : profile.mailing_address_line1),
    line2: (usePhysical ? profile.physical_address_line2 : profile.mailing_address_line2) || null,
    city: String(usePhysical ? profile.physical_city : profile.mailing_city),
    state: String(usePhysical ? profile.physical_state : profile.mailing_state),
    postalCode: String(usePhysical ? profile.physical_postal_code : profile.mailing_postal_code),
  } : null;
  return { applicationProfileComplete, applicationAddressComplete, missingApplicationProfileFields: [...legalMissing, ...addressMissing], effectiveApplicationAddress };
}
