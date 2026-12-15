// Rulează: node --test   (testează codul chiar din fișierul HTML, fără dependențe)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../circuit-atlas-interactiv.html', import.meta.url), 'utf8');
const script = id => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
const { Engine, LESSONS, MODULES } = vm.runInThisContext(`(()=>{${script('engine')}\n${script('lessons')}\nreturn{Engine,LESSONS,MODULES}})()`);
const { read, solve, settle, probe, diagnose, explain, reduce, routeAll, fmt, parse, clone } = Engine;
const close = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) <= Math.abs(b) * tol + 1e-9, `${a} ≠ ${b}`);
const codes = c => { const { s } = settle(c); return diagnose(c, s).map(d => d.sev + ':' + d.t).join('\n'); };

test('Ohm: I, U, P și curentul prin fire', () => {
  const s = solve(read('E1 bat 0 0 3 V=9; R1 res 8 0 1 R=450 | E1.1-R1.0 R1.1-E1.0'));
  close(s.I.R1, .02); close(s.I.E1, .02); close(s.U.R1, 9); close(s.P.R1, .18); close(s.wireI.w1, .02); close(s.wireI.w2, .02);
});
test('serie și paralel', () => {
  close(probe(read(LESSONS.find(l => l.id === 'mixt').sol)).req, 150);
});
test('punte dezechilibrată, verificată cu formula', () => {
  const s = solve(read(LESSONS.find(l => l.id === 'punte').start));
  close(s.U.V1, 10 * 200 / 300 - 10 * 100 / 250);
});
test('rezistență internă și baterii opuse', () => {
  close(solve(read('E1 bat 0 0 3 V=9 r=1; R1 res 8 0 1 R=2 | E1.1-R1.0 R1.1-E1.0')).U.R1, 6);
  close(solve(read('E1 bat 0 0 0 V=9; E2 bat 8 0 0 V=3; R1 res 4 4 0 R=60 | E1.1-E2.1 E2.0-R1.1 R1.0-E1.0')).I.E1, .1);
});
test('curentul se conservă în fiecare nod', () => {
  for (const l of LESSONS) {
    const c = read(l.sol), { s } = settle(c);
    for (const n of c.parts.filter(p => p.t === 'node')) {
      const sum = c.wires.reduce((t, w) => t + (w.a[0] === n.id ? -s.wireI[w.id] : w.b[0] === n.id ? s.wireI[w.id] : 0), 0);
      assert.ok(Math.abs(sum) < 1e-8, `${l.id}/${n.id}: ${sum}`);
    }
  }
});
test('LED: prag, sens, ardere', () => {
  const led = (R, rot = 1, a = 0) => read(`E1 bat 0 0 3 V=9; R1 res 5 -4 0 R=${R}; D1 led 10 0 ${rot} | E1.1-R1.0 R1.1-D1.${a} D1.${1 - a}-E1.0`);
  const { s } = settle(led(350)); close(s.I.D1, .02, .03); assert.ok(s.converged);
  const r = settle(led(350, 3, 1)).s; assert.ok(Math.abs(r.I.D1) < 1e-9); close(r.U.D1, -9, .001);
  assert.deepEqual(settle(led(100)).burned.map(x => x.id), ['D1']);
  const direct = read('E1 bat 0 0 3 V=9; D1 led 8 0 1 | E1.1-D1.0 D1.1-E1.0');
  assert.ok(solve(direct).converged); assert.equal(settle(direct).burned.length, 1);
});
test('siguranța se arde înaintea LED-ului', () => {
  const c = read('E1 bat 0 0 3 V=9; F1 fuse 5 -4 0 Imax=0.05; D1 led 10 0 1 | E1.1-F1.0 F1.1-D1.0 D1.1-E1.0');
  assert.deepEqual(settle(c).burned.map(x => x.id), ['F1']);
});
test('voltmetrul ideal citește tensiunea pe un întrerupător deschis', () => {
  const s = solve(read('E1 bat 0 0 3 V=9; K1 sw 5 -4 0; R1 res 10 0 1; V1 vm 5 -8 0 | E1.1-K1.0 K1.1-R1.0 R1.1-E1.0 V1.0-K1.0 V1.1-K1.1'));
  close(s.U.V1, 9); assert.equal(s.I.R1, 0);
  assert.equal(solve(read('E1 bat 0 0 3; V1 vm 9 0 1 | E1.1-V1.0')).U.V1, null);
});
test('regim tranzitoriu: RC și RL după o constantă de timp', () => {
  const run = (c, dt, n) => { let st = {}, s; for (let i = 0; i < n; i++) { s = solve(c, { dt, state: st }); st = s.state; } return s; };
  close(run(read('E1 bat 0 0 3 V=10; R1 res 5 -4 0 R=1000; C1 cap 10 0 1 C=0.001 | E1.1-R1.0 R1.1-C1.0 C1.1-E1.0'), .001, 1000).U.C1, 10 * (1 - Math.exp(-1)), .002);
  close(run(read('E1 bat 0 0 3 V=10; R1 res 5 -4 0 R=10; B1 ind 10 0 1 L=1 | E1.1-R1.0 R1.1-B1.0 B1.1-E1.0'), 1e-4, 1000).I.B1, 1 - Math.exp(-1), .002);
});
test('diagnostic', () => {
  const base = 'E1 bat 0 0 3 V=9; L1 bulb 10 0 1';
  assert.match(codes(read(base + ' | E1.1-L1.0')), /nu e închis/);
  assert.match(codes(read(base + ' | E1.1-L1.0 L1.1-E1.0')), /^ok/);
  assert.match(codes(read(base + ' | E1.1-L1.0 L1.1-E1.0 E1.0-E1.1')), /Scurtcircuit!/);
  assert.match(codes(read(base + '; A1 am 14 0 1 | E1.1-L1.0 L1.1-E1.0 A1.0-L1.0 A1.1-L1.1')), /prin ampermetrul <b>A1/);
  assert.match(codes(read(base + '; K1 sw 5 -4 0 | E1.1-K1.0 K1.1-L1.0 L1.1-E1.0')), /K1<\/b> e deschis/);
  assert.match(codes(read(base + '; V1 vm 5 -4 0 | E1.1-V1.0 V1.1-L1.0 L1.1-E1.0')), /V1<\/b> e în serie/);
  assert.match(codes(read(LESSONS.find(l => l.id === 'polaritate').start)), /D1<\/b> e montat invers/);
});
test('calculul pas cu pas ajunge la rezistența reală', () => {
  const c = read(LESSONS.find(l => l.id === 'mixt').sol), r = reduce(c, solve(c));
  close(r.R, 150); assert.equal(r.steps.length, 2);
});
test('firele automate nu trec prin piese sau pini străini', () => {
  for (const l of LESSONS) for (const src of [l.start, l.sol]) {
    const c = read(src), routes = routeAll(c);
    for (const w of c.wires) {
      const r = routes[w.id];
      r.forEach((p, i) => { if (i) assert.equal(Math.abs(p[0] - r[i - 1][0]) + Math.abs(p[1] - r[i - 1][1]), 1, `${l.id} ${w.id}: traseu de rezervă`); });
      for (const p of r.slice(1, -1)) for (const q of c.parts) Engine.DEF[q.t].pins.forEach((_, i) => assert.notDeepEqual(p, Engine.pinPos(q, i), `${l.id} ${w.id} peste ${q.id}`));
    }
  }
});
test('editare: inserare pe fir, ștergere fără ruperea vecinilor', () => {
  const c = read('E1 bat 0 0 3 V=9; L1 bulb 10 0 1 | E1.1-L1.0 L1.1-E1.0'), rt = routeAll(c);
  const y = rt.w1.find((p, i) => i && rt.w1[i + 4]?.[1] === p[1])[1];
  const k = Engine.addPart(c, 'sw', 5, y, 0, { on: true });
  const plan = Engine.dropPlan(c, new Set([k.id]), rt);
  assert.equal(plan.length, 1); Engine.applyPlan(c, plan);
  close(solve(c).I.K1, .3); assert.equal(c.wires.length, 3);
  const d = read(LESSONS.find(l => l.id === 'paralel').sol);
  Engine.removeParts(d, ['L1']); close(solve(d).I.L2, .3); assert.ok(!d.parts.some(p => p.t === 'node'));
});
test('lecțiile: pornirea nu e rezolvată, soluția e', () => {
  assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length);
  for (const l of LESSONS) {
    assert.ok(MODULES.some(m => m.id === l.m)); assert.ok(l.quiz.a[l.quiz.ok]);
    const run = (src, view) => {
      const q = probe(read(src), { view });
      const live = l.act ? q.tran({ T: l.act.at(-1)[0] + 1, n: 600, ev: l.act }).map(o => Engine.facade(o.c, o.s, {})) : [];
      // obiectivele live se îndeplinesc în ordine, ca în interfață; la pornire nu acționează nimeni
      return l.goals.map(g => g.live ? src === l.sol && live.some(x => g.f(x)) : !!g.f(q));
    };
    assert.ok(run(l.sol, 'schema').every(Boolean), `${l.id} soluție: ${run(l.sol, 'schema')}`);
    assert.ok(!run(l.start, 'real').every(Boolean), `${l.id} e rezolvată din start`);
    for (const g of l.goals) assert.doesNotThrow(() => assert.ok(!g.f(probe({ parts: [], wires: [] }))), `${l.id} pe masă goală`);
  }
});
test('explicații fără NaN/undefined', () => {
  for (const l of LESSONS) for (const src of [l.start, l.sol]) {
    const c = read(src), { s } = settle(c);
    for (const p of c.parts) assert.doesNotMatch(JSON.stringify(explain(c, s, p.id)), /NaN|undefined|Infinity/, `${l.id}/${p.id}`);
  }
});
test('formatare și citire valori', () => {
  assert.equal(fmt(.3, 'A'), '300 mA'); assert.equal(fmt(4700, 'Ω'), '4,7 kΩ'); assert.equal(fmt(.9999999, 'A'), '1 A'); assert.equal(fmt(null, 'V'), '—');
  assert.equal(parse('4,7k'), 4700); assert.equal(parse('20 mA'), .02); assert.equal(parse('1M'), 1e6); assert.equal(parse('abc'), null);
});
test('import: refuză date greșite, curăță valori', () => {
  const c = read(LESSONS[0].sol); assert.deepEqual(Engine.sanitize(clone(c)), c);
  assert.equal(Engine.sanitize({ parts: [{ id: '<img>', t: 'bat', x: 0, y: 0 }], wires: [] }), null);
  assert.equal(Engine.sanitize({ parts: [{ id: 'R1', t: 'constructor', x: 0, y: 0 }], wires: [] }), null);
  assert.equal(Engine.sanitize({ parts: [{ id: 'R1', t: 'res', x: 0, y: 0, p: { R: 'x' } }], wires: [] }).parts[0].p.R, 100);
});

