import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { board } from '../core/exposure.js';
import { SAMPLE_SPEC } from '../core/sampleSpec.js';

const resolver = new Resolver();
const JH = { 'Content-Type': 'application/json', Accept: 'application/json' };
const call = async (path, opt = {}) => {
  const r = await api.asUser().requestJira(path, { headers: JH, ...opt });
  const t = await r.text();
  if (!r.ok) throw new Error(`Jira ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
};

resolver.define('getBoard', async () => {
  const s = await call(route`/rest/api/3/search/jql`, { method: 'POST', body: JSON.stringify({ jql: 'labels = rfi ORDER BY created ASC', fields: ['summary', 'duedate', 'status'], maxResults: 100 }) });
  const rfis = await Promise.all((s.issues || []).map(async (i) => {
    let p = {};
    try { p = (await call(route`/rest/api/3/issue/${i.key}/properties/rfi`)).value || {}; } catch (e) { /* no property */ }
    return { key: i.key, title: i.fields.summary, due: i.fields.duedate, status: i.fields.status?.statusCategory?.key === 'done' ? 'answered' : 'open', dailyCost: p.dailyCost || 0, trade: p.trade || '', spec: p.spec || '' };
  }));
  return board(rfis.filter((r) => r.due), new Date().toISOString());
});

const DEMO = [
  ['Slab edge at Level 3 conflicts with curtain wall anchor', -9, 4200, 'Glazing', 'Section 08 44 13'],
  ['Medical gas outlet height in Room 214 not stated', -5, 2600, 'Mechanical', 'Section 22 63 00'],
  ['Fire damper access panel size above corridor ceiling', -2, 1800, 'Mechanical', 'Section 23 33 00'],
  ['Floor drain slope in imaging suite wet room', 1, 2100, 'Plumbing', 'Section 22 13 16'],
  ['Door hardware set for pharmacy cage', 3, 900, 'Doors', 'Section 08 71 00'],
  ['Lead-lined wall height in X-ray room 118', 6, 3300, 'Drywall', 'Section 13 49 00'],
];

async function seedSpecPage() {
  try {
    const sp = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?limit=1`, { headers: { Accept: 'application/json' } });
    if (!sp.ok) return 'no confluence';
    const space = (await sp.json()).results?.[0];
    if (!space) return 'no space';
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const body = SAMPLE_SPEC.map((s) => `<h2>${s.id} ${esc(s.title)}</h2><p>${esc(s.text)}</p>`).join('');
    const r = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, { method: 'POST', headers: JH, body: JSON.stringify({ spaceId: space.id, status: 'current', title: `Harbor Medical Wing - Technical Specification ${Date.now() % 10000}`, body: { representation: 'storage', value: body } }) });
    return r.ok ? 'created' : `skipped ${r.status}`;
  } catch (e) { return 'skipped'; }
}

resolver.define('seedDemo', async () => {
  const pr = await call(route`/rest/api/3/project/search?maxResults=1`);
  const project = pr.values?.[0];
  if (!project) throw new Error('No Jira project found on this site');
  const day = 86400000;
  for (const [title, off, cost, trade, spec] of DEMO) {
    const due = new Date(Date.now() + off * day).toISOString().slice(0, 10);
    const c = await call(route`/rest/api/3/issue`, { method: 'POST', body: JSON.stringify({ fields: { project: { key: project.key }, issuetype: { name: 'Task' }, summary: `RFI: ${title}`, duedate: due, labels: ['rfi'] } }) });
    await call(route`/rest/api/3/issue/${c.key}/properties/rfi`, { method: 'PUT', body: JSON.stringify({ dailyCost: cost, trade, spec }) });
  }
  const spec = await seedSpecPage();
  return { ok: true, project: project.key, spec };
});

export const handler = resolver.getDefinitions();
