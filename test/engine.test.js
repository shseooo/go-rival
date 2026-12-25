import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, Game, PASS, areaScore, canonical, sym, unsym } from '../public/js/board.js';
import { search, chooseMove, deadStones, review, setSeed } from '../public/js/mcts.js';
import { analyze, applyResult, freshRecord, levelOf } from '../public/js/profile.js';

const at = (x, y, N = 9) => y * N + x;
const P = PASS;

// 유사 활로·그룹·빈점 목록을 느린 방식과 대조
function audit(b) {
  let empty = 0;
  for (let i = 0; i < b.N ** 2; i++) {
    const p = b.pt(i);
    if (!b.color[p]) { empty++; assert.equal(b.empties[b.pos[p]], p); continue; }
    const stack = [p], seen = new Set([p]), libs = new Set();
    while (stack.length) {
      const s = stack.pop();
      for (const d of b.nb) {
        const q = s + d;
        if (!b.color[q]) libs.add(q);
        else if (b.color[q] === b.color[p] && !seen.has(q)) { seen.add(q); stack.push(q); }
      }
    }
    assert.ok(libs.size > 0, '활로 없는 돌');
    assert.equal(b.size[b.head[p]], seen.size);
    assert.equal(b.atariLib(b.head[p]) !== 0, libs.size === 1);
    assert.equal(b.libs(p, 999).length, libs.size);
  }
  assert.equal(empty, b.nEmpty);
}
test('무작위 대국 내내 판 상태가 정확하다', () => {
  for (let g = 0; g < 40; g++) {
    const b = new Board(g % 2 ? 9 : 13);
    for (let k = 0; k < 250; k++) {
      const ok = [...b.empties.slice(0, b.nEmpty)].filter((p) => b.legal(p) && !b.isEye(p, b.turn));
      if (!ok.length) break;
      b.play(ok[(Math.random() * ok.length) | 0]);
      if (k % 5 === 0) audit(b);
    }
  }
});
test('따냄, 자살 금지, 패', () => {
  const g = new Game(9, [at(1, 0), at(0, 0), at(0, 1)]);
  assert.equal(g.board.caps[1], 1);
  assert.equal(g.legal(at(0, 0)), false);
  // 패: 흑이 따낸 직후 백은 바로 되따낼 수 없다
  const k = new Game(9, [at(1, 0), at(2, 0), at(0, 1), at(3, 1), at(1, 2), at(2, 2), at(8, 8), at(1, 1), at(2, 1)]);
  assert.equal(k.board.caps[1], 1);
  assert.equal(k.legal(at(1, 1)), false);
  k.play(at(8, 0)); k.play(at(7, 8));
  assert.equal(k.legal(at(1, 1)), true);
});
test('대칭 변환과 정규화', () => {
  for (let t = 0; t < 8; t++) for (let i = 0; i < 81; i++) assert.equal(unsym(sym(i, 9, t), 9, t), i);
  const m = [at(2, 3), at(6, 5), at(4, 1)];
  const k = canonical(new Game(9, m).board).key;
  for (let t = 0; t < 8; t++) assert.equal(canonical(new Game(9, m.map((i) => sym(i, 9, t))).board).key, k);
});
test('계가와 사석', () => {
  const mv = [];
  for (let y = 0; y < 9; y++) mv.push(at(3, y), at(4, y));
  mv.push(P, at(0, 0)); // 흑집 안의 백 한 점
  const g = new Game(9, mv), dead = deadStones(g.board);
  assert.deepEqual(dead, [0]);
  const s = areaScore(g.board, new Set(dead));
  assert.equal(s.black, 36); assert.equal(s.white, 45 + 6.5);
});
test('AI가 큰 돌을 따낸다', () => {
  setSeed(7);
  // 백 (3,4)(4,4) 두 점이 (5,4)에서 단수
  const g = new Game(9, [at(3, 3), at(3, 4), at(4, 3), at(4, 4), at(2, 4), at(0, 8), at(3, 5), at(8, 8), at(4, 5), at(8, 0)]);
  assert.equal(search(g, { playouts: 1500 }).best.move, at(5, 4));
});
test('이길수록 레벨이 오르고, 연승이면 더 크게 오른다', () => {
  let r = freshRecord();
  const steps = [];
  for (let i = 0; i < 5; i++) { const b = r.rating; r = applyResult(r, { won: true }); steps.push(r.rating - b); }
  assert.ok(steps.every((s) => s >= 1) && steps[1] > steps[0]);
  const top = levelOf(r);
  r = applyResult(r, { won: false });
  assert.ok(levelOf(r) <= top && levelOf(r) >= top - 1);
});
test('기풍 분석', () => {
  const low = [at(2, 1), at(6, 6), at(1, 2), at(6, 2), at(1, 4), at(7, 4), at(1, 6), at(5, 5), at(2, 7), at(5, 7), at(4, 7), at(4, 4)];
  const a = analyze({ size: 9, moves: low, human: 1 });
  assert.ok(a.counters.includes('press'));
  assert.equal(a.steal[0], at(2, 1));
});
test('같은 수순을 반복하면 AI가 진 판과 다르게 받는다', () => {
  setSeed(11);
  const moves = [at(4, 4), at(0, 0), at(2, 4), at(8, 8), at(6, 4), at(0, 8), at(4, 2), at(8, 0), at(4, 6), at(0, 1), at(3, 3)];
  const r = review({ size: 9, moves, ai: 2, aiLost: true }, { quick: 60, deep: 500 });
  assert.equal(r.wr.length, moves.length + 1);
  // 판을 뒤집어 둬도 통한다
  for (const t of [0, 3, 6]) {
    const a = chooseMove(new Game(9, [sym(moves[0], 9, t)]), { level: 1, book: r.book });
    assert.equal(a.reason, 'book');
  }
  const g = new Game(9);
  let deviated = false;
  for (const m of moves) {
    if (g.turn === 2) {
      const a = chooseMove(g, { level: 5, book: r.book });
      if (a.move !== m) { assert.equal(a.reason, 'book'); deviated = true; break; }
    }
    g.play(m);
  }
  assert.ok(deviated);
});
