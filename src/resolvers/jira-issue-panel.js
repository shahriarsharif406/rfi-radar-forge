import Resolver from '@forge/resolver';
import { route } from '@forge/api';
import { jira, draftFor, comment, markAnswered } from '../lib/atlassian.js';

const resolver = new Resolver();
const keyOf = (req) => req.context.extension.issue.key;

resolver.define('getDraft', async (req) => draftFor(keyOf(req)));

// Human approval step: nothing is posted until a person clicks Approve.
resolver.define('approve', async (req) => {
  const key = keyOf(req);
  const { draft, citation } = req.payload;
  await comment(key, `RFI response (approved by a human, drafted by RFI Radar)\n${draft}\nSource: ${citation}`);
  const prev = await jira(route`/rest/api/3/issue/${key}/properties/rfi`).then((r) => r.value || {}).catch(() => ({}));
  await jira(route`/rest/api/3/issue/${key}/properties/rfi`, { method: 'PUT', body: JSON.stringify({ ...prev, approvedAt: new Date().toISOString() }) });
  const closed = await markAnswered(key);
  return { ok: true, closed };
});

export const handler = resolver.getDefinitions();
