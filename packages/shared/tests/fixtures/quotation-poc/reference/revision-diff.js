// Compares two revision snapshots and lists what changed. Pure function: no database, no screen.
// Root changes (requirement, inputs, scope) come first; their effects (calculated values, BOM, price) follow.
const SUPPLY = { T: 'Testron', C: 'Customer', N: 'Not needed' };
const show = v => Array.isArray(v) ? v.join(', ') : v === '' || v == null ? 'Blank' : String(v);
const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');
const money = (minor, cur) => (minor / 100).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + cur;
const LABELS = {
  customer: { customer: 'Customer name', address: 'Address', contact: 'Contact person', email: 'Email', phone: 'Phone', reference: 'Reference' },
  terms: { deliveryWeeks: 'Delivery (weeks)', advancePercent: 'Advance (%)', secondPercent: 'Second payment (%)', secondDue: 'Second payment due', thirdPercent: 'Third payment (%)', thirdDue: 'Third payment due', warrantyMonths: 'Warranty (months)', incoterms: 'Incoterms', origin: 'Country of origin', validityDays: 'Validity (days)' }
};

function diffRevisions(prev, next) {
  if (prev.type !== next.type) throw new Error('Revisions of one quotation must have the same type.');
  const out = [], add = (area, kind, item, field, from, to) => out.push({ area, kind, item, field, from: show(from), to: show(to) });
  const byKey = (list, k = 'key') => new Map(list.map(x => [x[k], x]));
  if (prev.requirementVersion !== next.requirementVersion) add('Requirement', 'changed', 'Requirement document', 'version', prev.requirementVersion, next.requirementVersion);
  for (const [k, l] of Object.entries(LABELS.customer)) if (!same(prev.customer[k], next.customer[k])) add('Customer', 'changed', l, 'value', prev.customer[k], next.customer[k]);
  for (const k of new Set([...Object.keys(prev.inputs), ...Object.keys(next.inputs)])) {
    const a = prev.inputs[k], b = next.inputs[k];
    if (!same(a?.value, b?.value) && String(a?.value) !== String(b?.value)) add('Inputs', 'changed', (b || a).label, 'value', a?.value, b?.value);
  }
  // Scope and BOM. A line that is "Not needed" counts as absent from the offer.
  const A = byKey(prev.lines), B = byKey(next.lines), scope = [], bom = [];
  for (const k of new Set([...A.keys(), ...B.keys()])) {
    const a = A.get(k), b = B.get(k), sa = a ? a.supply : 'N', sb = b ? b.supply : 'N', name = (b || a).item;
    if (sa === 'N' && sb === 'N') continue;
    if (sa !== sb) {
      if (a && b) scope.push(['Scope', 'changed', name, 'supplied by', SUPPLY[sa], SUPPLY[sb]]);
      else bom.push(['Bill of materials', b ? 'added' : 'removed', name, 'line', b ? '' : `${a.qty} ${a.unit}, ${a.specification}`, b ? `${b.qty} ${b.unit}, ${b.specification}` : '']);
      if (!(a && b) || sa === 'N' || sb === 'N') continue;
    }
    for (const [f, l] of [['item', 'name'], ['specification', 'specification'], ['material', 'material'], ['qty', 'quantity'], ['unit', 'unit']]) if (!same(a[f], b[f])) bom.push(['Bill of materials', 'changed', name, l, a[f], b[f]]);
  }
  scope.forEach(x => add(...x));
  if (!same(prev.barrels, next.barrels)) add('Drawing', 'changed', 'Barrel layout', 'order', prev.barrels, next.barrels);
  const C = byKey(prev.calculated, 'name'), E = byKey(next.calculated, 'name');
  for (const k of new Set([...C.keys(), ...E.keys()])) if (!same(C.get(k)?.value, E.get(k)?.value)) add('Calculated values', 'changed', k, 'value', C.get(k)?.value, E.get(k)?.value);
  bom.forEach(x => add(...x));
  const G = byKey(prev.sections, 'title'), H = byKey(next.sections, 'title');
  for (const t of new Set([...G.keys(), ...H.keys()])) {
    const a = (G.get(t)?.text || '').split('\n').filter(Boolean), b = (H.get(t)?.text || '').split('\n').filter(Boolean);
    const gone = a.filter(x => !b.includes(x)), came = b.filter(x => !a.includes(x)), label = x => (x.match(/^(.{1,43}?): /) || [])[1];
    // "Label: value" lines with the same label are one change, not a removal and an addition
    for (const x of gone) { const l = label(x), i = l ? came.findIndex(y => label(y) === l) : -1; if (i >= 0) { const y = came.splice(i, 1)[0]; add('Technical sections', 'changed', t, l, x.slice(l.length + 2), y.slice(l.length + 2)); } else add('Technical sections', 'removed', t, 'text', x, ''); }
    came.forEach(x => add('Technical sections', 'added', t, 'text', '', x));
  }
  for (const [k, l] of Object.entries(LABELS.terms)) if (String(prev.terms[k] ?? '') !== String(next.terms[k] ?? '')) add('Commercial terms', 'changed', l, 'value', prev.terms[k], next.terms[k]);
  const p = prev.offer, n = next.offer, P = byKey(p.rows), N = byKey(n.rows), curChanged = p.currency !== n.currency;
  if (curChanged) add('Price', 'changed', 'Currency', 'value', p.currency, n.currency);
  for (const k of new Set([...P.keys(), ...N.keys()])) {
    const a = P.get(k), b = N.get(k);
    if (!a || !b) add('Price', b ? 'added' : 'removed', (b || a).description, 'amount', a ? money(a.amountMinor, p.currency) : '', b ? money(b.amountMinor, n.currency) : '');
    else { if (curChanged || a.amountMinor !== b.amountMinor) add('Price', 'changed', b.description, 'amount', money(a.amountMinor, p.currency), money(b.amountMinor, n.currency)); if (a.hsn !== b.hsn) add('Price', 'changed', b.description, 'HSN / SAC', a.hsn, b.hsn); }
  }
  if (p.totalsMinor.freight !== n.totalsMinor.freight) add('Price', 'changed', 'Freight', 'amount', money(p.totalsMinor.freight, p.currency), money(n.totalsMinor.freight, n.currency));
  if (p.discountPercent !== n.discountPercent) add('Price', 'changed', 'Discount', 'percent', p.discountPercent, n.discountPercent);
  if (p.taxPercent !== n.taxPercent) add('Price', 'changed', 'Tax', 'percent', p.taxPercent, n.taxPercent);
  if (curChanged || p.totalsMinor.total !== n.totalsMinor.total) add('Price', 'changed', 'Grand total', 'amount', money(p.totalsMinor.total, p.currency), money(n.totalsMinor.total, n.currency));
  return { fromRevision: prev.revision, toRevision: next.revision, count: out.length, sameCurrency: !curChanged, totalChangeMinor: curChanged ? null : n.totalsMinor.total - p.totalsMinor.total, changes: out };
}
module.exports = { diffRevisions };
