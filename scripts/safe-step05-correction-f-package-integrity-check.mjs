import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
const root = path.resolve(process.argv[2] || '.');
const manifestPath = path.join(root, '03_SHA256_CHECKSUMS.txt');
if (!fs.existsSync(manifestPath)) throw new Error('checksum manifest not found');
const text = fs.readFileSync(manifestPath, 'utf8');
const entries = [...text.matchAll(/^([a-f0-9]{64})  (.+)$/gm)].map(m => ({ expected:m[1], rel:m[2] }));
if (!entries.length) throw new Error('no checksum entries found');
let missing=0, mismatches=0;
for (const e of entries) {
  const file = path.join(root, e.rel);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { console.error(`MISSING ${e.rel}`); missing++; continue; }
  const actual=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (actual!==e.expected) { console.error(`MISMATCH ${e.rel} expected=${e.expected} actual=${actual}`); mismatches++; }
}
console.log(`PACKAGE_INTEGRITY entries=${entries.length} missing=${missing} mismatches=${mismatches}`);
if (missing || mismatches) process.exit(1);
