// Loads the POC logic in Node without a browser, so results can be compared with the ported code.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'poc');
global.window = global;
for (const f of ['masters', 'rules', 'form-fields', 'samples', 'forms', 'drawings', 'formats', 'engine'])
  vm.runInThisContext(fs.readFileSync(path.join(dir, f + '.js'), 'utf8'), { filename: f + '.js' });

const TODAY = '2026-12-23'; // fixed, because machine age and dates depend on it
const NAMES = { ht: 'Barrel heaters', tc: 'Thermocouples', sh: 'Screw shafts', br: 'Barrels', cv: 'Screw elements', di: 'Die', oil: 'Gearbox oil', gs: 'Seal kit', kv: 'Pelletizer knives', lp: 'Liquid dosing pump', sf: 'Side feeder', vp: 'Vacuum pump', wb: 'Water bath', ak: 'Air knife', pe: 'Pelletizer', vs: 'Classifier', fi: 'Filler or additive' };

// Same steps as useForm() in poc/wizard.js, without the screen code.
function stateFromForm(code, vals, today = TODAY) {
  const m = FORMS.map(code, vals, today), q = ENGINE.fresh(m.type, m.v);
  Object.assign(q.x, m.x); Object.assign(q.t, m.t);
  Object.assign(q, { sp: m.sp, notes: m.notes, from: m.from, rows: m.rows, fb: m.fb, deliver: m.deliver, pre: m.pre || 'line', dates: m.dates, form: { code, date: vals[code === '002' ? 'f0001' : code + '_1'] || '', filled: m.filled } });
  const S = { type: m.type, seq: 1, photos: {}, m: { ...JSON.parse(JSON.stringify(MASTERS)), rules: ENGINE.rules() }, q: { [m.type]: q },
    f: { qno: 'TE-QTN-202612-0001', rev: '0', date: today, validity: '30', currency: 'USD', by: '', discount: '0', tax: '0', subject: '', ...m.f } };
  const have = ENGINE.derive(S).all.map(l => l.key);
  for (const k of Object.keys(q.sp)) if (q.sp[k].s === 'C' && q.sp[k].src === 'text' && !have.includes(k) && NAMES[k]) {
    q.add.push({ key: 'cx-' + k, item: NAMES[k], spec: 'To suit the machine', m: 'none', moc: 'Not applicable', qty: 1, unit: 'set' });
    q.sp['cx-' + k] = q.sp[k]; delete q.sp[k];
  }
  return S;
}

// Plain, storable copy of everything a revision says. This is the shape the revision comparison uses.
function snapshot(S, requirementVersion = 1) {
  const D = ENGINE.derive(S), f = D.f, line = l => ({ key: l.key, group: l.grp, item: l.item, specification: l.spec, material: l.moc, qty: Number(l.qty), unit: l.unit, supply: l.sp, source: l.src, reason: l.why });
  return JSON.parse(JSON.stringify({
    type: D.type, revision: Number(f.rev), requirementVersion,
    customer: Object.fromEntries(['customer', 'address', 'contact', 'email', 'phone', 'reference'].map(k => [k, f[k] || ''])),
    inputs: Object.fromEntries(RULES.T[D.type].f.map(x => [x[0], { label: x[1], value: D.v[x[0]] }])),
    lines: D.all.map(line), barrels: D.type === 'machine' ? D.g.strip.map(s => s.t) : null,
    calculated: D.g.calc.map(c => ({ name: c[0], value: String(c[1]) })), warnings: D.g.fl, sections: D.sec.map(s => ({ title: s.t, text: s.x })),
    offer: { currency: f.currency, pending: D.pending, rows: D.rows.map(r => ({ key: r.x !== undefined ? 'charge-' + r.x : r.k, description: r.d, hsn: r.h, qty: Number(r.q), unit: r.u, rate: r.r, amountMinor: r.a })), discountPercent: Number(f.discount), taxPercent: Number(f.tax), totalsMinor: { goods: D.tot.goods, freight: D.tot.fr, subtotal: D.tot.sub, discount: D.tot.dis, tax: D.tot.tax, total: D.tot.total }, missingRates: D.tot.miss },
    terms: { deliveryWeeks: f.weeks, advancePercent: f.p1, secondPercent: f.p2, secondDue: f.ev2, thirdPercent: f.p3, thirdDue: f.ev3, warrantyMonths: f.warranty, incoterms: f.inco, origin: f.origin, validityDays: f.validity }
  }));
}
module.exports = { stateFromForm, snapshot, TODAY, SAMPLE_FORMS: global.SAMPLE_FORMS, ENGINE: global.ENGINE };
