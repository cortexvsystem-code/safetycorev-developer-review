export class CanonicalDobError extends Error {
  status = 400;
  code = 'INVALID_DOB';
  constructor(message: string) { super(message); this.name = 'CanonicalDobError'; }
}

export function normalizeCanonicalOptionalDob(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(raw)) {
    throw new CanonicalDobError('DOB must use YYYY-MM-DD format');
  }
  const [year, month, day] = raw.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) {
    throw new CanonicalDobError('DOB must be a real calendar date');
  }
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day > days[month - 1]) {
    throw new CanonicalDobError('DOB must be a real calendar date');
  }
  return raw;
}
