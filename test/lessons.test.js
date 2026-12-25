import test from 'node:test';
import assert from 'node:assert/strict';
import { BASICS, JOSEKI, at, setup, put } from '../public/js/lessons.js';
import { areaScore } from '../public/js/board.js';

const words = (s) => (s ? s.split(' ') : []);
function run(l, onStep = () => {}) {
  let b;
  for (const s of l.steps) {
    if (s.b !== undefined) b = setup(l.size, s.b, s.w);
    const legal = (m, c) => { b.turn = c; assert.ok(b.legal(b.pt(at(m, l.size))), `${l.id} ${m}`); };
    for (const m of words(s.pre)) { legal(m, 2); put(b, m, 2); }
    b.turn = 1;
    for (const m of words(s.play)) legal(m, 1);
    const before = b.clone();
    let took = 0;
    if (s.play) took = put(b, words(s.play)[0], 1);
    onStep(s, before, took, b);
    if (s.post) { legal(s.post, 2); put(b, s.post, 2); }
  }
  return b;
}
test('모든 과정의 수가 규칙에 맞는다', () => {
  for (const l of [...BASICS, ...JOSEKI]) run(l);
  const ids = [...BASICS, ...JOSEKI].map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
});
test('설명과 판이 일치한다', () => {
  for (const l of BASICS) run(l, (s, before, took, after) => {
    if (/따내세요|따내 보|막아 보세요|두어 보세요/.test(s.text)) assert.ok(took > 0, s.text);
    if (/단수로|모세요/.test(s.text) && s.play) for (const m of words(s.play)) {
      const b = before.clone(); put(b, m, 1);
      assert.ok([...b.color].some((c, p) => c === 2 && b.atariLib(b.head[p])), s.text);
    }
  });
  const ko = BASICS.find((l) => l.id === 'ko').steps;
  const b1 = setup(9, ko[0].b, ko[0].w); assert.ok(!b1.legal(b1.pt(at('A1', 9))));
  const b2 = setup(9, ko[2].b, ko[2].w); put(b2, 'F5', 1); assert.ok(!b2.legal(b2.pt(at('E5', 9))));
  const s = areaScore(run(BASICS.find((l) => l.id === 'score')));
  assert.deepEqual([s.black, s.white], [45, 42.5]);
});
// 백이 어떻게 둬도 잡히는지 끝까지 읽는다
function caught(b, p, d = 0) {
  if (b.color[p] !== 2) return true;
  const L = b.libs(p, 9);
  if (L.length > 4 || d > 24) return false;
  if (b.turn === 1) {
    if (L.length === 1) return true;
    if (L.length > 3) return false;
    return L.some((m) => { if (!b.legal(m)) return false; const c = b.clone(); c.play(m); return caught(c, p, d + 1); });
  }
  const tries = new Set(L);
  for (let q = 0; q < b.S; q++) if (b.color[q] === 1) { const l = b.atariLib(b.head[q]); if (l) tries.add(l); }
  return [...tries].every((m) => { if (!b.legal(m)) return true; const c = b.clone(); c.play(m); return caught(c, p, d + 1); });
}
test('축과 장문은 실제로 백을 잡는다', () => {
  const st = BASICS.find((l) => l.id === 'ladder').steps;
  for (const s of [st[0], st[5]]) {
    const b = setup(9, s.b, s.w); put(b, s.play, 1);
    assert.ok(caught(b, b.pt(at(s.w, 9))), s.text);
  }
});
