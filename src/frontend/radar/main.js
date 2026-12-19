import { invoke } from '@forge/bridge';
import { ripple } from '../../core/ripple.js';

const cv = document.getElementById('c'); const ctx = cv.getContext('2d');
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
let W = 0, H = 0, dpr = 1;
function fit() { dpr = window.devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
window.addEventListener('resize', fit); fit();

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
  const tilt = 0.62, ct = Math.cos(tilt), st = Math.sin(tilt);
  const ry = y * ct - rz * st, rz2 = Math.max(4, y * st + rz * ct + 19);
  const f = 1050 / rz2;
  return { x: W / 2 + rx * f, y: H * 0.6 - ry * f, s: f, d: rz2 };
}
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const shade = (h, k) => { const n = parseInt(h.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

function sky() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a0b5c'); g.addColorStop(0.45, '#b0176b'); g.addColorStop(0.68, '#ff6a3d'); g.addColorStop(0.69, '#ffb347'); g.addColorStop(1, '#5b0f6b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sun = P(0, 0, 14); const r = Math.min(W, H) * 0.22;
  const sg = ctx.createRadialGradient(W / 2, H * 0.5, 4, W / 2, H * 0.5, r);
  sg.addColorStop(0, 'rgba(255,240,170,.95)'); sg.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H * 0.7);
}
function grid(t) {
  ctx.lineWidth = 1;
  for (let i = -9; i <= 9; i++) {
    const a = P(i, 0, -9), b = P(i, 0, 9); const c = P(-9, 0, i), d = P(9, 0, i);
    ctx.strokeStyle = 'rgba(0,255,225,.35)'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  }
}
function ring(r, col, a) {
  ctx.strokeStyle = rgba(col, a); ctx.lineWidth = 3; ctx.beginPath();
  for (let i = 0; i <= 64; i++) { const q = P(Math.cos(i / 64 * 6.2832) * r, 0, Math.sin(i / 64 * 6.2832) * r); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
  ctx.stroke();
}
function tower(x, z, w, h, col) {
  const pts = (y) => [P(x - w, y, z - w), P(x + w, y, z - w), P(x + w, y, z + w), P(x - w, y, z + w)];
  const bot = pts(0), top = pts(h);
  const faces = [[0, 1, 0.8], [1, 2, 0.6], [2, 3, 0.8], [3, 0, 0.6]].map(([i, j, k]) => ({ i, j, k, d: (bot[i].d + bot[j].d) / 2 })).sort((a, b) => b.d - a.d);
  faces.forEach(({ i, j, k }) => { ctx.fillStyle = shade(col, k); ctx.beginPath(); ctx.moveTo(bot[i].x, bot[i].y); ctx.lineTo(bot[j].x, bot[j].y); ctx.lineTo(top[j].x, top[j].y); ctx.lineTo(top[i].x, top[i].y); ctx.closePath(); ctx.fill(); });
  ctx.fillStyle = shade(col, 1.15); ctx.beginPath(); top.forEach((q, n) => (n ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.fill();
  return top[0];
}
function orb(x, y, z, r, col) {
  const q = P(x, y, z); const R = r * q.s;
  const g = ctx.createRadialGradient(q.x - R * 0.3, q.y - R * 0.3, R * 0.1, q.x, q.y, R * 1.9);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(0.6, rgba(col, 0.35)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, R * 1.9, 0, 6.2832); ctx.fill();
  return q;
}
const COL = ['#00e5ff', '#b6ff3b', '#ffe14a', '#ff4fd8'];
function label(text, x, y, size = 13, col = '#fff', align = 'center') {
  ctx.font = `700 ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,0,50,.75)'; ctx.strokeText(text, x, y); ctx.fillStyle = col; ctx.fillText(text, x, y);
}

function frame(now) {
  const t = (now - t0) / 1000;
  if (!drag) yaw += 0.0025;
  sky(); grid(t);
  const r = sel ? rows.find((x) => x.key === sel) : null;
  if (r) {
    const rp = ripple(r);
    const hot = r.level === 'red' ? '#ff2d55' : '#ffb000';
    for (let k = 0; k < 3; k++) { const ph = ((t * 0.35 + k / 3) % 1); ring(0.8 + ph * 5.6, hot, (1 - ph) * 0.85); }
    const n = rp.nodes.length; const maxC = Math.max(1, ...rp.nodes.map((x) => x.cost));
    const items = rp.nodes.map((nd, i) => { const a = -Math.PI * 0.85 + (i / Math.max(1, n - 1)) * Math.PI * 1.7; return { nd, i, x: Math.cos(a) * 4.6, z: Math.sin(a) * 4.6 }; }).sort((a, b) => P(b.x, 0, b.z).d - P(a.x, 0, a.z).d);
    const c0 = P(0, 1.4, 0);
    items.forEach(({ nd, i, x, z }) => {
      const h = 0.4 + 2.1 * (nd.cost / maxC) + (nd.knockDays > 0 ? 0.3 : 0);
      const col = nd.knockDays > 0 ? COL[i % COL.length] : '#9aa7ff';
      const top = P(x, h, z); ctx.strokeStyle = rgba(hot, 0.7); ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.quadraticCurveTo((c0.x + top.x) / 2, Math.min(c0.y, top.y) - 70, top.x, top.y); ctx.stroke(); ctx.setLineDash([]);
      tower(x, z, 0.55, h, col);
      label(nd.name, top.x, top.y - 24, 13); label(nd.cost ? usd(nd.cost) : 'not yet hit', top.x, top.y - 8, 12, nd.cost ? '#fff6a8' : '#d8d8ff');
    });
    orb(0, 1.4 + Math.sin(t * 2) * 0.12, 0, 0.9, hot);
    label(`${r.key}  ${usd(r.amount)} exposed`, c0.x, c0.y - 46, 15, '#fff');
    label(`+ ${usd(rp.total)} estimated knock-on`, c0.x, c0.y - 28, 12, '#fff6a8');
  } else label('Pick an RFI', W / 2, H / 2, 20);
  requestAnimationFrame(frame);
}

const $ = (id) => document.getElementById(id);
const LV = { red: 'LATE', amber: 'DUE SOON', green: 'ON TRACK', done: 'ANSWERED' };
let totals = { totalAmount: 0, lateCount: 0 };
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function drawBoard() {
  $('total').textContent = usd(totals.totalAmount) + ' exposed';
  $('sub').textContent = `${totals.lateCount} late RFI${totals.lateCount === 1 ? '' : 's'}. Pick one to see who it blocks. Open it in Jira for the drafted answer.`;
  $('empty').style.display = rows.length ? 'none' : 'block';
  $('rows').innerHTML = rows.map((r) => `<div class="row ${r.key === sel ? 'on' : ''}" data-k="${esc(r.key)}"><div class="top"><span class="pill ${r.level}">${LV[r.level] || ''}</span><span>${esc(r.key)}</span></div><div class="ttl">${esc(r.title)}</div><div class="meta"><span>${esc(r.trade || '')} &middot; ${r.daysLate} days late</span><span class="amt">${usd(r.amount)}</span></div></div>`).join('');
  document.querySelectorAll('.row').forEach((el) => { el.onclick = () => { sel = el.dataset.k; drawBoard(); }; });
}
cv.addEventListener('pointerdown', (e) => { drag = e.clientX; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => { if (drag != null) { yaw += (e.clientX - drag) * 0.006; drag = e.clientX; } });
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
