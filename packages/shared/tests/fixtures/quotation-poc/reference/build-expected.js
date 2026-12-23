// node reference/build-expected.js          checks the POC against the saved results
// node reference/build-expected.js --write  writes them again (only after an agreed rule change)
const fs = require('fs'), path = require('path'), assert = require('assert');
const { stateFromForm, snapshot, SAMPLE_FORMS } = require('./load-poc'), { diffRevisions } = require('./revision-diff');
const dir = path.join(__dirname, 'expected'), write = process.argv.includes('--write'); let n = 0;
const keep = (name, data) => { const f = path.join(dir, name + '.json'); data = JSON.parse(JSON.stringify(data)); if (write) fs.writeFileSync(f, JSON.stringify(data, null, 1)); else assert.deepStrictEqual(data, JSON.parse(fs.readFileSync(f, 'utf8')), name); n++; };
for (const s of SAMPLE_FORMS) {
  const S = stateFromForm(s.code, s.vals), q = S.q[S.type];
  keep(`TE-QF-${s.code}-sample-${s.n}`, { form: s.file, answers: s.vals, notesToCheck: q.notes.map(x => x.t), scopeEvidence: q.sp, requestedDates: q.dates, snapshot: snapshot(S) });
}
// Requote example: R0 priced, then the customer asks for more output, gives up supplying the motor and gets better terms.
const s = SAMPLE_FORMS[0], S = stateFromForm(s.code, s.vals), q = S.q.machine;
q.pending = false; q.gp = { Extruder: '60000', 'Feeding and venting': '9000', 'Electrical and control': '11000', 'Tools and start-up spares': '2500', Services: '4000' }; q.ex[0][5] = '3000';
const r0 = snapshot(S);
S.f.rev = '1'; q.v.out = 450; q.sp.motor = { s: 'T', src: 'you', e: '', chk: false }; q.gp.Extruder = '67500'; S.f.discount = '3'; q.t.weeks = '18';
const r1 = snapshot(S, 2);
keep('requote-R0', r0); keep('requote-R1', r1); keep('requote-R0-to-R1-changes', diffRevisions(r0, r1));
assert.strictEqual(diffRevisions(r0, r0).count, 0);
console.log(write ? 'Written' : 'Matched', n, 'files');