test('curent alternativ: amplitudine, valoare eficace, defazaj RC', () => {
  const q = probe(read('G1 ac 0 0 3 V=10 f=50; R1 res 5 -4 0 R=1000; C1 cap 10 0 1 C=0.000003183 | G1.1-R1.0 R1.1-C1.0 C1.1-G1.0'));
  close(q.wave(q.all('ac')[0]).rms, 10 / Math.SQRT2, .01); close(q.wave(q.all('cap')[0]).amp, 10 / Math.SQRT2, .01);
});
test('oscilația LC își păstrează amplitudinea și frecvența', () => {
  const c = read('C1 cap 0 0 1 C=0.0001; B1 ind 6 0 1 L=0.1 | C1.0-B1.0 C1.1-B1.1'), T = 2 * Math.PI * Math.sqrt(1e-5);
  let st = { C1: { v: 10, i: 0 } }, s; st.C1.i = 0;
  for (let i = 0; i < 1000; i++) { s = solve(c, { dt: T / 200, state: st, theta: .55 }); st = s.state; }
  assert.ok(s.U.C1 > 9 && s.U.C1 < 10.1, `după 5 perioade: ${s.U.C1}`);
});
test('constanta de timp: serie, paralel, circuit deschis', () => {
  const i = src => Engine.timeInfo(read(src)).tau;
  close(i(LESSONS.find(l => l.id === 'tau').sol).C1.tau, 2); close(i(LESSONS.find(l => l.id === 'cond-paralel').sol).C1.tau, 3);
  close(i(LESSONS.find(l => l.id === 'bobina').sol).B1.tau, 1); assert.equal(i(LESSONS.find(l => l.id === 'rezervor').start).C1.tau, Infinity);
});
test('vârful de tensiune al bobinei la deschidere: I · R', () => {
  const l = LESSONS.find(l => l.id === 'scanteie'), v = probe(read(l.sol)).tran({ T: 4.2, n: 8000, ev: l.act }).map(o => Math.abs(o.s.U.L1));
  close(Math.max(...v), 27, .03);
});
test('osciloscopul și generatorul supraviețuiesc salvării, valorile stricate nu', () => {
  const c = read(LESSONS.find(l => l.id === 'rezonanta').sol); assert.deepEqual(Engine.sanitize(clone(c)), c);
  const x = Engine.sanitize({ parts: [{ id: 'G1', t: 'ac', x: 0, y: 0, p: { f: 0, wave: '<b>' } }], wires: [], scope: [['G1', 'U'], ['X9', 'U'], ['G1', 'Z']] });
  assert.equal(x.parts[0].p.f, 50); assert.equal(x.parts[0].p.wave, 'sin'); assert.deepEqual(x.scope, [['G1', 'U']]);
  assert.equal(parse('4,7 µF'), 4.7e-6); assert.equal(parse('50 Hz'), 50); assert.equal(parse('100mH'), .1); assert.equal(fmt(3e-7, 'F'), '300 nF');
});
test('diagnostic în timp: încărcare, deconectat cu sarcină, vârf de curent', () => {
  const l = LESSONS.find(l => l.id === 'blitz'), o = probe(read(l.sol)).tran({ T: 6.2, n: 1200, ev: l.act });
  const d = x => diagnose(x.c, x.s).map(m => m.t).join(' ');
  assert.match(d(o[200]), /C1<\/b> se încarcă/); assert.match(d(o.at(-1)), /C1<\/b> alimentează circuitul/);
  const c = read('E1 bat 0 0 3 V=9; C1 cap 8 0 1 C=0.001 | E1.1-C1.0 C1.1-E1.0');
  assert.match(diagnose(c, settle(c, { dt: 1e-4, theta: 1 }).s)[0].t, /Vârf de curent/);
});
const sol = id => read(LESSONS.find(l => l.id === id).sol), start = id => read(LESSONS.find(l => l.id === id).start);
test('diodă: cădere directă, blocare, ardere fără limitare', () => {
  const s = solve(sol('dioda')); assert.ok(s.U.D1 > .65 && s.U.D1 < .95, `${s.U.D1}`); assert.ok(s.converged);
  assert.equal(settle(read('E1 bat 0 0 3 V=9; D1 dio 8 0 1 | E1.1-D1.0 D1.1-E1.0')).burned[0].id, 'D1');
});
test('tranzistor: β în zona activă, saturație, conservarea curentului', () => {
  const s = solve(sol('beta')), [c, b] = s.ei.Q1; close(c.I / b.I, 100, .001); close(s.I.Q1, .02, .02);
  const t = solve(sol('npn')); assert.ok(t.U.Q1 < .3 && t.converged); assert.equal(Engine.modeOf(sol('npn').parts.find(p => p.id === 'Q1'), t), 'saturat');
  close(Math.abs(t.I.E1), t.I.L1 + t.I.K1, 1e-4);
  const p = solve(sol('pnp')); assert.ok(p.I.Q1 > .28 && p.U.Q1 < .3 && p.converged); close(Math.abs(p.I.E1), p.I.Q1 + p.ei.Q1[1].I, 1e-4);
});
test('MOSFET: zona de saturație respectă legea pătratică', () => {
  const s = solve(read('E1 bat 0 0 3 V=9; E2 bat 8 4 3 V=2.5; R1 res 16 -5 1 R=10; Q1 nmos 16 1 0 | E1.1-R1.0 R1.1-Q1.0 Q1.1-E1.0 E2.1-Q1.2 E2.0-E1.0'));
  close(s.I.Q1, .125, .001); assert.ok(s.converged);
});
test('amplificator op.: câștig, saturație, histerezis', () => {
  close(solve(sol('inversor')).U.AO1, -5, .001);
  const c = sol('inversor'); c.parts.find(p => p.id === 'E1').p.V = 5; close(solve(c).U.AO1, -12, .02);
  const h = 'AO1 op 13 0 0; R2 res 13 5 0 R=10000; R3 res 10 9 1 R=10000; E1 bat 4 4 3 V=1; GND1 gnd 10 13 0 | AO1.1-R2.0 R2.1-AO1.2 R3.0-R2.0 R3.1-GND1.0 E1.1-AO1.0 E1.0-GND1.0';
  assert.ok(solve(read(h), { state: { AO1: { reg: 1 } } }).U.AO1 > 11); assert.ok(solve(read(h), { state: { AO1: { reg: -1 } } }).U.AO1 < -11);
});
test('toate lecțiile converg, și static, și în timp', () => {
  for (const l of LESSONS) for (const src of [l.start, l.sol]) {
    const c = read(src); assert.ok(settle(c).s.converged, l.id);
    if (Engine.isTime(c)) { const T = Engine.timeInfo(c).span * 2; assert.ok(probe(c).tran({ T, n: 200 }).every(o => o.s.converged), l.id + ' în timp'); }
  }
});
test('dioda rezistă la vârful de încărcare, oricând ai adăuga condensatorul, dar nu la un scurtcircuit', () => {
  for (let k = 0; k < 10; k++) {
    const r = probe(start('filtraj')).tran({ T: .1, n: 1000, ev: [[.02 + k * .002, c => { const p = Engine.addPart(c, 'cap', 50, 50, 1, { C: .001 }); Engine.connect(c, [p.id, 0], ['R1', 0]); Engine.connect(c, [p.id, 1], ['R1', 1]); }]] });
    assert.ok(!r.at(-1).c.parts.some(p => p.broken), `la ${k}`);
  }
  const s = probe(start('filtraj')).tran({ T: .1, n: 1000, ev: [[.02, c => Engine.connect(c, ['R1', 0], ['R1', 1])]] });
  assert.ok(s.at(-1).c.parts.some(p => p.broken));
});
test('sursa de semnal a unui amplificator nu e raportată ca circuit deschis', () => {
  const c = sol('neinversor'); assert.doesNotMatch(diagnose(c, settle(c, { dt: 1e-4, t: .005, theta: 1 }).s).map(d => d.t).join(), /nu e închis/);
});
