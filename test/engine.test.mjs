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
test('regim tranzitoriu (pentru etapa 2): RC și RL după o constantă de timp', () => {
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
    const run = (src, view) => { const q = probe(read(src), { view }); return l.goals.map(g => !!g.f(q)); };
    assert.ok(run(l.sol, 'schema').every(Boolean), `${l.id} soluție: ${run(l.sol, 'schema')}`);
    assert.ok(!run(l.start, 'real').every(Boolean), `${l.id} e rezolvată din start`);
    for (const g of l.goals) assert.doesNotThrow(() => g.f(probe({ parts: [], wires: [] })), `${l.id} pe masă goală`);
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
