import { route } from '@forge/api';
import { jira, comment } from './lib/atlassian.js';
import { exposure } from './core/exposure.js';

// Scheduled: one alert comment each time an open RFI changes level (amber -> red).
export async function sweep() {
  const s = await jira(route`/rest/api/3/search/jql`, { method: 'POST', body: JSON.stringify({ jql: 'labels = rfi AND statusCategory != Done AND duedate <= 2d', fields: ['summary', 'duedate'], maxResults: 50 }) }, 'app');
  let alerts = 0;
  for (const i of s.issues || []) {
    const p = await jira(route`/rest/api/3/issue/${i.key}/properties/rfi`, {}, 'app').then((r) => r.value || {}).catch(() => ({}));
    const e = exposure({ due: i.fields.duedate, dailyCost: p.dailyCost }, new Date().toISOString());
    const level = e.daysLate > 0 ? 'late' : 'soon';
    if (p.alerted === level) continue;
    await comment(i.key, level === 'late' ? `RFI Radar: this RFI is ${e.daysLate} day(s) late. Exposure so far: $${e.amount.toLocaleString('en-US')}.` : 'RFI Radar: this RFI is due within 2 days.', 'app');
    await jira(route`/rest/api/3/issue/${i.key}/properties/rfi`, { method: 'PUT', body: JSON.stringify({ ...p, alerted: level }) }, 'app');
    alerts++;
  }
  return { alerts };
}
