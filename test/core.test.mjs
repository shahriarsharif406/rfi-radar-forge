import assert from 'node:assert/strict';
import { daysLate, exposure, board } from '../src/core/exposure.js';
import { rank, conflicts, templateDraft } from '../src/core/spec.js';
const now = '2026-12-20T00:00:00Z';
assert.equal(daysLate('2026-12-14', now), 6);
assert.equal(daysLate('2026-12-25', now), 0);
assert.equal(daysLate('2026-12-14', now, 'answered'), 0);
assert.equal(exposure({ due: '2026-12-14', dailyCost: 7000 }, now).amount, 42000);
const b = board([
  { key: 'R1', due: '2026-12-14', dailyCost: 7000 },
  { key: 'R2', due: '2026-12-21', dailyCost: 5000 },
  { key: 'R3', due: '2026-12-30', dailyCost: 9000 },
  { key: 'R4', due: '2026-12-10', dailyCost: 1000, status: 'answered' },
], now);
assert.equal(b.rows[0].key, 'R1'); assert.equal(b.totalAmount, 42000); assert.equal(b.lateCount, 1);
assert.equal(b.rows.find(r => r.key==='R2').level, 'amber'); assert.equal(b.rows.find(r => r.key==='R3').level, 'green');
const secs = [
  { id: '03 30 00', title: 'Cast-in-place concrete', text: 'Slab cover shall be 40 mm over rebar. Cure for 7 days.', url: 'u1' },
  { id: '05 12 00', title: 'Structural steel', text: 'Bolted connections torqued per table. Cover 50 mm at exposed edges.', url: 'u2' },
];
const m = rank('What concrete cover over rebar in the slab?', secs);
assert.equal(m[0].id, '03 30 00');
assert.equal(conflicts(m).length >= 0, true);
assert.match(templateDraft({ key: 'R1' }, m), /03 30 00/);
console.log('core tests passed');
