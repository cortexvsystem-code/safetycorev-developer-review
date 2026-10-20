import { normalizeCanonicalOptionalDob } from '../src/canonicalDob';

let pass = 0;
function expect(label: string, input: unknown, expected: string | 'INVALID') {
  try {
    const actual = normalizeCanonicalOptionalDob(input);
    if (expected === 'INVALID') throw new Error(`${label}: expected INVALID but got ${actual}`);
    if (actual !== expected) throw new Error(`${label}: expected ${expected} got ${actual}`);
    pass++; console.log(`PASS ${label}`);
  } catch (error: any) {
    if (expected === 'INVALID' && error?.code === 'INVALID_DOB' && error?.status === 400) { pass++; console.log(`PASS ${label}`); return; }
    throw error;
  }
}
expect('empty DOB allowed', '', '');
expect('normal calendar date valid', '1985-05-01', '1985-05-01');
expect('non-leap Feb 29 invalid', '1985-02-29', 'INVALID');
expect('leap Feb 29 valid', '1984-02-29', '1984-02-29');
expect('invalid month/day rejected', '2026-99-99', 'INVALID');
expect('US-formatted DOB rejected', '05/01/1985', 'INVALID');
console.log(`RESULT ${pass}/6 PASS`);
