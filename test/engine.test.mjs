// Rulează: node --test   (testează codul chiar din fișierul HTML, fără dependențe)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../circuit-atlas-interactiv.html', import.meta.url), 'utf8');
const script = id => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
// Limba se citește din localStorage la încărcare, deci fiecare limbă are propria copie a codului.
const boot = lang => {
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => lang }, configurable: true, writable: true });
  return vm.runInThisContext(`(()=>{${['i18n', 'engine', 'lessons', 'theory'].map(script).join('\n')}\nreturn{Engine,LEGEND,WHAT,benchOf,lessonText,LESSONS,LABS,DRILLS,checkDrill,MODULES,LEVELS,Theory,LANG}})()`);
};
const RO = boot('ro'), EN = boot(null);
const { Engine, LESSONS, MODULES } = RO;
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

/* ── etapa 4: digital ── */
const set = m => c => c.parts.forEach(p => { if (p.id in m) p.p.on = !!m[p.id]; });
const msgs = c => diagnose(c, settle(c).s).map(d => d.t).join(' | ');
test('porțile respectă tabelele de adevăr', () => {
  const T = { and: '0001', or: '0111', nand: '1110', nor: '1000', xor: '0110' };
  for (const [t, exp] of Object.entries(T)) {
    const q = probe(read(`IN1 lin 0 -3 0; IN2 lin 0 3 0; U1 ${t} 8 0 0; S1 probe 15 0 0 | IN1.0-U1.0 IN2.0-U1.1 U1.2-S1.0`));
    assert.equal([0, 1, 2, 3].map(n => q.sim(set({ IN1: n >> 1, IN2: n & 1 })).bit('S1')).join(''), exp, t);
  }
});
test('logica fără simbol de masă merge, iar intrarea nelegată e „în aer”', () => {
  assert.match(msgs(read('IN1 lin 0 0 0; U1 and 8 0 0 | IN1.0-U1.0')), /Intrarea B a lui <b>U1<\/b> e „în aer”/);
  assert.match(msgs(read('E1 bat 0 0 3 V=5; R1 res 5 -5 0; U1 not 10 -5 0 | E1.1-R1.0 R1.1-U1.0')), /fără masă comună/);
});
test('diagnostic digital: ieșiri în conflict, 9 V la intrare, zona interzisă, buclă, reset nelegat', () => {
  assert.match(msgs(read('IN1 lin 0 0 0 on=true; IN2 lin 0 4 0 | IN1.0-IN2.0')), /se scurtcircuitează/);
  const v = V => msgs(read(`E1 bat 0 0 3 V=${V}; S1 probe 8 -4 0; GND1 gnd 0 5 0 | E1.1-S1.0 E1.0-GND1.0`));
  assert.match(v(9), /s-ar strica/); assert.match(v(2.5), /zona interzisă/); assert.match(v(5), /nivel clar/);
  assert.match(msgs(read('U1 not 0 0 0 | U1.0-U1.1')), /se contrazice/);
  assert.doesNotMatch(msgs(read('IN1 lin 0 0 0; IN2 lin 0 4 0; U1 dff 8 0 0 | IN1.0-U1.0 IN2.0-U1.1')), /în aer/);
});
test('latch SAU-NU: se stabilizează la pornire și ține minte', () => {
  const c = sol('latch'), { s } = settle(c); assert.equal(s.osc, false); assert.notEqual(s.dig.S1.i[0], s.dig.S2.i[0]);
});
test('bistabil: un ceas deja la 1 la pornire nu e front; resetul câștigă', () => {
  const q = probe(read('IN1 lin 0 -3 0 on=true; IN2 lin 0 3 0 on=true; IN3 lin 0 8 0; U1 dff 10 0 0 | IN1.0-U1.0 IN2.0-U1.1 IN3.0-U1.2'));
  assert.equal(q.s.dig.U1.q, 0);
  assert.deepEqual(q.seq(set({ IN2: 0 }), set({ IN2: 1 }), set({ IN3: 1 }), set({ IN3: 0 })).map(x => x.s.dig.U1.q), [0, 1, 0, 0]);
});
test('555 astabil: perioada și praguri; monostabil: durată', () => {
  const r = probe(sol('astabil')).tran({ T: 4, n: 2000 }), up = r.filter((o, i) => i && o.s.dig.U1.q && !r[i - 1].s.dig.U1.q).map(o => o.t);
  close(up.at(-1) - up.at(-2), Math.LN2 * (1000 + 2 * 71600) * 1e-5, .01);
  const v = r.filter(o => o.t > 2).map(o => o.s.U.C1); close(Math.min(...v), 3, .02); close(Math.max(...v), 6, .02);
  assert.ok(r.every(o => o.s.U.C1 > -.01), 'descărcarea nu trece sub 0');
  const m = probe(sol('monostabil')).tran({ T: 5, n: 2000, ev: [[.5, set({ K1: 1 })], [.6, set({ K1: 0 })]] }), hi = m.filter(o => o.s.dig.U1.q);
  close(hi.at(-1).t - hi[0].t, Math.log(3) * 27300 * 1e-4, .01); assert.ok(m.every(o => o.s.U.C1 > -.05), 'fără oscilații numerice la descărcare');
});
test('555: curentul se conservă, iar alimentarea peste 18 V îl arde', () => {
  const s = probe(sol('astabil')).tran({ T: .5, n: 200 }).at(-1).s; close(Math.abs(s.I.E1), Math.abs(s.I.R1) + Math.abs(s.ei.U1[0].I) + Math.abs(s.ei.U1[3].I), 1e-6);
  const c = sol('astabil'); c.parts.find(p => p.id === 'E1').p.V = 24; assert.ok(settle(c).burned.some(x => x.id === 'U1'));
  assert.match(msgs(read('U1 t555 0 0 0; E1 bat 9 0 3 | E1.0-U1.1')), /nu e alimentat/);
});
test('piesele digitale supraviețuiesc salvării, butonul se salvează neapăsat', () => {
  for (const id of ['cronometru', 'registru', 'vot']) assert.deepEqual(Engine.sanitize(clone(sol(id))), sol(id));
  const c = sol('pulldown'); c.parts.find(p => p.t === 'btn').p.on = true; assert.equal(Engine.sanitize(clone(c)).parts.find(p => p.t === 'btn').p.on, false);
});

/* ── borna ── */
const DIV = 'E1 bat 0 6 3 V=12; R1 res 8 2 1 R=1000; R2 res 8 10 1 R=1000; X1 out 14 6 0 | E1.1-R1.0 R1.1-R2.0 R2.1-E1.0 X1.0-R2.0';
test('borna: tensiunea față de masă, fără să încarce circuitul', () => {
  const s = solve(read(DIV));close(s.U.X1, 6); close(s.I.E1, .006); assert.equal(s.I.X1, 0);
  // Cu masa la mijlocul divizorului, aceeași bornă arată 0 V, iar una la borna − arată −6 V.
  const m = solve(read(DIV.replace(' |', '; X2 out 0 14 0; GND1 gnd 5 5 0 |') + ' GND1.0-R2.0 X2.0-E1.0'));
  assert.ok(Math.abs(m.U.X1) < 1e-9); close(m.U.X2, -6);
  assert.match(codes(read(DIV)), /^ok:/);
});
test('borna: nelegată sau într-un circuit fără masă nu arată nimic', () => {
  assert.equal(solve(read('E1 bat 0 0 0; X1 out 8 0 0 |')).U.X1, null);
  const c = read(DIV.replace(' |', '; E2 bat 30 0 3; R3 res 38 0 1; GND1 gnd 30 9 0 |') + ' E2.1-R3.0 R3.1-E2.0 GND1.0-E2.0');
  assert.equal(solve(c).U.X1, null); assert.match(codes(c), /info:Borna <b>X1<\/b>/);
  for (const x of [c, read(DIV)]) assert.ok(explain(x, solve(x), 'X1').simple);
});
test('borna: numele supraviețuiește salvării, dar e limitat', () => {
  const c = read(DIV), nm = v => { c.parts.find(p => p.t === 'out').p.nm = v; return Engine.sanitize(clone(c)).parts.find(p => p.t === 'out').p.nm; };
  assert.equal(nm('Semnal 1'), 'Semnal 1'); assert.equal(nm('a'.repeat(99)).length, 16); assert.equal(nm(5), 'Ieșire');
});

