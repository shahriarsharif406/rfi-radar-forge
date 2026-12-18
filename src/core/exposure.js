// Pure logic: no Forge imports, so it is unit-testable offline.
const DAY = 86400000;

/** Whole days late (0 if not late). dueISO and nowISO are ISO date strings. */
export function daysLate(dueISO, nowISO, status = 'open') {
  if (!dueISO || status === 'answered') return 0;
  const d = Math.floor((Date.parse(nowISO) - Date.parse(dueISO)) / DAY);
  return d > 0 ? d : 0;
}

/** Cost exposure = days late x daily cost (assumed, editable per RFI). */
export function exposure(rfi, nowISO) {
  const late = daysLate(rfi.due, nowISO, rfi.status);
  const daily = Number(rfi.dailyCost) || 0;
  return { daysLate: late, amount: late * daily, level: level(late, rfi) };
}

function level(late, rfi) {
  if (rfi.status === 'answered') return 'done';
  if (late > 0) return 'red';
  const left = Math.floor((Date.parse(rfi.due) - Date.parse(rfi.now || rfi.due)) / DAY);
  return Number.isFinite(left) && left <= 2 ? 'amber' : 'green';
}

/** Sort worst first and total the exposure. */
export function board(rfis, nowISO) {
  const rows = rfis.map((r) => ({ ...r, ...exposureWithSoon(r, nowISO) }));
  rows.sort((a, b) => b.amount - a.amount || b.daysLate - a.daysLate);
  return { rows, totalAmount: rows.reduce((s, r) => s + r.amount, 0), lateCount: rows.filter((r) => r.level === 'red').length };
}

function exposureWithSoon(r, nowISO) {
  const e = exposure(r, nowISO);
  if (e.level === 'green' || e.level === 'amber') {
    const left = Math.ceil((Date.parse(r.due) - Date.parse(nowISO)) / DAY);
    e.level = left <= 2 ? 'amber' : 'green';
  }
  return e;
}
