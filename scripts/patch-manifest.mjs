// Run in the repo root: node scripts/patch-manifest.mjs
import fs from 'node:fs';
import { parseDocument } from 'yaml';
const doc = parseDocument(fs.readFileSync('manifest.yml', 'utf8'));
const m = doc.toJS();
m.modules ||= {};
m.modules.function ||= [];
const fn = (handler, key) => {
  let f = m.modules.function.find((x) => x.handler === handler);
  if (!f) { f = { key, handler }; m.modules.function.push(f); }
  return f.key;
};
const globalFn = fn('jira-global-page.handler', 'global-resolver');
const panelFn = fn('jira-issue-panel.handler', 'panel-resolver');
const agentFn = fn('agent.draftAction', 'draft-action');
const sweepFn = fn('sweep.sweep', 'deadline-sweep');

const gp = m.modules['jira:globalPage'] ||= [];
if (!(m.modules['jira:projectPage'] ||= []).find((x) => x.key === 'rfi-ripple')) m.modules['jira:projectPage'].push({ key: 'rfi-ripple', title: 'RFI Ripple', resource: 'ripple-ui', resolver: { function: globalFn } });
const ip = m.modules['jira:issuePanel'] ||= [];
if (ip[0]) { ip[0].resolver = { function: panelFn }; ip[0].title = 'RFI Radar'; ip[0].icon ||= 'https://developer.atlassian.com/platform/forge/images/icons/issue-panel-icon.svg'; }

m.modules['rovo:agent'] = [{
  key: 'rfi-radar-agent', name: 'RFI Radar', description: 'Prices late construction RFIs and drafts the answer from your specification pages, with a citation.',
  prompt: fs.readFileSync('src/prompt.txt', 'utf8'),
  conversationStarters: ['What does CLSD-6 cost us and what should we answer?', 'Which RFIs are late and what is the exposure?'],
  actions: ['draft-rfi-response'],
}];
m.modules.action = [{
  key: 'draft-rfi-response', name: 'Draft RFI response', function: agentFn, actionVerb: 'GET',
  description: 'Finds the relevant spec section in Confluence for a Jira RFI issue and returns a cited draft answer, cost exposure and any conflict between sections.',
  inputs: { issueKey: { title: 'Issue key', type: 'string', required: true, description: 'Jira issue key of the RFI, for example CLSD-6' } },
}];
m.modules.scheduledTrigger = [{ key: 'rfi-deadline-sweep', function: sweepFn, interval: 'hour' }];

m.resources ||= [];
if (!m.resources.find((r) => r.key === 'ripple-ui')) m.resources.push({ key: 'ripple-ui', path: 'static/ripple' });

m.permissions ||= {}; m.permissions.scopes ||= [];
for (const s of ['read:jira-work', 'write:jira-work', 'read:confluence-content.all', 'write:confluence-content', 'read:confluence-space.summary', 'search:confluence','read:space:confluence','write:page:confluence'])
  if (!m.permissions.scopes.includes(s)) m.permissions.scopes.push(s);

fs.writeFileSync('manifest.yml', new (await import('yaml')).Document(m).toString({ lineWidth: 0 }));
console.log('manifest patched');