/* ── multimetrul ── */
const ohmOf = src => { const c = read(src), { s } = settle(c); return Engine.ohm(c, s, 'M1'); };
test('multimetru: pe V și pe A arată exact ca voltmetrul și ampermetrul', () => {
  const s = solve(read('E1 bat 0 0 3 V=9; M1 mm 5 -4 0 mode=A; R1 res 10 0 1 R=90; M2 mm 14 0 1 mode=V | E1.1-M1.0 M1.1-R1.0 R1.1-E1.0 M2.0-R1.0 M2.1-R1.1'));
  close(s.I.M1, .1); close(s.U.M2, 9); assert.equal(s.I.M2, 0);
});
test('multimetru pe Ω: piesă, serie, paralel, fir, drum întrerupt', () => {
  close(ohmOf('R1 res 0 0 0 R=470; M1 mm 0 4 0 mode=Ω | M1.0-R1.0 M1.1-R1.1').R, 470);
  close(ohmOf('R1 res 0 0 0 R=1000000; M1 mm 0 4 0 mode=Ω | M1.0-R1.0 M1.1-R1.1').R, 1e6);
  close(ohmOf('R1 res 0 0 0 R=100; R2 res 6 0 0 R=200; M1 mm 3 4 0 mode=Ω | R1.1-R2.0 M1.0-R1.0 M1.1-R2.1').R, 300);
  close(ohmOf('R1 res 0 0 0 R=100; R2 res 0 -4 0 R=100; M1 mm 0 4 0 mode=Ω | R1.0-R2.0 R1.1-R2.1 M1.0-R1.0 M1.1-R1.1').R, 50);
  assert.equal(ohmOf('K1 sw 0 0 0 on=true; M1 mm 0 4 0 mode=Ω | M1.0-K1.0 M1.1-K1.1').R, 0);
  for (const x of ['K1 sw 0 0 0', 'C1 cap 0 0 0', 'D1 led 0 0 0', 'D1 dio 0 0 0', 'D1 dio 0 0 2']) assert.equal(ohmOf(`${x}; M1 mm 0 4 0 mode=Ω | M1.0-${x.slice(0, 2)}.0 M1.1-${x.slice(0, 2)}.1`).R, Infinity, x);
  assert.equal(ohmOf('M1 mm 0 0 0 mode=Ω').R, Infinity);
});
test('multimetru pe Ω: nu măsoară sub tensiune, nu schimbă circuitul și avertizează', () => {
  const src = 'E1 bat 0 0 3 V=9; K1 sw 5 -4 0 on=true; R1 res 10 0 1 R=90; M1 mm 14 0 1 mode=Ω | E1.1-K1.0 K1.1-R1.0 R1.1-E1.0 M1.0-R1.0 M1.1-R1.1';
  assert.equal(ohmOf(src).hot, true); close(solve(read(src)).I.R1, .1); assert.match(codes(read(src)), /warn:<b>M1<\/b> nu poate măsura/);
  const off = src.replace(' on=true', ''); close(ohmOf(off).R, 90); assert.doesNotMatch(codes(read(off)), /nu poate măsura/);
  // Generatorul dă 0 V la t = 0, dar circuitul tot e sub tensiune.
  assert.equal(ohmOf('G1 ac 0 0 3 V=9; R1 res 8 0 1; M1 mm 12 0 1 mode=Ω | G1.1-R1.0 R1.1-G1.0 M1.0-R1.0 M1.1-R1.1').hot, true);
  assert.match(codes(read('R1 res 0 0 0 R=470; M1 mm 0 4 0 mode=Ω | M1.0-R1.0 M1.1-R1.1')), /^ok:<b>M1<\/b> măsoară <b>470 Ω/);
});
test('multimetru: diagnostic pe A și pe V, explicații în toate modurile, salvare', () => {
  assert.match(codes(read('E1 bat 0 0 3 V=9; M1 mm 8 0 1 mode=A | E1.1-M1.0 M1.1-E1.0')), /prin multimetrul <b>M1<\/b>, pus pe A/);
  assert.match(codes(read('E1 bat 0 0 3 V=9; M1 mm 5 -4 0; L1 bulb 10 0 1 | E1.1-M1.0 M1.1-L1.0 L1.1-E1.0')), /M1<\/b>, pus pe V, e în serie/);
  assert.match(codes(read('E1 bat 0 0 3 V=9; M1 mm 5 -4 0 mode=A; R1 res 10 0 1; M2 mm 14 0 1 mode=A | E1.1-M1.0 M1.1-R1.0 R1.1-E1.0 M2.0-R1.0 M2.1-R1.1')), /prin multimetrul <b>M2/);
  const series = codes(read('E1 bat 0 0 3 V=9; M1 mm 5 -4 0 mode=Ω; L1 bulb 10 0 1 | E1.1-M1.0 M1.1-L1.0 L1.1-E1.0'));
  assert.match(series, /nu poate măsura/); assert.doesNotMatch(series, /nu e închis/);
  for (const m of Engine.MODES) for (const bat of ['', 'E1.1-R1.0 E1.0-R1.1 ']) {
    const c = read(`E1 bat 0 0 3 V=9; R1 res 8 0 1; M1 mm 12 0 1 mode=${m} | ${bat}M1.0-R1.0 M1.1-R1.1`), x = explain(c, settle(c).s, 'M1');
    assert.ok(x.simple); assert.doesNotMatch(JSON.stringify(x), /NaN|undefined|Infinity/);
    assert.deepEqual(Engine.sanitize(clone(c)), c);
  }
  assert.equal(Engine.sanitize({ parts: [{ id: 'M1', t: 'mm', x: 0, y: 0, p: { mode: '<b>' } }], wires: [] }).parts[0].p.mode, 'V');
});
test('lecțiile acceptă multimetrul în loc de ampermetru și voltmetru', () => {
  const l = LESSONS.find(l => l.sol.includes('A1 am') && l.sol.includes('V1 vm')), c = read(l.sol);
  for (const p of c.parts) if (p.t === 'am' || p.t === 'vm') { p.p = { mode: p.t === 'am' ? 'A' : 'V' }; p.t = 'mm'; }
  assert.ok(l.goals.every(g => g.f(probe(c, { view: 'schema' }))), l.id);
});

