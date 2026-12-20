import { route } from '@forge/api';
import { draftFor, jira } from './lib/atlassian.js';
import { board } from './core/exposure.js';

// Rovo action: returns grounded evidence. The agent writes the final wording; a human approves in the issue panel.
export async function draftAction(payload) {
  const key = payload?.issueKey || payload?.context?.jira?.issueKey;
  if (!key) return { error: 'Give me an RFI issue key such as CLSD-6.' };
  const d = await draftFor(key);
  const top = d.matches[0];
  return {
    issue: d.rfi.key, title: d.rfi.title, daysLate: d.rfi.daysLate, dailyCost: d.rfi.dailyCost,
    specExcerpts: d.matches.slice(0, 3).map((m) => ({ section: m.id, title: m.title, text: m.text.slice(0, 700), link: m.url || '' })),
    fallbackDraft: d.draft,
    citation: top ? `Section ${top.id} - ${top.title}` : 'no matching spec section',
    link: top?.url || '',
    conflict: d.conflicts.length ? `Conflict: ${d.conflicts.map((c) => `${c.a} says ${c.values[0]} ${c.unit}, ${c.b} says ${c.values[1]} ${c.unit}`).join('; ')}. A person must decide.` : 'none',
    specSource: d.source,
    note: 'Draft only. A human approves it in the RFI Radar panel on the issue before anything is posted.',
  };
}

// Rovo action: every RFI with its late days and dollar exposure, so the agent can answer portfolio questions.
export async function listAction() {
  const s = await jira(route`/rest/api/3/search/jql`, { method: 'POST', body: JSON.stringify({ jql: 'labels = rfi ORDER BY created ASC', fields: ['summary', 'duedate', 'status'], maxResults: 50 }) }, 'user');
  const rfis = await Promise.all((s.issues || []).map(async (i) => {
    let p = {};
    try { p = (await jira(route`/rest/api/3/issue/${i.key}/properties/rfi`, {}, 'user')).value || {}; } catch (e) { /* none */ }
    return { key: i.key, title: i.fields.summary, due: i.fields.duedate, status: i.fields.status?.statusCategory?.key === 'done' ? 'answered' : 'open', dailyCost: p.dailyCost || 0, trade: p.trade || '', spec: p.spec || '' };
  }));
  const b = board(rfis.filter((r) => r.due), new Date().toISOString());
  return b;
}
