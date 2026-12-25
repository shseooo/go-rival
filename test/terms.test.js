import test from 'node:test';
import assert from 'node:assert/strict';
import { TERMS, linkTerms, termSvg } from '../public/js/terms.js';
import { JOSEKI, BASICS, setup } from '../public/js/lessons.js';

const words = (s) => (s ? s.split(' ') : []);
test('용어 그림이 올바르다', () => {
  assert.equal(new Set(TERMS.map((t) => t.id)).size, TERMS.length);
  for (const t of TERMS) {
    const stones = [...words(t.b), ...words(t.w)];
    assert.equal(new Set(stones).size, stones.length, t.id);
    for (const f of words(t.f)) assert.ok(stones.includes(f), t.id);
    for (const m of words(t.mark)) assert.ok(!stones.includes(m), t.id);
    for (const m of [...stones, ...words(t.mark)]) assert.ok('ABCDEFGHJKLMNOPQRST'.indexOf(m[0]) < (t.n || 7) && +m.slice(1) <= (t.n || 7), t.id);
    const b = setup(19, t.b, t.w); // 활로 없는 돌이 없어야 한다
    assert.equal(b.nEmpty, 361 - stones.length, t.id);
    termSvg(t);
  }
});
test('문장을 나눠도 글자가 그대로다', () => {
  for (const l of [...BASICS, ...JOSEKI]) for (const s of l.steps) for (const x of [s.text, s.ok, s.no]) if (x) assert.equal(linkTerms(x).map((p) => p.text).join(''), x);
});
