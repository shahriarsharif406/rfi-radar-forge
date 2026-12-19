// Deterministic fallback: find the best matching spec section for an RFI question.
const STOP = new Set('the a an of to in is are for and or on at by with what which does do be as it this that from'.split(' '));
const tok = (s) => (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w));

/** sections: [{id, title, text, url}] -> ranked matches with a score. */
export function rank(question, sections) {
  const q = new Set(tok(question));
  return sections
    .map((s) => {
      const words = tok(s.title + ' ' + s.text);
      const hit = words.filter((w) => q.has(w)).length;
      const titleHit = tok(s.title).filter((w) => q.has(w)).length * 3;
      return { ...s, score: hit + titleHit };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** Flags two top sections that mention different values for the same unit (e.g. mm, psi, hours). */
export function conflicts(matches) {
  const out = [];
  const nums = (t) => [...t.matchAll(/(\d+(?:\.\d+)?)\s?(mm|cm|m|psi|mpa|hours|hrs|days|%)/gi)].map((m) => [m[2].toLowerCase(), m[1]]);
  for (let i = 0; i < matches.length; i++)
    for (let j = i + 1; j < matches.length; j++) {
      const a = nums(matches[i].text), b = nums(matches[j].text);
      for (const [u, v] of a) for (const [u2, v2] of b) if (u === u2 && v !== v2) out.push({ a: matches[i].id, b: matches[j].id, unit: u, values: [v, v2] });
    }
  return out.slice(0, 3);
}

/** Template draft used when no LLM is available (clearly labelled). */
export function templateDraft(rfi, matches) {
  const top = matches[0];
  if (!top) return `DRAFT (no spec match found): Please review ${rfi.key} manually.`;
  return `DRAFT (rule-based, review required): Per ${top.id} "${top.title}", ${top.text.split('.')[0].trim()}. Source: ${top.url || top.id}.`;
}

/** Split Confluence storage-format HTML (or plain text) into sections at h1-h4 headings. */
export function splitSections(html, pageTitle = '', url = '') {
  const clean = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const parts = String(html || '').split(/<h[1-4][^>]*>/i);
  const out = [];
  parts.forEach((p, i) => {
    if (i === 0) { const t = clean(p); if (t) out.push({ id: pageTitle || 'Page', title: pageTitle || 'Page', text: t, url }); return; }
    const [head, ...rest] = p.split(/<\/h[1-4]>/i);
    const title = clean(head); const text = clean(rest.join(' '));
    if (title || text) out.push({ id: (title.match(/\d\d \d\d \d\d/) || [title])[0], title, text, url });
  });
  return out;
}

/** Full evidence pack for one RFI: ranked sections, conflict flag, draft text. */
export function evidence(rfi, sections) {
  const q = `${rfi.title} ${rfi.spec || ''}`;
  let m = rank(q, sections);
  const specKey = (rfi.spec || '').replace(/^Section\s*/i, '');
  const pinned = sections.find((s) => specKey && s.id === specKey);
  if (pinned) m = [pinned, ...m.filter((x) => x.id !== pinned.id)];
  m = m.slice(0, 4);
  const cf = conflicts(m);
  return { matches: m.map(({ id, title, text, url, score }) => ({ id, title, text, url, score })), conflicts: cf, draft: templateDraft(rfi, m) };
}
