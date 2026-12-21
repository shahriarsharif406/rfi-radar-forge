import { invoke } from '@forge/bridge';
import { ripple } from '../../core/ripple.js';

const cv = document.getElementById('c'); const ctx = cv.getContext('2d');
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
let W = 0, H = 0, dpr = 1;
function fit() { dpr = window.devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
window.addEventListener('resize', fit); fit();

const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let rows = [], sel = null, yaw = 0.6, drag = null, t0 = performance.now();
const DEMO = [
  { key: 'CLSD-6', title: 'Slab edge conflicts with curtain wall anchor', trade: 'Glazing', daysLate: 9, dailyCost: 4200, level: 'red', amount: 37800 },
  { key: 'CLSD-7', title: 'Medical gas outlet height not stated', trade: 'Mechanical', daysLate: 5, dailyCost: 2600, level: 'red', amount: 13000 },
  { key: 'CLSD-8', title: 'Fire damper access panel size', trade: 'Mechanical', daysLate: 2, dailyCost: 1800, level: 'red', amount: 3600 },
];

// 3D projection: world x,z on the ground, y up. Camera orbits the origin.
function P(x, y, z) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const rx = x * c - z * s, rz = x * s + z * c;
  const tilt = 0.4, ct = Math.cos(tilt), st = Math.sin(tilt);
  const ry = y * ct - rz * st, rz2 = Math.max(4, y * st + rz * ct + 19);
  const f = Math.min(W * 0.78, H * 1.15) / rz2 * 1.3;
  return { x: W / 2 + rx * f, y: H * 0.8 - ry * f, s: f, d: rz2 };
}
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const shade = (h, k) => { const n = parseInt(h.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

function sky() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a1150'); g.addColorStop(0.18, '#5e1d7c'); g.addColorStop(0.34, '#e0436e'); g.addColorStop(0.46, '#ffa13a'); g.addColorStop(0.5, '#ffd27a');
  g.addColorStop(0.505, '#7a5640'); g.addColorStop(1, '#3a2a2e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sg = ctx.createRadialGradient(W / 2, H * 0.5, 4, W / 2, H * 0.5, Math.min(W, H) * 0.3);
  sg.addColorStop(0, 'rgba(255,236,170,.9)'); sg.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H * 0.5);
  // distant skyline silhouettes
  ctx.fillStyle = 'rgba(40,14,60,.55)';
  for (let i = 0; i < 14; i++) { const bw = W / 14, bh = 14 + ((i * 37) % 9) * 7; ctx.fillRect(i * bw, H * 0.5 - bh, bw - 3, bh); }
}
function site() {
  const poly = (r, fill, stroke) => { const c = [P(-r, 0, -r), P(r, 0, -r), P(r, 0, r), P(-r, 0, r)]; ctx.beginPath(); c.forEach((q, n) => (n ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); } };
  poly(7.4, '#5b4535'); poly(6.8, '#6e5643');
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.07)';
  for (let i = -6; i <= 6; i++) { const a = P(i, 0, -6.8), b = P(i, 0, 6.8), c = P(-6.8, 0, i), d = P(6.8, 0, i); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
  ctx.lineWidth = 3; ctx.setLineDash([14, 10]); poly(6.8, null, '#ffc400'); ctx.setLineDash([]);
}
function ring(r, col, a) {
  ctx.strokeStyle = rgba(col, a); ctx.lineWidth = 3; ctx.beginPath();
  for (let i = 0; i <= 64; i++) { const q = P(Math.cos(i / 64 * 6.2832) * r, 0, Math.sin(i / 64 * 6.2832) * r); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
  ctx.stroke();
}
// A solid box on the ground plane: centre (x,z), half sizes, from y0 to y1.
function block(x, z, hw, hd, y0, y1, col, alpha = 1) {
  const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  const bot = c.map(([dx, dz]) => P(x + dx, y0, z + dz)), top = c.map(([dx, dz]) => P(x + dx, y1, z + dz));
  const shadeK = [0.78, 0.55, 0.7, 0.5];
  const faces = [0, 1, 2, 3].map((i) => ({ i, j: (i + 1) % 4, k: shadeK[i], d: (bot[i].d + bot[(i + 1) % 4].d) / 2 })).sort((p, q) => q.d - p.d);
  ctx.globalAlpha = alpha;
  faces.forEach(({ i, j, k }) => { ctx.fillStyle = shade(col, k); ctx.beginPath(); ctx.moveTo(bot[i].x, bot[i].y); ctx.lineTo(bot[j].x, bot[j].y); ctx.lineTo(top[j].x, top[j].y); ctx.lineTo(top[i].x, top[i].y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1; ctx.stroke(); });
  ctx.fillStyle = shade(col, 1.12); ctx.beginPath(); top.forEach((q, n) => (n ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.stroke();
  ctx.globalAlpha = 1;
  return top[0];
}
function shadow(x, z, rx, rz) {
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath();
  for (let i = 0; i <= 24; i++) { const q = P(x + Math.cos(i / 24 * 6.2832) * rx, 0, z + Math.sin(i / 24 * 6.2832) * rz); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
  ctx.fill();
}
function seg(a, b, col, w) { const p = P(...a), q = P(...b); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
const YEL = '#ffc400', YEL2 = '#c98a00';
function building() {
  shadow(0.4, 0.4, 2.2, 1.8);
  block(0, 0, 1.9, 1.5, 0, 0.18, '#a9a398');
  const cols = [[-1.55, -1.2], [1.55, -1.2], [1.55, 1.2], [-1.55, 1.2]];
  const dc = P(0, 0, 0).d; const back = cols.filter(([x, z]) => P(x, 0, z).d >= dc), front = cols.filter(([x, z]) => P(x, 0, z).d < dc);
  back.forEach(([x, z]) => block(x, z, 0.09, 0.09, 0.18, 3.7, '#cfc8bb'));
  for (let f = 1; f <= 3; f++) block(0, 0, 1.7, 1.35, f * 0.95 - 0.12, f * 0.95, '#ddd6c8', 0.96);
  front.forEach(([x, z]) => block(x, z, 0.09, 0.09, 0.18, 3.7, '#cfc8bb'));
  cols.forEach(([x, z]) => seg([x, 3.7, z], [x, 4.0, z], '#e07a2f', 2));
}
function crane(t) {
  const bx = -6.3, bz = 0, hgt = 7.2, h = 0.24;
  const sw = 0.28 * Math.sin(t * 0.25), cs = Math.cos(sw), sn = Math.sin(sw);
  const rot = (x, z) => [bx + x * cs - z * sn, bz + x * sn + z * cs];
  shadow(bx + 0.6, bz + 0.5, 0.9, 0.7);
  block(bx, bz, 0.7, 0.7, 0, 0.3, '#8a8478');
  const legs = [[-h, -h], [h, -h], [h, h], [-h, h]];
  legs.forEach(([dx, dz], i) => { seg([bx + dx, 0.3, bz + dz], [bx + dx, hgt, bz + dz], YEL, 2.5); const [ex, ez] = legs[(i + 1) % 4]; for (let y = 0.3; y < hgt - 0.5; y += 0.9) seg([bx + dx, y, bz + dz], [bx + ex, y + 0.9, bz + ez], YEL2, 1.2); });
  const jt = [ [0, 0.6], [9.6, 0.1] ], ctw = [-3.2, 0];
  const [x0, z0] = rot(0, 0), [x1, z1] = rot(9.6, 0), [x2, z2] = rot(-3.0, 0);
  seg([x2, hgt + 0.3, z2], [x1, hgt + 0.3, z1], YEL, 3);
  seg([x2, hgt - 0.35, z2], [x1, hgt - 0.35, z1], YEL, 2);
  for (let k = 0; k < 14; k++) { const a = -3 + k * 0.9, b = a + 0.9; const [ax, az] = rot(a, 0), [cx2, cz2] = rot(Math.min(b, 9.6), 0); seg([ax, k % 2 ? hgt + 0.3 : hgt - 0.35, az], [cx2, k % 2 ? hgt - 0.35 : hgt + 0.3, cz2], YEL2, 1.2); }
  const [cwx, cwz] = rot(-2.6, 0); block(cwx, cwz, 0.4, 0.4, hgt - 0.9, hgt - 0.3, '#6e6a62');
  seg([bx, hgt, bz], [bx, hgt + 1.1, bz], YEL, 2.5); seg([bx, hgt + 1.1, bz], [x1, hgt + 0.3, z1], 'rgba(255,196,0,.55)', 1); seg([bx, hgt + 1.1, bz], [x2, hgt + 0.3, z2], 'rgba(255,196,0,.55)', 1);
  const [hx, hz] = rot(5.2 + 0.2 * Math.sin(t * 0.8), 0); const hy = 4.9 + 0.15 * Math.sin(t * 1.1);
  seg([hx, hgt - 0.35, hz], [hx, hy, hz], 'rgba(40,30,20,.9)', 1.5); block(hx, hz, 0.14, 0.14, hy - 0.3, hy, '#ff7a1a');
}
const HIT = ['#ff8a00', '#ffc400', '#ff5a36', '#ffa51f'];
function label(text, x, y, size = 13, col = '#fff', align = 'center') {
  ctx.font = `700 ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(25,8,35,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y);
}

function frame(now) {
  const t = RM ? 0 : (now - t0) / 1000;
  if (!drag && !RM) yaw += 0.0022;
  sky(); site();
  const r = sel ? rows.find((x) => x.key === sel) : null;
  if (r) {
    const rp = ripple(r);
    const hot = r.level === 'red' ? '#ff2d55' : '#ffb000';
    for (let k = 0; k < 3; k++) { const ph = ((t * 0.35 + k / 3) % 1); ring(1.6 + ph * 5.2, hot, (1 - ph) * 0.8); }
    const n = rp.nodes.length; const maxC = Math.max(1, ...rp.nodes.map((x) => x.cost));
    const things = [{ d: P(0, 0, 0).d, run: () => building() }, { d: P(-6.3, 0, 0).d, run: () => crane(t) }];
    rp.nodes.forEach((nd, i) => {
      const a = -Math.PI * 0.8 + (i / Math.max(1, n - 1)) * Math.PI * 1.6; const x = Math.cos(a) * 4.9, z = Math.sin(a) * 4.9;
      things.push({ d: P(x, 0, z).d, run: () => {
        const hit = nd.knockDays > 0; const h = 0.45 + 2.0 * (nd.cost / maxC);
        const col = hit ? HIT[i % HIT.length] : '#9aa3b2';
        shadow(x + 0.2, z + 0.2, 0.8, 0.8);
        const top = block(x, z, 0.55, 0.55, 0, hit ? h : 0.4, col);
        const tp = P(x, hit ? h : 0.4, z);
        label(nd.name, tp.x, tp.y - (hit ? 26 : 12), hit ? 13 : 12, hit ? '#fff' : '#e4e8f0');
        if (hit) label(`${usd(nd.cost)}  +${nd.knockDays}d`, tp.x, tp.y - 9, 12, '#fff6a8'); else label('not yet hit', tp.x, tp.y + 6, 11, '#c9d0de');
        const c0 = P(0, 4.2, 0); ctx.strokeStyle = rgba(hot, hit ? 0.75 : 0.25); ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.quadraticCurveTo((c0.x + tp.x) / 2, Math.min(c0.y, tp.y) - 60, tp.x, tp.y); ctx.stroke(); ctx.setLineDash([]);
      } });
    });
    things.sort((p, q) => q.d - p.d).forEach((o) => o.run());
    // beacon on the building: the RFI that is stopping work
    const bq = P(0, 4.3 + Math.sin(t * 2) * 0.1, 0); const R = 0.55 * bq.s;
    const g = ctx.createRadialGradient(bq.x, bq.y, R * 0.1, bq.x, bq.y, R * 2.4);
    g.addColorStop(0, '#fff'); g.addColorStop(0.25, hot); g.addColorStop(1, rgba(hot, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bq.x, bq.y, R * 2.4, 0, 6.2832); ctx.fill();
    label(`${r.key}  ${usd(r.amount)} exposed`, W / 2, 56, 18, '#fff');
    label(`+ ${usd(rp.total)} estimated knock-on`, W / 2, 78, 13, '#fff6a8');
  } else label('Pick an RFI', W / 2, H / 2, 20);
  // legend
  ctx.fillStyle = '#ff8a00'; ctx.fillRect(14, H - 40, 10, 10); label('trade hit by the delay', 30, H - 31, 11, '#fff', 'left');
  ctx.fillStyle = '#9aa3b2'; ctx.fillRect(14, H - 22, 10, 10); label('not affected yet', 30, H - 13, 11, '#fff', 'left');
  requestAnimationFrame(frame);
}

const $ = (id) => document.getElementById(id);
const LV = { red: 'LATE', amber: 'DUE SOON', green: 'ON TRACK', done: 'ANSWERED' };
let totals = { totalAmount: 0, lateCount: 0 };
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function drawBoard() {
  $('total').textContent = usd(totals.totalAmount) + ' exposed';
  const perDay = rows.filter((x) => x.level === 'red').reduce((s, x) => s + (Number(x.dailyCost) || 0), 0);
  $('burn').textContent = perDay ? 'Growing by ' + usd(perDay) + ' every day they stay open' : '';
  $('sub').textContent = `${totals.lateCount} late RFI${totals.lateCount === 1 ? '' : 's'}. Pick one to see who it blocks. Open it in Jira for the drafted answer.`;
  $('empty').style.display = rows.length ? 'none' : 'block';
  $('rows').innerHTML = rows.map((r) => `<div class="row ${r.key === sel ? 'on' : ''}" data-k="${esc(r.key)}" tabindex="0" role="button" aria-pressed="${r.key === sel}"><div class="top"><span class="pill ${r.level}">${LV[r.level] || ''}</span><span>${esc(r.key)}</span></div><div class="ttl">${esc(r.title)}</div><div class="meta"><span>${esc(r.trade || '')} &middot; ${r.daysLate} days late</span><span class="amt">${usd(r.amount)}</span></div></div>`).join('');
  document.querySelectorAll('.row').forEach((el) => { const go = () => { sel = el.dataset.k; drawBoard(); const n = document.querySelector('.row.on'); if (n) n.focus(); }; el.onclick = go; el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
}
cv.addEventListener('pointerdown', (e) => { drag = e.clientX; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => { if (drag != null) { yaw += (e.clientX - drag) * 0.006; drag = e.clientX; } });
cv.tabIndex = 0; cv.setAttribute('aria-label', 'Ripple 3D scene. Arrow keys rotate.'); cv.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') yaw -= 0.15; if (e.key === 'ArrowRight') yaw += 0.15; });
cv.addEventListener('pointerup', () => { drag = null; });
const showErr = (e) => { const b = $('err'); b.style.display = e ? 'block' : 'none'; b.textContent = e || ''; };
async function load() {
  try { const d = await invoke('getBoard'); rows = d.rows || []; totals = d; showErr(''); }
  catch (e) { rows = []; showErr(String((e && e.message) || e)); }
  if (!rows.length && !window.__demoOff) { rows = DEMO; totals = { totalAmount: DEMO.reduce((s, r) => s + r.amount, 0), lateCount: DEMO.length }; }
  if (!rows.find((x) => x.key === sel)) sel = (rows.find((x) => x.level === 'red') || rows[0] || {}).key || null;
  drawBoard();
}
$('ref').onclick = load;
$('seed').onclick = async () => { const b = $('seed'); b.disabled = true; b.textContent = 'Loading...'; try { await invoke('seedDemo'); showErr(''); } catch (e) { showErr(String((e && e.message) || e)); } b.disabled = false; b.textContent = 'Load demo data'; await load(); };
load(); requestAnimationFrame(frame);
