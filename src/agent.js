import { draftFor } from './lib/atlassian.js';

// Rovo action: returns grounded evidence. The agent writes the final wording; a human approves in the issue panel.
export async function draftAction(payload) {
  const key = payload?.issueKey || payload?.context?.jira?.issueKey;
  if (!key) return { error: 'Give me an RFI issue key such as CLSD-6.' };
  const d = await draftFor(key);
  const top = d.matches[0];
  return {
    issue: d.rfi.key, title: d.rfi.title, daysLate: d.rfi.daysLate, dailyCost: d.rfi.dailyCost,
    draft: d.draft,
    citation: top ? `Section ${top.id} - ${top.title}` : 'no matching spec section',
    link: top?.url || '',
    conflict: d.conflicts.length ? `Conflict: ${d.conflicts.map((c) => `${c.a} says ${c.values[0]} ${c.unit}, ${c.b} says ${c.values[1]} ${c.unit}`).join('; ')}. A person must decide.` : 'none',
    specSource: d.source,
    note: 'Draft only. A human approves it in the RFI Radar panel on the issue before anything is posted.',
  };
}