/* ── limba și teoria ── */
const ROMANIAN = /[ăâîșțĂÂÎȘȚ„]/;
const texts = l => [l.t, l.th, ...l.goals.map(g => g.t), ...l.hints, l.quiz.q, ...l.quiz.a, l.quiz.w];
test('engleza e implicită, româna doar la alegere', () => {
  assert.equal(EN.LANG, 'en'); assert.equal(RO.LANG, 'ro'); assert.equal(boot('xx').LANG, 'en');
  assert.equal(EN.Engine.fmt(4700, 'Ω'), '4.7 kΩ'); assert.equal(RO.Engine.fmt(4700, 'Ω'), '4,7 kΩ');
  assert.equal(EN.Engine.parse('10,000'), 10000); assert.equal(EN.Engine.parse('4,7k'), 4700); assert.equal(RO.Engine.parse('4,7k'), 4700);
});
test('lecțiile au aceeași structură în ambele limbi, fără resturi românești în engleză', () => {
  assert.equal(EN.LESSONS.length, RO.LESSONS.length);
  EN.LESSONS.forEach((l, i) => {
    const r = RO.LESSONS[i]; assert.equal(l.id, r.id); assert.equal(l.start, r.start); assert.equal(l.sol, r.sol); assert.equal(l.quiz.ok, r.quiz.ok);
    assert.equal(texts(l).length, texts(r).length, l.id); assert.notEqual(l.th, r.th, l.id);
    for (const x of texts(l)) { assert.ok(x, l.id); assert.doesNotMatch(x, ROMANIAN, l.id); }
  });
  for (const m of EN.MODULES) assert.doesNotMatch(m.t, ROMANIAN);
});
test('diagnosticele, explicațiile și numele pieselor merg în engleză pe toate circuitele', () => {
  for (const [t, d] of Object.entries(EN.Engine.DEF)) for (const x of [d.n, ...(d.pn || [])]) assert.doesNotMatch(x, ROMANIAN, t);
  for (const l of EN.LESSONS) for (const src of [l.start, l.sol]) {
    const c = EN.Engine.read(src), { s } = EN.Engine.settle(c), out = EN.Engine.diagnose(c, s).map(d => d.t);
    for (const p of c.parts) if (p.t !== 'node') out.push(JSON.stringify(EN.Engine.explain(c, s, p.id)));
    for (const x of out) { assert.doesNotMatch(x || '', ROMANIAN, l.id); assert.doesNotMatch(x || '', /undefined|NaN/, l.id); }
  }
});
test('fiecare lecție are o pagină de teorie, cu aceeași structură în ambele limbi', () => {
  assert.deepEqual(EN.Theory.ids, LESSONS.map(l => l.id));
  const sign = t => t.trim().split('\n').map(l => l[0] === '|' ? '|' + l.split('|').length : l[0] === '[' ? l : '#->$!='.includes(l[0]) ? l[0] : 'p');
  for (const id of EN.Theory.ids) {
    const { en, ro, figs } = EN.Theory.src[id];
    assert.deepEqual(sign(en), sign(ro), id); assert.doesNotMatch(en, ROMANIAN, id);
    for (const s of ['>', '!', '=']) assert.ok(sign(en).includes(s), `${id}: lipsește ${s}`);
    figs.forEach((f, i) => assert.ok(en.includes(`[${i + 1}]`), `${id}: figura ${i + 1} nu e folosită`));
    for (const T of [EN.Theory, RO.Theory]) assert.doesNotMatch(T.html(id), /undefined|NaN|\*/, id);
    assert.doesNotMatch(EN.Theory.html(id), ROMANIAN, id);
  }
});
test('schemele din teorie se citesc, se rezolvă și au toate firele trasate', () => {
  let n = 0;
  for (const id of EN.Theory.ids) for (const [, src] of EN.Theory.html(id).matchAll(/data-src="([^"]+)"/g)) {
    const c = read(src), { s, burned = [] } = settle(c); n++;
    assert.ok(s.converged !== false, id);
    // Două figuri arată intenționat un pericol: un om curentat și un disjunctor care a sărit la un defect.
    assert.deepEqual(burned.map(x => x.id), id === 'pamantare' ? ['Q1'] : [], id);
    if (id !== 'soc' && id !== 'pamantare') assert.deepEqual(diagnose(c, s).filter(d => d.sev === 'err').map(d => d.t), [], id);
    assert.equal(Object.keys(routeAll(c)).length, c.wires.length, id);
  }
  assert.ok(n > 25);
});
test('cifrele scrise în legendele teoriei ies și din simulare', () => {
  const sim = (id, k = 0) => settle(read([...EN.Theory.html(id).matchAll(/data-src="([^"]+)"/g)][k][1])).s;
  let s = sim('serie'); close(s.I.A1, .03); close(s.U.V1, 6);
  s = sim('paralel'); close(s.I.A1, .09); s = sim('mixt'); close(s.I.E1, .2);
  s = sim('kcl'); close(s.I.A1, .08); close(s.I.A2, .06); close(s.I.A3, .02);
  close(sim('divizor').U.V1, 4); close(sim('pot').U.V1, 5); assert.ok(Math.abs(sim('punte').U.V1) < 1e-6);
  close(sim('inversor').U.V1, -3, 1e-3);
});
test('soluția se poate spune în cuvinte: la fiecare lecție se vede ce se schimbă', () => {
  const d = id => { const l = LESSONS.find(l => l.id === id); return Engine.compare(read(l.start), read(l.sol)); };
  for (const l of LESSONS) { const x = d(l.id); assert.ok(x.set.length + x.add.length + x.del.length + x.on.length + x.off.length, l.id); }
  assert.deepEqual(d('siguranta'), { set: [{ id: 'F1', k: 'Imax', from: 5, to: .5 }], add: [], del: [], wires: [], on: [], off: [] });
  assert.equal(d('primul').on.length, 2); assert.equal(d('scurt').on.length, 0); assert.ok(d('scurt').off.length);
  assert.deepEqual(d('intrerupator').add, ['K1']);
});
test('siguranța: limita bună e între curentul normal și cel de defect', () => {
  const l = LESSONS.find(l => l.id === 'siguranta'), g = (Imax, on = false, broken = false) => { const c = read(l.start); for (const p of c.parts) { if (p.t === 'fuse') { p.p.Imax = Imax; if (broken) p.broken = true; } if (p.t === 'sw') p.p.on = on; } return l.goals.map(x => !!x.f(probe(c))); };
  assert.deepEqual(g(5), [true, false]); assert.deepEqual(g(.2), [false, true]); assert.deepEqual(g(.5), [true, true]);
  assert.deepEqual(g(.5, true, true), [true, true], 'rămâne rezolvată după ce încerci defectul');
});
test('referințele duc doar la lecții anterioare și au un rezumat', () => {
  const ids = LESSONS.map(l => l.id);
  ids.forEach((id, i) => { if (i) assert.ok(RO.Theory.refs(id).length, id); for (const r of RO.Theory.refs(id)) { assert.ok(ids.indexOf(r) >= 0 && ids.indexOf(r) < i, `${id} → ${r}`); assert.ok(RO.Theory.brief(r).keep, r); } });
});

/* ── electricianul: instalația casei ── */
const met = (id, c) => LESSONS.find(l => l.id === id).goals.map(g => !!g.f(probe(c, { view: 'real' })));
const wires = (src, ...sw) => read(sw.reduce((s, [a, b]) => { assert.ok(s.includes(a), a); return s.replace(a, b); }, LESSONS.find(l => l.id === src).sol));
test('rețeaua: 230 V, curentul se întoarce pe nul, nimic pe împământare', () => {
  const s = solve(sol('faza')); close(s.U.L1, 230, .001); close(s.I.RT1, 230 / 529, .001); assert.ok(Math.abs(s.ei.RT1[1].I) < 1e-9);
  assert.deepEqual(met('faza', wires('faza', ['RT1.1-L1.1', 'RT1.2-L1.1'])), [true, false], 'întoarcerea prin PE nu e acceptată');
});
test('masa e pământul: un om care atinge faza primește 153 mA, nulul nu îl curentează', () => {
  const om = pin => solve(read(`RT1 mains 0 0 0; OM1 om 12 0 1; GND1 gnd 12 6 0 | RT1.${pin}-OM1.0 OM1.1-GND1.0`)).I.OM1;
  close(om(0), .153, .01); assert.ok(Math.abs(om(1)) < 1e-6); assert.ok(Math.abs(om(2)) < 1e-6);
});
test('disjunctorul: ține la 1,4 · In, sare la 1,5 · In și la scurtcircuit; pe nul nu e acceptat', () => {
  const run = k => settle(read(`RT1 mains 0 0 0; Q1 mcb 7 -2 0; L1 bulb 14 0 1 R=${230 / (16 * k) - .1} | RT1.0-Q1.0 Q1.1-L1.0 L1.1-RT1.1`)).burned.map(x => x.id);
  assert.deepEqual(run(1.4), []); assert.deepEqual(run(1.5), ['Q1']); assert.deepEqual(run(80), ['Q1']);
  const n = read('RT1 mains 0 0 0; Q1 mcb 7 0 0 In=10; L1 bulb 15 0 1 R=529 P=100; K1 sw 21 0 1 | RT1.0-L1.0 L1.1-Q1.1 Q1.0-RT1.1 L1.0-K1.0 L1.1-K1.1');
  assert.deepEqual(met('disjunctor', n), [true, false]);
});
test('suprasarcina: sare după un timp, mai repede cu cât e mai mare; scurtcircuitul sare pe loc', () => {
  // Rulează masa ca aplicația, din 0,05 în 0,05 s, și spune ce a cedat și când.
  const live = (c, max = 30, heat = new Map()) => {
    for (let t = 0; t <= max; t += .05) { const { s, burned } = settle(c, { heat }); if (burned.length) return { ids: burned.map(x => x.id), t, heat }; Engine.warm(c, s, heat, .05); }
    return { ids: [], heat };
  };
  const load = k => read(`RT1 mains 0 0 0; Q1 mcb 7 -2 0; L1 bulb 14 0 1 R=${230 / (16 * k) - .1} | RT1.0-Q1.0 Q1.1-L1.0 L1.1-RT1.1`);
  const a = live(load(1.5)), b = live(load(3));
  assert.deepEqual(live(load(1.4)).ids, []); assert.deepEqual(a.ids, ['Q1']); assert.deepEqual(b.ids, ['Q1']);
  assert.ok(a.t > 5 && a.t < 9, `${a.t}`); assert.ok(b.t > .5 && b.t < a.t / 2, `${b.t}`); assert.equal(live(load(80)).t, 0);
  // Ridicat cât e fierbinte, sare mai repede; răcit, o ia de la capăt.
  const c = load(1.5), h = live(c).heat; const { s } = settle(c, { heat: h });
  Engine.warm(c, s, h, 4); delete c.parts.find(p => p.id === 'Q1').broken; assert.ok(live(c, 30, h).t < a.t * .7);
  const d = load(1.4); Engine.warm(d, settle(d).s, h, 60); assert.equal(h.size, 0);
  // Pe masă cedează aceeași piesă ca în starea finală pe care o verifică lecțiile.
  for (const [In, S] of [[25, 1.5], [16, 2.5], [16, 1.5], [10, 2.5], [32, 2.5], [20, 4]]) {
    const m = () => { const c = start('cablu'); for (const p of c.parts) { if (p.t === 'mcb') p.p.In = In; if (p.t === 'cab') p.p.S = S; if (p.id === 'AP2') p.p.on = true; } return c; };
    assert.deepEqual(live(m()).ids, settle(m()).burned.map(x => x.id), `${In} A, ${S} mm²`);
  }
});
test('disjunctorul: selectivitate, sare cel mic', () => {
  assert.deepEqual(settle(read('RT1 mains 0 0 0; Q1 mcb 7 -2 0 In=32; Q2 mcb 13 -2 0 In=10; K1 sw 19 0 1 on=true | RT1.0-Q1.0 Q1.1-Q2.0 Q2.1-K1.0 K1.1-RT1.1')).burned.map(x => x.id), ['Q2']);
});
test('diferențialul: 0 la sarcină normală, sare la om și la nul ocolit, nu la scurtcircuit L–N', () => {
  const s = settle(read(LESSONS.find(l => l.id === 'diferential').sol.replace('OM1.0-AP1.0 ', '')));
  assert.deepEqual(s.burned, []); assert.ok(Engine.leak(s.s, 'QD1') < 1e-6);
  assert.deepEqual(settle(sol('diferential')).burned.map(x => x.id), ['QD1']);
  assert.deepEqual(met('diferential', wires('diferential', ['QD1.3-AP1.1', 'RT1.1-AP1.1'])), [true, false]);
  const c = sol('diferential'); c.parts.find(p => p.t === 'rcd').p.Idn = .1; assert.equal(met('diferential', c)[0], false, '100 mA nu protejează oameni');
  assert.deepEqual(settle(read('RT1 mains 0 0 0; QD1 rcd 9 -1 0; Q1 mcb 16 -2 0; K1 sw 22 0 1 on=true | RT1.0-QD1.0 RT1.1-QD1.1 QD1.2-Q1.0 Q1.1-K1.0 K1.1-QD1.3')).burned.map(x => x.id), ['Q1']);
});
test('cablul: Iz după secțiune; arde doar dacă disjunctorul e prea mare', () => {
  assert.deepEqual([1.5, 2.5, 4, 6, 10].map(Engine.izOf), [14.5, 19.5, 26, 34, 46]);
  const g = (In, S) => { const c = sol('cablu'); for (const p of c.parts) { if (p.t === 'mcb') p.p.In = In; if (p.t === 'cab') p.p.S = S; } return met('cablu', c); };
  assert.deepEqual(g(16, 2.5), [true, true]); assert.deepEqual(g(16, 4), [true, true]);
  assert.equal(g(25, 2.5)[1], false); assert.equal(g(16, 1.5).every(Boolean), false); assert.equal(g(10, 2.5)[0], false);
  const c = start('cablu'); c.parts.find(p => p.id === 'AP2').p.on = true; assert.deepEqual(settle(c).burned.map(x => x.id), ['CB1']);
});
test('împărțirea consumatorilor: doar perechea sub 16 A e acceptată, nu și un disjunctor mai mare', () => {
  assert.deepEqual(met('incarcare', wires('incarcare', ['Q2.1-AP2.0', 'Q1.1-AP2.0'], ['Q1.1-AP3.0', 'Q2.1-AP3.0'])), [true, false]);
  const c = start('incarcare'); c.parts.find(p => p.id === 'Q1').p.In = 32; assert.deepEqual(met('incarcare', c), [true, false]);
});
test('împământarea: fără PE carcasa e la 230 V și disjunctorul tace; cu PE sare', () => {
  const s = settle(start('pamantare')); assert.deepEqual(s.burned, []); close(Math.abs(s.s.V('AP1', 2)), 230, .01); assert.match(codes(start('pamantare')), /Carcasa lui <b>AP1<\/b> e sub tensiune/);
  assert.deepEqual(settle(sol('pamantare')).burned.map(x => x.id), ['Q1']);
});
test('priza: recunoaște fiecare greșeală de legare', () => {
  const k = w => { const c = read('RT1 mains 0 0 0; PZ1 prz 12 0 0 | ' + w); return Engine.socket(solve(c), 'PZ1'); };
  assert.equal(k('RT1.0-PZ1.0 RT1.1-PZ1.1 RT1.2-PZ1.2'), 'ok'); assert.equal(k('RT1.1-PZ1.0 RT1.0-PZ1.1 RT1.2-PZ1.2'), 'swap');
  assert.equal(k('RT1.0-PZ1.0 RT1.1-PZ1.1'), 'noPE'); assert.equal(k('RT1.0-PZ1.0 RT1.2-PZ1.2'), 'noN'); assert.equal(k('RT1.0-PZ1.2 RT1.1-PZ1.1'), 'livePE'); assert.equal(k(''), 'dead');
});
test('tabloul: fiecare greșeală se vede separat', () => {
  const x = met('tabloul', start('tabloul')); assert.deepEqual(x, [false, false, false]);
  const c = start('tabloul'); c.parts.find(p => p.id === 'Q1').p.In = 10; assert.deepEqual(met('tabloul', c), [false, true, false]);
  const d = sol('tabloul'); d.parts.find(p => p.id === 'Q1').p.In = 16; assert.deepEqual(met('tabloul', d), [true, false, true]);
});
test('trifazat: 400 V între faze și nul fără curent, în orice ordine a fazelor', () => {
  const c = sol('trifazat'); c.parts.find(p => p.id === 'G2').p.ph = 240; c.parts.find(p => p.id === 'G3').p.ph = 120; assert.deepEqual(met('trifazat', c), [true, true]);
});
test('rețeaua: multimetrul pe Ω și piesele electronice sunt semnalate; piesele supraviețuiesc salvării', () => {
  assert.match(codes(read('RT1 mains 0 0 0; M1 mm 8 0 1 mode=Ω | RT1.0-M1.0 RT1.1-M1.1')), /pus pe Ω într-un circuit sub tensiune/);
  assert.match(codes(read('RT1 mains 0 0 0; D1 led 8 0 1 | RT1.0-D1.0 RT1.1-D1.1')), /nu are ce căuta/);
  assert.match(codes(read('RT1 mains 0 0 0; K1 sw 8 0 1 on=true | RT1.0-K1.0 RT1.1-K1.1')), /Scurtcircuit în rețea/);
  for (const id of ['tabloul', 'pamantare', 'masoara230', 'trifazat']) assert.deepEqual(Engine.sanitize(clone(sol(id))), sol(id));
});
test('diferențialul lăsat peste cele două fire se leagă singur, cum spune indiciul', () => {
  const c = start('diferential'), rt = routeAll(c), p = c.parts.find(x => x.id === 'QD1'); p.y = -1;
  const plan = Engine.dropPlan(c, new Set(['QD1']), rt); assert.equal(plan.length, 2); Engine.applyPlan(c, plan);
  assert.deepEqual(met('diferential', c), [true, true]);
});

/* ── circuitele casei și depanarea ── */
const goalsOf = (id, f) => { const c = sol(id); f?.(c); return LESSONS.find(l => l.id === id).goals.map(g => !!g.f(probe(c, { view: 'real' }))); };
const P = (c, id) => c.parts.find(p => p.id === id);
test('întrerupătorul pe nul lasă lampa sub tensiune și curentează; pe fază, nu', () => {
  const s = settle(start('pefaza')).s; close(s.I.OM1, .153, .02); assert.ok(Engine.hotAt(s, 'L1', 0));
  assert.deepEqual(met('pefaza', start('pefaza')), [true, false]); assert.ok(settle(sol('pefaza')).s.I.OM1 < 1e-6);
});
test('cap-cruce: inversează perechile, iar comunul greșit la cap-scară e respins', () => {
  const s = pos => solve(read(`RT1 mains 0 0 0; K3 crs 9 -1 0 pos=${pos}; L1 bulb 18 0 1 R=529 | RT1.0-K3.0 K3.2-L1.0 L1.1-RT1.1`));
  close(s(0).I.L1, .43, .02); assert.ok(Math.abs(s(1).I.L1) < 1e-9);
  assert.equal(met('capscara', start('capscara'))[0], false); assert.equal(met('capcruce', start('capcruce'))[0], false);
  // K3 cu un fir de la intrare schimbat cu unul de la ieșire nu mai e o pereche.
  assert.equal(met('capcruce', wires('capcruce', ['K1.2-K3.1', 'K1.2-K3.2'], ['K3.2-K2.2', 'K3.1-K2.2']))[0], false);
});
test('releul de impuls: o apăsare schimbă o singură dată, ținutul apăsat nu', () => {
  const c = sol('releu'), lit = () => settle(c).s.I.L1 > .4, k = v => { P(c, 'K2').p.on = v; };
  assert.equal(lit(), false); k(true); assert.equal(lit(), true); assert.equal(lit(), true, 'ținut apăsat'); k(false); assert.equal(lit(), true);
  assert.deepEqual(Engine.sanitize(clone(c)), c, 'poziția se salvează'); k(true); assert.equal(lit(), false); k(false); assert.equal(lit(), false);
  assert.deepEqual(met('releu', start('releu')), [false, false, false]);
  assert.deepEqual(met('releu', wires('releu', ['K3.1-KR1.1', ''])), [true, false, true]);
  // Contactul pe nul: lampa comută, dar rămâne sub tensiune.
  assert.deepEqual(met('releu', wires('releu', ['Q1.1-KR1.0', 'RT1.1-KR1.0'], ['L1.1-RT1.1', 'L1.1-Q1.1'])), [true, true, false]);
  // O bobină alimentată prin propriul contact nu blochează calculul.
  const o = read('RT1 mains 0 0 0; KR1 rel 9 0 0 on=true | RT1.0-KR1.0 KR1.2-KR1.1 KR1.3-RT1.1'); settle(o); assert.equal(P(o, 'KR1').p.on, false);
});
test('senzorul: cere nul, aprinde doar pe întuneric și se stinge fără curent', () => {
  const pass = (c, dark = true) => { Object.assign(P(c, 'PS1').p, { mv: true, dark }); const { s } = settle(c); assert.ok(!('mv' in P(c, 'PS1').p)); return s.I.L1 > .4; };
  assert.equal(pass(start('senzor')), false); assert.match(codes(start('senzor')), /warn:Senzorul .*nu are nul/);
  const c = sol('senzor'); assert.equal(pass(c, false), false); assert.equal(pass(c), true); assert.doesNotMatch(codes(c), /Senzorul/);
  P(c, 'Q1').p.on = false; settle(c); P(c, 'Q1').p.on = true; assert.ok(settle(c).s.I.L1 < 1e-6, 'după o pană de curent rămâne stins');
  assert.deepEqual(met('senzor', start('senzor')), [false, false]);
  assert.deepEqual(met('senzor', wires('senzor', ['PS1.1-RT1.1', 'PS1.1-RT1.2'])), [false, false], 'împământarea nu ține loc de nul');
});
test('baia: 300 mA nu salvează omul ud, 30 mA da, iar împământarea se cere separat', () => {
  const c = start('baie'), { s, burned } = settle(c); assert.deepEqual(burned, []); close(s.I.OM1, .23, 1e-2);
  P(c, 'QD1').p.Idn = .03; assert.deepEqual(settle(c).burned.map(x => x.id), ['QD1']);
  assert.deepEqual(met('baie', start('baie')), [false, false, false]);
  const d = sol('baie'); P(d, 'QD1').p.Idn = .3; assert.deepEqual(met('baie', d), [false, true, true], 'cu 300 mA');
  const e = wires('baie', ['RT1.2-AP1.2', 'RT1.2-AP1.2']); e.wires = e.wires.filter(w => !(w.a[0] === 'RT1' && w.a[1] === 2)); assert.deepEqual(met('baie', e), [true, false, true], 'fără PE');
});
test('descărcătorul: supratensiunea arde aparatul fără el, fără PE sau cu legături lungi', () => {
  const U = f => { const c = sol('descarcator'); f?.(c); settle(c); return Engine.surge(c)[0]; };
  const len = n => c => { P(c, 'DT1').p.len = n; };
  for (const [n, u, hit] of [[30, 1600, false], [50, 1800, false], [100, 2300, false], [200, 3300, true]]) { const x = U(len(n)); close(x.U, u, .02); assert.equal(x.hit, hit, `${n} cm`); }
  assert.ok(U(c => { c.parts = c.parts.filter(p => p.id !== 'DT1'); c.wires = c.wires.filter(w => w.a[0] !== 'DT1' && w.b[0] !== 'DT1'); }).hit, 'fără descărcător');
  assert.ok(U(c => { c.wires = c.wires.filter(w => !(w.b[0] === 'DT1' && w.b[1] === 2)); }).hit, 'fără PE');
  assert.ok(U(c => { P(c, 'Q1').p.on = false; }).U < 10, 'disjunctorul oprit izolează');
  const c = sol('descarcator'); const { s } = settle(c); close(s.I.AP1, 100 / 230, 1e-3); assert.ok(Math.abs(s.pole.DT1?.[0] || s.ei.DT1[0].I) < 1e-8, 'la 230 V nu se văd puncte pe firele lui');
  assert.match(codes(start('descarcator')), /warn:.*DT1.* nu e legat la împământare/); assert.deepEqual(met('descarcator', start('descarcator')), [false, false]);
  P(c, 'DT1').p.len = 100; assert.deepEqual(met('descarcator', c), [true, false]);
  P(c, 'AP1').broken = true; assert.match(codes(c), /err:.*AP1.*supratensiune/); for (const p of c.parts) assert.ok(Engine.explain(c, settle(c).s, p.id).simple);
});
test('camera: fiecare greșeală se vede separat', () => {
  assert.deepEqual(met('camera', start('camera')), [false, false, false]);
  assert.deepEqual(met('camera', wires('camera', ['RT1.2-PZ2.2', ''])), [true, true, false]);
  assert.deepEqual(met('camera', wires('camera', ['Q2.1-PZ2.0', 'Q2.1-PZ2.1'], ['RT1.1-PZ2.1', 'RT1.1-PZ2.0'])), [true, false, true]);
});
test('clema: întreruptă oprește curentul, slăbită pierde căldură fără să sară nimic', () => {
  assert.equal(solve(start('prizamoarta')).V('PZ1', 0), null);
  const { s, burned } = settle(start('borna')); assert.deepEqual(burned, []); close(Math.abs(s.U.DZ3), 8.4, .02); close(Math.abs(s.P.DZ3), 70, .03);
  assert.match(codes(start('borna')), /warn:Miroase a ars/); assert.doesNotMatch(codes(start('borna')), /DZ3/, 'nu numește vinovata');
  assert.ok(!JSON.stringify(explain(start('borna'), s, 'DZ3')).includes('slăbită'));
});
test('depanarea cere măsurarea clemei vinovate, nu a oricărui punct', () => {
  const m = (id, ...sw) => met(id, wires(id, ...sw));
  assert.deepEqual(m('prizamoarta', ['M1.1-DZ2.0', 'M1.1-DZ1.0']), [false, true, true]);
  assert.deepEqual(m('prizamoarta', ['TS1.0-DZ2.1', 'TS1.0-PZ1.0']), [true, false, true]);
  assert.deepEqual(m('nulrupt', ['TS1.0-DZ1.1', 'TS1.0-RT1.1']), [true, false, true]);
  assert.deepEqual(m('borna', ['M1.0-DZ3.0', 'M1.0-DZ2.0'], ['M1.1-DZ3.1', 'M1.1-DZ2.1']), [false, true]);
  // Măsurat înainte de reparație, fiecare punct contează singur.
  const c = start('prizamoarta'); Engine.connect(c, ['TS1', 0], ['DZ2', 1]); assert.deepEqual(met('prizamoarta', c), [false, true, false]);
});
test('nul întrerupt: firul albastru ajunge la 230 V prin aparatul pornit', () => {
  const s = solve(start('nulrupt')); close(s.V('AP1', 1), 230, .01); assert.equal(Engine.socket(s, 'PZ1'), 'noN');
});
test('aparate defecte: scurtcircuitul face să sară disjunctorul, scurgerea doar diferențialul', () => {
  assert.deepEqual(settle(start('saredisj')).burned.map(x => x.id), ['Q1']); assert.deepEqual(settle(start('saredif')).burned.map(x => x.id), ['QD1']);
  assert.deepEqual(settle(start('vizita')).burned.map(x => x.id), ['QD1']);
  assert.equal(goalsOf('saredisj', c => { P(c, 'Q1').p.In = 32; })[1], false);
  assert.equal(goalsOf('saredif', c => { P(c, 'M1').p.mode = 'V'; })[0], false);
  assert.equal(goalsOf('saredif', c => { Engine.removeParts(c, ['QD1']); Engine.connect(c, ['RT1', 0], ['AP1', 0]); Engine.connect(c, ['RT1', 1], ['AP1', 1]); })[1], false, 'fără diferențial nu e acceptat');
  const c = sol('saredif'), { s } = settle(c); close(Engine.ohm(c, s, 'M1').R, 4600, .001);
  P(c, 'AP3').p.fx = ''; assert.equal(Engine.ohm(c, settle(c).s, 'M1').R, Infinity);
});
test('cablul e protejat doar de disjunctorul lui, nu de unul mai mic de pe alt circuit', () => {
  assert.deepEqual(met('vizita', start('vizita')), [false, false, false]);
  assert.equal(goalsOf('tabloul', c => { P(c, 'Q1').p.In = 16; P(c, 'Q2').p.In = 10; })[1], false);
});
test('înlocuirea: legat sub tensiune sau fără împământare nu e acceptat', () => {
  assert.equal(goalsOf('inlocuire', c => { P(c, 'Q1').p.on = true; })[2], false);
  assert.equal(met('inlocuire', wires('inlocuire', ['RT1.2-AP1.2', '']))[2], false);
  assert.equal(goalsOf('inlocuire', c => { P(c, 'K1').p.on = false; })[1], false, 'cu K1 deschis, firul stins nu dovedește nimic');
});
test('defectele ascunse supraviețuiesc salvării, valorile stricate nu', () => {
  for (const id of ['prizamoarta', 'borna', 'saredisj', 'saredif', 'capcruce']) assert.deepEqual(Engine.sanitize(clone(start(id))), start(id));
  const bad = Engine.sanitize({ parts: [{ id: 'DZ1', t: 'clm', x: 0, y: 0, p: { st: '<b>' } }, { id: 'AP1', t: 'apl', x: 9, y: 0, p: { fx: 'x' } }], wires: [] });
  assert.equal(bad.parts[0].p.st, 'ok'); assert.equal(bad.parts[1].p.fx, '');
});
test('fișele rapide: aceeași structură în ambele limbi, cifrele din motor', () => {
  const sign = t => t.split('\n').map(l => l[0] === '|' ? '|' + l.split('|').length : '#->$!'.includes(l[0]) ? l[0] : 'p');
  EN.Theory.sheets.forEach((x, i) => { assert.deepEqual(sign(x.en), sign(x.ro), x.id); assert.doesNotMatch(x.en + x.t, ROMANIAN, x.id); assert.notEqual(x.t, RO.Theory.sheets[i].t);
    for (const T of [EN.Theory, RO.Theory]) assert.doesNotMatch(T.sheet(x.id), /undefined|NaN|\*/, x.id); });
  const rows = [...EN.Theory.sheets.find(x => x.id === 'sectiuni').en.matchAll(/\|([\d.]+) mm²\|([\d.]+) A\|(\d+) A\|/g)]; assert.equal(rows.length, 4);
  for (const [, S, Iz, In] of rows) { assert.equal(Engine.izOf(+S), +Iz); assert.ok(+In <= +Iz); }
});

/* ── laboratorul ── */
test('laboratorul: pornirea nu e rezolvată, soluția e, textele merg în ambele limbi', () => {
  assert.equal(new Set([...LESSONS, ...RO.LABS].map(l => l.id)).size, LESSONS.length + RO.LABS.length);
  RO.LABS.forEach((l, i) => {
    const e = EN.LABS[i], run = src => l.goals.map(g => !!g.f(probe(read(src), { view: 'real' })));
    assert.ok(MODULES.some(m => m.id === l.m && m.sec === 'lab'), l.id);
    assert.ok(run(l.sol).every(Boolean), `${l.id} soluție: ${run(l.sol)}`); assert.ok(!run(l.start).every(Boolean), `${l.id} e rezolvat din start`);
    for (const g of l.goals) assert.ok(!g.f(probe({ parts: [], wires: [] })), l.id);
    const c = read(l.sol), rt = routeAll(c); assert.equal(Object.keys(rt).length, c.wires.length);
    assert.ok(RO.Theory.refs(l.id).length, l.id); for (const r of RO.Theory.refs(l.id)) assert.ok(LESSONS.some(x => x.id === r), r);
    for (const x of [e.t, e.th, ...e.goals.map(g => g.t), ...e.hints]) { assert.ok(x, l.id); assert.doesNotMatch(x, ROMANIAN, l.id); }
    assert.equal(e.start, l.start); assert.equal(e.sol, l.sol); assert.notEqual(e.th, l.th);
  });
});
test('laboratorul: soluțiile aproape bune nu trec', () => {
  const g = (id, ...sw) => { const l = RO.LABS.find(l => l.id === id); let s = l.sol; for (const [a, b] of sw) { assert.ok(s.includes(a), a); s = s.replace(a, b); } return l.goals.map(x => !!x.f(probe(read(s)))); };
  assert.equal(g('x-priza', ['In=16', 'In=20'])[1], false); assert.equal(g('x-priza', ['QD1.3-PZ1.1', 'RT1.1-PZ1.1']).every(Boolean), false);
  assert.equal(g('x-bucatarie', ['Q2.1-AP4.0 Q1.1-AP2.0', 'Q2.1-AP2.0 Q1.1-AP4.0'])[1], false);
  assert.equal(g('x-bucatarie', ['Q1.1-AP2.0', 'RT1.0-AP2.0'])[1], false, 'fără disjunctor');
  assert.equal(g('x-hol', ['K2.0-L1.0 L1.1-RT1.1', 'K2.0-L1.0 L1.1-RT1.2']).every(Boolean), false, 'întoarcere prin PE');
  assert.equal(g('x-viteze', ['R1 res 5 -2 0 R=2000', 'R1 res 5 -2 0 R=1000'])[0], false);
  assert.deepEqual(g('x-150', ['R3 res 15 -2 0 R=100', 'R3 res 15 -2 0 R=101'])[1], false);
});
test('antrenamentul: răspunsurile ies și din simulare, iar textele sunt curate', () => {
  let seed = 7; const pick = a => a[(seed = seed * 16807 % 2147483647) % a.length];
  for (const [L, no] of [[RO, 0], [EN, 1]]) for (const k of L.DRILLS) {
    assert.ok(LESSONS.some(l => l.id === k.ref), k.id);
    for (let i = 0; i < 40; i++) {
      const d = k.gen(pick), all = [k.t, d.q, ...d.steps].join('\n'); assert.ok(d.a > 0, k.id);
      assert.doesNotMatch(all, /undefined|NaN|Infinity|—/, k.id); if (no) assert.doesNotMatch(all, ROMANIAN, k.id);
      if (d.src) {
        const q = L.Engine.probe(L.Engine.read(d.src));
        if (d.tau) close(q.tau(q.all('cap')[0]), d.a, .001); else if (d.get) close(d.get(q.s), d.a, .01); else assert.ok(!q.c.parts.some(p => p.broken), d.src);
      }
      const shown = d.u === 'kWh' ? L.Engine.fmt(d.a, '') : L.Engine.fmt(d.a, d.u);
      assert.equal(L.checkDrill(d, shown), 'ok', `${k.id}: ${shown}`); assert.equal(L.checkDrill(d, String(d.a * 1.2)), 'no');
      assert.ok(d.steps.some(s => s.includes(shown)), `${k.id}: pașii nu ajung la ${shown}: ${d.steps}`);
    }
  }
  const d = { u: 'A', a: .02 }; assert.equal(RO.checkDrill(d, '20 mA'), 'ok'); assert.equal(RO.checkDrill(d, '20'), 'unit'); assert.equal(RO.checkDrill(d, 'abc'), 'bad');
});
test('plita: doar 32 A cu 6 mm² trece', () => {
  const g = (In, S) => { const c = read(LESSONS.find(l => l.id === 'plita').sol); for (const p of c.parts) { if (p.t === 'mcb') p.p.In = In; if (p.t === 'cab') p.p.S = S; } return met('plita', c); };
  assert.deepEqual(g(32, 6), [true, true]); assert.deepEqual(g(40, 10), [true, true], 'minimul din Moldova'); assert.equal(g(40, 6)[1], false); assert.equal(g(25, 4)[0], false); assert.equal(g(32, 4)[1], false); assert.equal(g(16, 2.5).every(Boolean), false);
});
test('lampa cu întoarcerea prin împământare nu e acceptată la lecțiile cu întrerupătoare', () => {
  for (const id of ['pefaza', 'capscara', 'capcruce', 'releu', 'senzor']) {
    const c = read(LESSONS.find(l => l.id === id).sol), w = c.wires.find(w => [w.a, w.b].some(e => e[0] === 'RT1' && e[1] === 1)), e = w.a[0] === 'RT1' ? w.a : w.b;
    assert.ok(met(id, c).every(Boolean), id); e[1] = 2; assert.equal(met(id, c).every(Boolean), false, id);
  }
});
test('fiecare literă din formula unei lecții e explicată sub formulă, în ambele limbi', () => {
  const plain = s => s.replace(/<sub>(.*?)<\/sub>/g, '_$1').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
  const words = new Set(['kcl', 'centura', 'trifazat']); // formule scrise în cuvinte sau doar cu numere
  for (const L of [RO, EN]) for (const l of L.LESSONS) {
    const forms = [...l.th.matchAll(/<div class="formula">([\s\S]*?)<\/div>/g)].map(m => plain(m[1])); if (!forms.length || words.has(l.id)) continue;
    const leg = L.LEGEND[l.id]; assert.ok(leg, `${l.id}: lipsește legenda`);
    const syms = leg.split('\n').flatMap(r => { assert.equal(r.split('|').length, 2, r); return r.split('|')[0].split(', '); });
    for (const w of forms.join(' ').match(/Δ?\p{L}[₀₁₂₃\d]*(_\p{L}+)?/gu)) if (!['A', 'V', 'W', 's'].includes(w) || syms.includes(w)) assert.ok(syms.includes(w) || syms.some(s => s === w.replace(/^π/, 'π')), `${l.id}: „${w}” nu e explicat`);
    for (const s of syms) assert.ok(forms.join(' ').includes(s), `${l.id}: „${s}” nu apare în formulă`);
    if (L === EN) assert.doesNotMatch(leg, ROMANIAN, l.id);
    assert.match(L.lessonText(l), /<dl class="lg">/); assert.doesNotMatch(L.lessonText(l), /undefined/);
  }
  assert.deepEqual(Object.keys(EN.LEGEND).filter(id => ![...LESSONS, ...RO.LABS].some(l => l.id === id)), []);
});
test('și în teorie fiecare literă din formule e explicată pe aceeași pagină', () => {
  const units = new Set(['V', 'A', 'Ω']);
  for (const L of [RO, EN]) for (const id of L.Theory.ids) {
    const src = L.Theory.src[id][L.LANG].split('\n').filter(l => l.startsWith('$ ')).map(l => l.slice(2)); if (!src.length) continue;
    const keys = [L.LEGEND[id], L.Theory.TLEG[id]].filter(Boolean).flatMap(t => t.split('\n').flatMap(r => { assert.equal(r.split('|').length, 2, r); return r.split('|')[0].split(', '); }));
    for (const f of src) for (const w of L.Theory.symsOf(f.replace(/(\d) (V|A|Ω)(?!\p{L})/gu, '$1').replace(/&\w+;/g, ''))) assert.ok(keys.includes(w) || units.has(w) || (id === 'disjunctor' && w === 'o'), `${id} ${L.LANG}: „${w}” din „${f}”`);
    assert.match(L.Theory.html(id), /<dl class="lg">/, id);
    if (L === EN && L.Theory.TLEG[id]) assert.doesNotMatch(L.Theory.TLEG[id], ROMANIAN, id);
  }
  assert.deepEqual(Object.keys(EN.Theory.TLEG).filter(id => !EN.Theory.ids.includes(id)), []);
});
test('fiecare piesă de pe masa unei lecții are rolul scris, în ambele limbi', () => {
  for (const L of [RO, EN]) for (const l of [...L.LESSONS, ...L.LABS]) for (const [t, ids] of L.benchOf(l)) {
    assert.ok(L.WHAT[t] && ids.length, `${l.id}: ${t}`); if (L === EN) assert.doesNotMatch(L.WHAT[t], ROMANIAN, t);
  }
  assert.deepEqual(Object.keys(Engine.DEF).filter(t => t !== 'node' && !RO.WHAT[t]), []);
});
test('progresul se exportă, se verifică la import și se unește', () => {
  const ids = ['primul', 'mixt', 'atelier'], c = read(LESSONS[0].sol), d = read(LESSONS[0].start), rp = o => Engine.readProgress(o, ids);
  const file = { app: 'circuit-atlas', kind: 'progress', v: 1, date: '2026-12-24T10:00:00.000Z', done: { primul: 1 }, circ: { primul: c, atelier: c }, quiz: { primul: 0 }, drill: { n: 5, ok: 3 }, cur: 'primul' };
  const x = rp(JSON.parse(JSON.stringify(file)));
  for (const k of ['done', 'circ', 'quiz', 'drill', 'cur', 'date']) assert.deepEqual(x[k], file[k], k);
  for (const bad of [null, [], 'x', c, {}, { ...file, app: 'x' }, { ...file, done: null }, { ...file, done: [] }]) assert.equal(rp(bad), null);
  const y = rp({ ...file, done: { primul: '<b>', strain: 1 }, circ: { primul: { parts: 1 } }, quiz: { primul: -1 }, drill: { n: 1, ok: 9 }, cur: 'strain', date: '<b>' });
  assert.deepEqual(y, { done: {}, circ: {}, quiz: {}, drill: {}, cur: '', date: '' });
  const m = Engine.mergeProgress({ done: { mixt: 2 }, circ: { primul: d, atelier: d }, quiz: { primul: 1 }, drill: {} }, x);
  assert.deepEqual(m, { done: { primul: 1, mixt: 2 }, circ: { primul: c, atelier: d }, quiz: { primul: 1 }, drill: { n: 5, ok: 3 } });
});
test('cifrele din lecțiile despre bobină și curent alternativ ies din simulare', () => {
  const q = id => probe(read(LESSONS.find(l => l.id === id).start)), one = (x, t) => x.all(t)[0];
  const says = (id, ro, en) => { for (const [L, w] of [[RO, ro], [EN, en]]) for (const n of w) assert.ok(L.LESSONS.find(l => l.id === id).th.includes(n), `${id}: ${n}`); };
  const b = q('bobina'); close(b.tau(one(b, 'ind')), .5, .001);
  close(b.tran({ T: .5, n: 400 }).at(-1).s.I.B1, .57, .01); close(b.I(one(b, 'ind')), .9, .001);
  says('bobina', ['0,57 A', '0,9 A', '0,5 s'], ['0.57 A', '0.9 A', '0.5 s']);
  const s = q('scanteie'), on = v => c => { for (const p of c.parts) if (p.t === 'sw') p.p.on = v; };
  const run = s.tran({ T: 5, n: 5000, ev: [[0, on(true)], [4, on(false)]] });
  close(Math.max(...run.map(o => Math.abs(o.s.U.L1 || 0))), 27, .02); says('scanteie', ['27 V'], ['27 V']);
  close(1 / (2 * Math.PI * 50 * one(q('reactanta'), 'cap').p.C), 159, .01); says('reactanta', ['159 Ω'], ['159 Ω']);
  const j = q('trece-jos'); close(j.wave(one(j, 'cap')).amp, 3, .05); says('trece-jos', ['vreo 3 V'], ['about 3 V']);
  const h = q('trece-sus'); close(h.wave(one(h, 'res'), { f: 50 }).amp, 9.5, .02); says('trece-sus', ['9,5 V'], ['9.5 V']);
  const r = q('rezonanta'), L = one(r, 'ind').p.L, C = one(r, 'cap').p.C;
  close(1 / (2 * Math.PI * Math.sqrt(L * C)), 92, .01); says('rezonanta', ['92 Hz', 'șapte ori'], ['92 Hz', 'seven times']);
  const k = .5 / r.wave(one(r, 'ind'), { of: 'I' }).amp; assert.ok(k > 7 && k < 8, `de ${k} ori`);
});
test('cifrele din lecțiile despre diode, tranzistoare și amplificatoare ies din simulare', () => {
  const q = (id, k = 'start') => probe(read(LESSONS.find(l => l.id === id)[k])), on = v => c => { for (const p of c.parts) if (p.t === 'sw') p.p.on = v; };
  const says = (id, ro, en = ro.replace(',', '.')) => { for (const [L, n] of [[RO, ro], [EN, en]]) assert.ok(L.LESSONS.find(l => l.id === id).th.includes(n), `${id}: ${n}`); };
  close(q('redresor', 'sol').wave({ id: 'R1' }, { n: 3 }).max, 11.3, .01); says('redresor', '11,3 V');
  close(12 - q('punte-dio', 'sol').wave({ id: 'R1' }, { n: 3 }).max, 1.4, .06); says('punte-dio', '1,4 V');
  close(q('filtraj', 'sol').wave({ id: 'R1' }, { n: 5 }).mean / 1000, .01, .05); says('filtraj', '10 mA');
  close(q('zener').s.U.R2, 3.75, .001); says('zener', '3,75 V');
  const spike = k => Math.max(...q('volant', k).tran({ T: 1.6, n: 1600, ev: [[0, on(true)], [1.5, on(false)]] }).map(o => Math.abs(o.s.U.K1 || 0)));
  assert.ok(spike('start') > 1000 && spike('sol') < 11); says('volant', 'mii de volți', 'thousands of volts');
  const n = q('npn').sim(on(true)); close(n.s.I.R1, 8e-5, .05); close(n.s.I.L1, 8e-3, .05); says('npn', '0,08 mA');
  close(q('beta').s.I.R2, 1.8e-3, .02); says('beta', '1,8 mA');
  const off = q('temporizator').tran({ T: 3, n: 1500, ev: [[0, on(true)], [1, on(false)]] }).find(o => o.t > 1 && o.s.I.D1 < 1e-3); assert.ok(off.t - 1 > .5 && off.t - 1 < 1);
  close(q('neinversor').wave({ id: 'AO1' }, { n: 2 }).amp, 2, .01); says('neinversor', '1 V devine 2 V', '1 V becomes 2 V');
  close(q('inversor').s.U.AO1, -12, .001); says('inversor', '−12 V');
  const w = q('oscilator').tran({ T: 2, n: 2000 }), up = w.filter((o, i) => i && o.s.I.D1 > .003 && w[i - 1].s.I.D1 <= .003).map(o => o.t);
  close(up.at(-1) - up.at(-2), .22, .02); close(Math.max(...w.map(o => o.s.U.C1 || 0)), 6, .05); says('oscilator', '0,22 s'); says('oscilator', '+6 V');
});
test('cifrele din lecțiile despre logică, memorie și 555 ies din simulare', () => {
  const q = (id, k = 'start') => probe(read(LESSONS.find(l => l.id === id)[k]));
  const says = (id, ro, en = ro.replace(',', '.')) => { for (const [L, n] of [[RO, ro], [EN, en]]) assert.ok(L.LESSONS.find(l => l.id === id).th.includes(n), `${id}: ${n}`); };
  // cât trece între două urcări ale ieșirii lui 555
  const period = x => { const r = x.tran({ T: 2, n: 4000 }), hi = o => o.s.U.U1 > 2.5, up = r.filter((o, i) => i && hi(o) && !hi(r[i - 1])).map(o => o.t); return up.at(-1) - up.at(-2); };
  const a = q('astabil'); close(period(a), .15, .05); assert.ok(1 / period(a) > 6.5 && 1 / period(a) < 7); says('astabil', '0,15 s'); says('astabil', 'aproape 7 ori', 'almost 7 times');
  const u = a.tran({ T: 2, n: 4000 }).slice(2000).map(o => Math.abs(o.s.U.C1)); close(Math.min(...u), 3, .03); close(Math.max(...u), 6, .03);
  close(1 / period(q('cronometru')), 3.5, .03); says('cronometru', '3,5 ori', '3.5 times');
  const btn = v => c => { for (const p of c.parts) if (p.t === 'btn') p.p.on = v; };
  const on = q('monostabil').tran({ T: 3, n: 1500, ev: [[.5, btn(true)], [.6, btn(false)]] }).filter(o => o.s.I.D1 > .003);
  close(on.at(-1).t - on[0].t, 1.1, .02); says('monostabil', '1,1 s');
  assert.equal(q('divizor-f').all('clk')[0].p.f, 2);
});
test('cifrele din „Lumina care se stinge încet”, „Condensatoare în paralel” și „Curentul alternativ” ies din simulare', () => {
  const src = (id, k = 'start') => LESSONS.find(l => l.id === id)[k], q = s => probe(read(s)), on = v => c => { for (const p of c.parts) if (p.t === 'sw') p.p.on = v; };
  const says = (id, ro, en = ro.replace(',', '.')) => { for (const [L, n] of [[RO, ro], [EN, en]]) assert.ok(L.LESSONS.find(l => l.id === id).th.includes(n), `${id}: ${n}`); };
  // curentul prin LED la dt secunde după ce se deschide K1
  const after = (s, dt) => q(s).tran({ T: 3 + dt, n: 1500, ev: [[0, on(true)], [3, on(false)]] }).at(-1).s.I.D1;
  close(q(src('stingere')).s.I.D1, .015, .03); says('stingere', 'cam 15 mA', 'about 15 mA'); assert.ok(after(src('stingere'), .02) < 1e-6);
  assert.ok(after(src('stingere', 'sol').replace('C=0.0022', 'C=0.0001'), .15) < 1e-3); says('stingere', '100 µF');
  // cu K1 închis, ecranul arată 1 s = 20 ms: după 5 s pe ecran C1 e aproape plin
  const fill = q(src('stingere', 'sol')).tran({ T: 5 * .02, n: 1000 }).at(-1).s.U.C1; assert.ok(fill > 8.7 && fill < 8.86, `C1 = ${fill}`); says('stingere', 'cam 5 secunde', 'about 5 seconds');
  const c = q(src('cond-paralel')); close(c.tran({ T: 1, n: 1000 }).at(-1).s.U.C1, 5.7, .01); says('cond-paralel', '5,7 V'); close(c.tau({ id: 'C1' }), 1, .001);
  const two = w => q(`E1 bat 0 0 3 V=9; R1 res 5 -4 0 R=1000; C1 cap 10 0 1 C=0.001; C2 cap 16 0 1 C=0.001 | E1.1-R1.0 ${w}`).tran({ T: 1, n: 1000 }).at(-1).s;
  close(two('R1.1-C1.0 C1.1-E1.0 C1.0-C2.0 C1.1-C2.1').U.C1, 9 * (1 - Math.exp(-1 / 2)), .01); says('cond-paralel', 'fac 2 mF', 'make 2 mF');
  const s = two('R1.1-C1.0 C1.1-C2.0 C2.1-E1.0').U; close(s.C1 + s.C2, 9 * (1 - Math.exp(-1 / .5)), .01); says('cond-paralel', '0,5 mF');
  const a = q(src('alternativ')), w = a.wave({ id: 'L1' }, { n: 2 }); close(w.amp, 12, .001); close(w.rms, 8.5, .01); says('alternativ', '8,5 V');
  assert.equal(1 / a.all('ac')[0].p.f, .02); says('alternativ', '20 ms'); close(230 * Math.SQRT2, 325, .001); says('alternativ', '325 V');
});
test('cifrele din lecțiile de electrician ies din simulare', () => {
  const load = (id, k = 'start') => read(LESSONS.find(l => l.id === id)[k]), P = (c, id) => c.parts.find(p => p.id === id).p;
  const says = (id, ro, en = ro.replace(',', '.')) => { for (const [L, n] of [[RO, ro], [EN, en]]) assert.ok(L.LESSONS.find(l => l.id === id).th.includes(n), `${id}: ${n}`); };
  // omul: 153 mA în toate lecțiile în care atinge faza sau carcasa
  for (const id of ['soc', 'pamantare', 'diferential', 'pefaza']) { close(solve(load(id)).I.OM1, .153, .01); says(id, '153 mA'); }
  const s = solve(load('soc')); assert.ok(s.I.Q1 < 1); says('soc', 'nici la 1 A', "don't even reach 1 A");
  const k = load('disjunctor'); assert.ok(solve(k).I.L1 < .5); P(k, 'K1').on = true; close(solve(k).I.K1, 2300, .01); says('disjunctor', '2300 A');
  const i = solve(load('incarcare')).I.Q1; assert.ok(i > 24 && i < 25); says('incarcare', 'aproape 25 A', 'almost 25 A');
  const c = load('cablu'); P(c, 'AP2').on = true; close(solve(c).I.CB1, 25, .03); says('cablu', 'cam 25 A', 'about 25 A');
  assert.equal(P(c, 'Q1').In, 25); assert.equal(Engine.izOf(P(c, 'CB1').S), 14.5); says('cablu', '14,5 A');
  const pe = solve(load('pamantare', 'sol')).I.RT1; assert.ok(pe > 200 && pe < 1000, `${pe}`); says('pamantare', 'sute de amperi', 'hundreds of amps');
  const t = probe(load('trifazat')); close(t.wave({ id: 'A1' }, { of: 'I', n: 2 }).rms, 1.3, .01); assert.ok(t.wave({ id: 'V1' }, { n: 2 }).rms < 1e-6); says('trifazat', '1,3 A');
  assert.ok(probe(load('trifazat', 'sol')).wave({ id: 'A1' }, { of: 'I', n: 2 }).rms < 1e-3);
  // capcruce: la pornire, lampa merge deja de la K1 și de la K2
  const cc = load('capcruce'), lit = () => settle(cc).s.I.L1 > .4, seen = [lit()]; for (const id of ['K1', 'K2']) { P(cc, id).pos ^= 1; seen.push(lit()); } assert.equal(seen[1], !seen[0]); assert.equal(seen[2], seen[0]);
});
test('cifrele din lecțiile de la început ies din simulare', () => {
  const at = (id, f = () => {}) => { const c = read(LESSONS.find(l => l.id === id).start); f((x, v) => Object.assign(c.parts.find(p => p.id === x).p, v)); return solve(c); };
  const says = (id, ro, en = ro.replace(/(\d),(\d)/g, '$1.$2')) => { for (const [L, n] of [[RO, ro], [EN, en]]) assert.ok(L.LESSONS.find(l => l.id === id).th.includes(n), `${id}: ${n}`); };
  close(at('ohm').I.A1, .009); says('ohm', '0,009 A, adică 9 mA', '0.009 A, that is 9 mA');
  const p = at('putere'); close(p.I.L1, .25); close(p.P.L1, .75); says('putere', '3 · 0,25 = 0,75 W'); close(at('putere', set => set('E1', { V: 6 })).P.L1 / p.P.L1, 4);
  assert.equal(settle(read('E1 bat 0 0 3 V=9; D1 led 8 0 1 | E1.1-D1.0 D1.1-E1.0')).burned[0].id, 'D1');
  assert.ok(Math.abs(at('polaritate').I.D1) < 1e-6); assert.ok(at('scurt').I.L1 < 1e-3);
  close(at('serie').I.L1, .3); says('serie', '0,3 A'); close(at('req-paralel').I.R1, .09); says('req-paralel', '90 mA');
  const req = s => 9 / solve(read(`E1 bat 0 0 3 V=9; ${s}`)).I.E1;
  close(req('R1 res 8 0 1 R=60; R2 res 14 0 1 R=30 | E1.1-R1.0 R1.1-E1.0 R1.0-R2.0 R1.1-R2.1'), 20); says('req-paralel', '1800 / 90 = 20 Ω');
  close(req('R1 res 8 0 1 R=60; R2 res 14 0 1 R=60; R3 res 5 -4 0 R=20 | E1.1-R3.0 R3.1-R1.0 R1.1-E1.0 R1.0-R2.0 R1.1-R2.1'), 50); says('mixt', '30 + 20 = 50 Ω');
  const v = at('kvl').U; close(v.R1, 3); close(v.R2, 6); close(v.R3, 3); says('kvl', '3 V, 6 V și 3 V', '3 V, 6 V and 3 V');
  close(at('divizor').U.V1, 4.5); says('divizor', '4,5 V'); close(at('sarcina').U.V1, 3); says('sarcina', '3 V');
  const a = at('interna'), b = at('interna', set => set('R1', { R: 1 })); close(a.P.R1, 3, .03); close(b.P.R1, 5, .02); close(b.U.R1, 2.25); says('interna', '2,25 V');
  const w = at('punte').U; close(w.R2, 6.67, .001); close(w.R4, 4); close(Math.abs(w.V1), 2.67, .002); says('punte', '6,67 V'); says('punte', '2,67 V');
});
test('dosarul pentru electrician: fiecare punct are sursă și trimite la lecții care există', () => {
  const file = readFileSync(new URL('../dosar-electrician.html', import.meta.url), 'utf8');
  const { NUME, DOSAR } = vm.runInThisContext(`(()=>{${file.match(/<script id="date">([\s\S]*?)<\/script>/)[1]}\nreturn{NUME,DOSAR}})()`);
  const titles = new Map([...RO.LESSONS.map(l => [l.id, l.t]), ...RO.Theory.sheets.map(s => [s.id, `fișa „${s.t}”`])]);
  for (const [id, t] of Object.entries(NUME)) assert.equal(t, titles.get(id), id);
  const seen = new Set();
  for (const p of DOSAR.flatMap(s => s.i)) {
    const [text, ro, md, kind, lessons] = p;
    assert.equal(p.length, 5, text); assert.ok(['normativ', 'standard', 'calcul', 'practică', 'întrebare'].includes(kind), text);
    if (kind === 'normativ') assert.match(ro + md, /\d/, text);
    for (const id of lessons.split(' ').filter(Boolean)) { assert.ok(NUME[id], `${id}: ${text}`); seen.add(id); }
  }
  const house = RO.LESSONS.filter(l => ['retea', 'tablou', 'circuite', 'depanare'].includes(l.m)).map(l => l.id);
  assert.deepEqual(house.filter(id => !seen.has(id)), []);
});

/* ── transformatorul, formele de undă, glisoarele fixate ── */
test('transformatorul: raportul spirelor, conservarea puterii și a curentului', () => {
  const mk = (n2, w = 'sin') => probe(read(`G1 ac 0 0 3 V=24 f=50 wave=${w}; TR1 tr 7 0 0 N1=1000 N2=${n2}; L1 bulb 14 0 1 R=30 | G1.1-TR1.0 TR1.1-G1.0 TR1.2-L1.0 L1.1-TR1.3`));
  for (const n of [250, 500, 2000]) { const q = mk(n), G = q.all('ac')[0], L = q.all('bulb')[0]; close(q.wave(L).amp, 24 * n / 1000, n > 1000 ? .15 : .03); assert.ok(q.wave(L).P <= -q.wave(G).P && q.wave(L).P > -q.wave(G).P * .85, String(n)); }
  const q = mk(500); close(q.wave(q.all('ac')[0], { of: 'I' }).rms, q.wave(q.all('bulb')[0], { of: 'I' }).rms / 2, .02);
  assert.ok(q.tran({ T: .04 }).every(o => Math.abs(o.s.wireI.w1 - o.s.I.TR1) < 1e-8 && o.s.converged));
  // Lăsat în gol, nu consumă aproape nimic.
  const gol = probe(read('G1 ac 0 0 3 V=24 f=50; TR1 tr 7 0 0 N1=1000 N2=500; V1 vm 14 0 1 | G1.1-TR1.0 TR1.1-G1.0 TR1.2-V1.0 V1.1-TR1.3'));
  close(gol.wave(gol.all('vm')[0]).amp, 12, .01); assert.ok(gol.wave(gol.all('ac')[0], { of: 'I' }).amp < .02);
});
test('transformatorul: de la o baterie, la secundar nu ajunge nimic după prima clipă, și se spune de ce', () => {
  const c = read('E1 bat 0 0 3 V=9; R1 res 4 -4 0 R=10; TR1 tr 8 0 0 N1=1000 N2=1000; L1 bulb 14 0 1 | E1.1-R1.0 R1.1-TR1.0 TR1.1-E1.0 TR1.2-L1.0 L1.1-TR1.3'), r = probe(c).tran({ T: 12, n: 600 });
  assert.ok(r[2].s.U.L1 > 5); assert.ok(Math.abs(r.at(-1).s.U.L1) < .01); assert.ok(diagnose(c, r.at(-1).s).some(d => d.ids.includes('TR1')));
  close(settle(c).s.I.E1, 9 / 10.5);
});
test('transformatorul la rețea: 12 V eficace, iar secundarul separat nu curentează', () => {
  const c = read('TR1 tr 12 0 0 N1=1000 N2=52; RT1 mains 0 0 0; Q1 mcb 6 -4 0; L1 bulb 18 0 1 R=12 P=12; OM1 om 24 0 1; GND1 gnd 24 8 0 | RT1.0-Q1.0 Q1.1-TR1.0 TR1.1-RT1.1 TR1.2-L1.0 L1.1-TR1.3 TR1.2-OM1.0 OM1.1-GND1.0');
  assert.equal(Engine.isTime(c), false); const { s } = settle(c); close(s.U.L1, 12, .01); assert.ok(Math.abs(s.I.OM1) < 1e-6); close(s.V('TR1', 0), 230, 1e-3);
  assert.deepEqual(diagnose(c, s).filter(d => d.sev === 'err' || d.sev === 'warn'), []);
  const x = clone(c); x.wires = x.wires.filter(w => ![w.a, w.b].some(e => e[0] === 'OM1' && e[1] === 0)); Engine.connect(x, ['TR1', 0], ['OM1', 0]); assert.ok(settle(x).s.I.OM1 > .1, 'primarul curentează');
  const off = clone(c); off.parts.find(p => p.t === 'mcb').p.on = false; const o = settle(off).s; assert.ok(o.converged && Object.values(o.I).every(i => Math.abs(i) < 1e-7));
});
test('transformatorul: primarul nelegat, secundarul în scurt, ambele limbi', () => {
  for (const E of [RO.Engine, EN.Engine]) for (const src of ['TR1 tr 0 0 0', 'G1 ac 0 0 3; TR1 tr 7 0 0 | G1.1-TR1.2', 'G1 ac 0 0 3; TR1 tr 7 0 0 | G1.1-TR1.0 TR1.1-G1.0 TR1.2-TR1.3', 'RT1 mains 0 0 0; TR1 tr 7 0 0 | RT1.0-TR1.0 RT1.1-TR1.1 TR1.2-TR1.3']) {
    const c = E.read(src), { s } = E.settle(c, E.isTime(c) ? { dt: 1e-4, state: {}, t: .003 } : undefined);
    for (const x of [JSON.stringify(E.explain(c, s, 'TR1')), ...E.diagnose(c, s).map(d => d.t)]) assert.doesNotMatch(x, /NaN|undefined|Infinity/, src);
  }
});
test('generatorul: triunghi și dinte de fierăstrău, valoarea eficace e vârful / √3', () => {
  for (const [w, k] of [['tri', 1 / Math.sqrt(3)], ['saw', 1 / Math.sqrt(3)], ['patrat', 1], ['sin', Math.SQRT1_2]]) {
    const src = `G1 ac 0 0 3 V=10 f=50 wave=${w}; R1 res 8 0 1 | G1.1-R1.0 R1.1-G1.0`, q = probe(read(src)); close(q.wave(q.all('res')[0]).rms, 10 * k, .03); close(Engine.WAVES[w].rms, k);
    assert.equal(Engine.sanitize(read(src)).parts[0].p.wave, w); assert.doesNotMatch(JSON.stringify(explain(q.c, q.s, 'G1')), /NaN|undefined/);
  }
});
test('glisoarele fixate se salvează cu circuitul, cele stricate se aruncă', () => {
  const c = read(LESSONS.find(l => l.id === 'transformator').start); assert.deepEqual(c.pins, [['TR1', 'N2']]); assert.deepEqual(Engine.sanitize(clone(c)), c);
  const x = Engine.sanitize({ parts: [{ id: 'R1', t: 'res', x: 0, y: 0 }], wires: [], pins: [['R1', 'R'], ['R9', 'R'], ['R1', 'zz'], 7, ['R1', '__proto__']] }); assert.deepEqual(x.pins, [['R1', 'R']]);
  assert.equal(Engine.sanitize({ parts: [{ id: 'R1', t: 'res', x: 0, y: 0 }], wires: [], pins: 'x' }).pins, undefined);
});
