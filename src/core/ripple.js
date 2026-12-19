// Estimated knock-on effect of a late RFI on downstream trades. Shares are assumptions, editable here.
export const FLOW = {
  Glazing: [['Drywall', 4, 0.45], ['Painting', 9, 0.25], ['Flooring', 12, 0.2], ['Submittals', 0, 0.3]],
  Mechanical: [['Ceiling grid', 3, 0.4], ['Insulation', 5, 0.3], ['Drywall', 7, 0.3], ['Commissioning', 14, 0.2]],
  Plumbing: [['Waterproofing', 2, 0.5], ['Tiling', 6, 0.4], ['Fixtures', 9, 0.25]],
  Doors: [['Painting', 3, 0.2], ['Security', 5, 0.3]],
  Drywall: [['Painting', 3, 0.4], ['Flooring', 6, 0.3], ['Imaging fit-out', 8, 0.5]],
};
const DEFAULT = [['Follow-on trades', 3, 0.3], ['Submittals', 0, 0.2]];

/** rfi: {trade, dailyCost, daysLate} -> {nodes:[{name,lag,knockDays,cost}], total} */
export function ripple(rfi) {
  const late = Number(rfi.daysLate) || 0;
  const base = Number(rfi.dailyCost) || 0;
  const nodes = (FLOW[rfi.trade] || DEFAULT).map(([name, lag, share]) => {
    const knockDays = Math.max(0, late - lag);
    return { name, lag, share, knockDays, cost: Math.round(base * share * knockDays) };
  });
  return { nodes, total: nodes.reduce((s, n) => s + n.cost, 0) };
}
