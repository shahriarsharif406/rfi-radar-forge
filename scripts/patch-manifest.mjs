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
const listFn = fn('agent.listAction', 'list-action');
const sweepFn = fn('sweep.sweep', 'deadline-sweep');

const gpAll = (m.modules['jira:globalPage'] || []).filter((x) => x.key !== 'rfi-ripple');
if (gpAll[0]) { delete gpAll[0].render; gpAll[0].resource = 'radar-ui'; gpAll[0].resolver = { function: globalFn }; gpAll[0].title = 'RFI Radar'; }
m.modules['jira:globalPage'] = gpAll.slice(0, 1);
delete m.modules['jira:projectPage'];
const ip = m.modules['jira:issuePanel'] ||= [];
if (ip[0]) { ip[0].resolver = { function: panelFn }; ip[0].title = 'RFI Radar'; ip[0].icon ||= 'https://developer.atlassian.com/platform/forge/images/icons/issue-panel-icon.svg'; }

m.modules['rovo:agent'] = [{
  key: 'rfi-radar-agent', name: 'RFI Radar', description: 'Prices late construction RFIs and drafts the answer from your specification pages, with a citation.',
  prompt: fs.readFileSync('src/prompt.txt', 'utf8'),
  conversationStarters: ['What does CLSD-6 cost us and what should we answer?', 'Which RFIs are late and what is the exposure?'],
  actions: ['draft-rfi-response', 'list-rfis'],
}];
m.modules.action = [{
  key: 'draft-rfi-response', name: 'Draft RFI response', function: agentFn, actionVerb: 'GET',
  description: 'Finds the relevant spec section in Confluence for a Jira RFI issue and returns a cited draft answer, cost exposure and any conflict between sections.',
  inputs: { issueKey: { title: 'Issue key', type: 'string', required: true, description: 'Jira issue key of the RFI, for example CLSD-6' } },
},{
  key: 'list-rfis', name: 'List RFIs by exposure', function: listFn, actionVerb: 'GET',
  description: 'Lists every RFI in Jira with days late, dollar exposure and status, worst first, plus the total exposure.',
  inputs: { onlyLate: { title: 'Only late', type: 'string', required: false, description: 'Set to yes to list only late RFIs' } },
}];
m.modules.scheduledTrigger = [{ key: 'rfi-deadline-sweep', function: sweepFn, interval: 'hour' }];

m.resources ||= [];
m.resources = m.resources.filter((r) => r.key !== 'ripple-ui' && r.key !== 'radar-ui'); m.resources.push({ key: 'radar-ui', path: 'static/radar' });

m.permissions ||= {}; m.permissions.scopes ||= [];
for (const s of ['read:jira-work', 'write:jira-work', 'read:confluence-content.all', 'write:confluence-content', 'read:confluence-space.summary', 'search:confluence', 'read:space:confluence', 'write:page:confluence'])
  if (!m.permissions.scopes.includes(s)) m.permissions.scopes.push(s);

fs.writeFileSync('manifest.yml', new (await import('yaml')).Document(m).toString({ lineWidth: 0 }));
console.log('manifest patched');
