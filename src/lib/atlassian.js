import api, { route } from '@forge/api';
import { evidence, splitSections } from '../core/spec.js';
import { SAMPLE_SPEC } from '../core/sampleSpec.js';

const H = { 'Content-Type': 'application/json', Accept: 'application/json' };
const who = (mode) => (mode === 'app' ? api.asApp() : api.asUser());

export async function jira(path, opt = {}, mode = 'user') {
  const r = await who(mode).requestJira(path, { headers: H, ...opt });
  const t = await r.text();
  if (!r.ok) throw new Error(`Jira ${r.status}: ${t.slice(0, 160)}`);
  return t ? JSON.parse(t) : {};
}

export async function loadRfi(key, mode = 'user') {
  const i = await jira(route`/rest/api/3/issue/${key}?fields=summary,duedate,status`, {}, mode);
  let p = {};
  try { p = (await jira(route`/rest/api/3/issue/${key}/properties/rfi`, {}, mode)).value || {}; } catch (e) { /* none */ }
  const due = i.fields.duedate;
  const late = due ? Math.max(0, Math.floor((Date.now() - Date.parse(due)) / 86400000)) : 0;
  return { key, title: i.fields.summary, due, trade: p.trade || '', spec: p.spec || '', dailyCost: p.dailyCost || 0, daysLate: late,
    done: i.fields.status?.statusCategory?.key === 'done', approvedAt: p.approvedAt || null, prop: p };
}

/** Spec sections from Confluence pages that mention the RFI's spec number or keywords; sample spec as fallback. */
export async function specSections(rfi) {
  const kw = (rfi.spec || '').replace(/^Section\s*/i, '') || rfi.title.split(' ').slice(0, 3).join(' ');
  const safe = kw.replace(/["\\]/g, '');
  try {
    const cql = `type = page AND text ~ "${safe}"`;
    const r = await api.asUser().requestConfluence(route`/wiki/rest/api/content/search?cql=${cql}&expand=body.storage&limit=5`, { headers: { Accept: 'application/json' } });
    if (r.ok) {
      const j = await r.json();
      const secs = (j.results || []).flatMap((p) => splitSections(p.body?.storage?.value, p.title, (j._links?.base || '') + (p._links?.webui || '')));
      if (secs.length) return { sections: secs, source: 'confluence' };
    }
  } catch (e) { /* fall through */ }
  return { sections: SAMPLE_SPEC, source: 'sample' };
}

export async function draftFor(key) {
  const rfi = await loadRfi(key);
  const { sections, source } = await specSections(rfi);
  const ev = evidence(rfi, sections);
  return { rfi: { key: rfi.key, title: rfi.title, trade: rfi.trade, daysLate: rfi.daysLate, dailyCost: rfi.dailyCost, due: rfi.due, done: rfi.done, approvedAt: rfi.approvedAt }, source, ...ev };
}

const adf = (text) => ({ type: 'doc', version: 1, content: text.split('\n').map((t) => ({ type: 'paragraph', content: t ? [{ type: 'text', text: t }] : [] })) });
export const comment = (key, text, mode = 'user') => jira(route`/rest/api/3/issue/${key}/comment`, { method: 'POST', body: JSON.stringify({ body: adf(text) }) }, mode);

export async function markAnswered(key) {
  try {
    const t = await jira(route`/rest/api/3/issue/${key}/transitions`);
    const done = (t.transitions || []).find((x) => x.to?.statusCategory?.key === 'done');
    if (done) await jira(route`/rest/api/3/issue/${key}/transitions`, { method: 'POST', body: JSON.stringify({ transition: { id: done.id } }) });
    return !!done;
  } catch (e) { return false; }
}
