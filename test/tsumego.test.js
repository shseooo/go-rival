// 생성기(C++)와 따로 짠 풀이기로 모든 문제의 정답과 오답을 다시 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../public/js/tsumego-data.js';
import { PROBLEMS, rightMoves, toName, toKey } from '../public/js/tsumego.js';
import { setup, at } from '../public/js/lessons.js';

const W = 15, H = 11;
const cell = (m) => (m.charCodeAt(1) - 97) * W + m.charCodeAt(0) - 97;
const split = (s) => s.match(/../g) || [];
const NB = Array.from({ length: W * H }, (_, p) => [p % W ? p - 1 : -1, p % W < W - 1 ? p + 1 : -1, p - W, p + W].filter((q) => q >= 0 && q < W * H));
function group(s, p) {
  const g = [p], seen = new Set(g), libs = new Set();
  for (let i = 0; i < g.length; i++) for (const q of NB[g[i]]) {
    if (s[q] === '.') libs.add(q);
    else if (s[q] === s[p] && !seen.has(q)) { seen.add(q); g.push(q); }
  }
  return { g, libs };
}
/** ko: 패를 이기는 쪽. 진 쪽은 패를 따낼 수 없다. */
function put(s, p, c, ko) {
  if (s[p] !== '.') return null;
  const n = [...s], foe = c === 'b' ? 'w' : 'b';
  n[p] = c;
  const dead = new Set();
  for (const q of NB[p]) if (n[q] === foe) { const r = group(n, q); if (!r.libs.size) r.g.forEach((x) => dead.add(x)); }
  for (const q of dead) n[q] = '.';
  const me = group(n, p);
  if (!me.libs.size) return null;
  if (dead.size === 1 && me.g.length === 1 && me.libs.size === 1 && c !== ko) return null;
  return n;
}
function solver(p, ko) {
  const s0 = Array(W * H).fill('.');
  for (const m of split(p.b)) s0[cell(m)] = 'b';
  for (const m of split(p.w)) s0[cell(m)] = 'w';
  const def = p.kill ? 'w' : 'b', att = p.kill ? 'b' : 'w', target = cell(split(p.t)[0]);
  // 대상에서 출발해 둘러싼 벽 안쪽만 둔다
  const zone = new Set([target]), wall = (q) => { const r = group(s0, q); return [...r.libs].some((l) => !zone.has(l)); };
  for (let more = true; more;) {
    more = false;
    for (const q of [...zone]) for (const r of NB[q]) if (!zone.has(r) && s0[r] !== att) { zone.add(r); more = true; }
    if (!more) for (const q of [...zone]) for (const r of NB[q]) if (!zone.has(r) && !wall(r)) { group(s0, r).g.forEach((x) => zone.add(x)); more = true; }
  }
  assert.ok(zone.size < 40, '열린 문제');
  const pts = [...zone], memo = new Map();
  // 대상이 잡히는가
  // 같은 모양이 되풀이되면 못 잡은 것으로 본다. 그 가정에 기댄 '못 잡음'은 다른 길에서는 틀릴 수 있어 저장하지 않는다.
  const path = new Map();
  let leans = Infinity; // 결과가 기대고 있는 가장 앞선 모양의 깊이
  const caught = (s, turn) => {
    if (s[target] !== def) return true;
    const k = turn + pts.map((q) => s[q]).join('');
    if (memo.has(k)) return memo.get(k);
    if (path.has(k)) { leans = Math.min(leans, path.get(k)); return false; }
    const depth = path.size, outer = leans;
    path.set(k, depth); leans = Infinity;
    let r;
    if (turn === att) r = pts.some((q) => { const n = put(s, q, att, ko); return n && caught(n, def); });
    else r = pts.every((q) => { const n = put(s, q, def, ko); return !n || caught(n, att); }) && caught(s, att);
    path.delete(k);
    if (r || leans >= depth) memo.set(k, r);
    leans = Math.min(outer, r || leans >= depth ? Infinity : leans);
    return r;
  };
  return { s0, pts, ok: (s, turn) => caught(s, turn) === !!p.kill };
}
test('모든 사활 문제의 정답과 오답이 맞다', () => {
  for (const [lv, list] of LEVELS.entries()) for (const [no, p] of list.entries()) {
    const V = ['b', 'w'].map((k) => [k, solver(p, k)]), id = `${lv + 1}-${no + 1}`;
    assert.ok(V.some(([, v]) => !v.ok(v.s0, 'w')), id + ' 손을 빼도 된다');
    assert.equal(rightMoves(p.tree).length, 1, id);
    let depth = 0;
    const walk = (s, node, d) => {
      depth = Math.max(depth, d);
      for (const q of V[0][1].pts) {
        const m = String.fromCharCode(97 + (q % W), 97 + ((q / W) | 0));
        const all = V.every(([k, v]) => { const n = put(s, q, 'b', k); return n && v.ok(n, 'w'); });
        assert.equal(all, node[m] !== undefined && typeof node[m] !== 'string', `${id} ${m}`);
        if (Array.isArray(node[m])) {
          const n = put(put(s, q, 'b', 'b'), cell(node[m][0]), 'w', 'w');
          assert.ok(n, id); walk(n, node[m][1], d + 1);
        }
      }
      assert.ok(rightMoves(node).length, id);
    };
    walk(V[0][1].s0, p.tree, 1);
    assert.equal(Math.min(depth, 4), lv + 1, id + ' 난이도');
  }
});
test('화면용 자료', () => {
  assert.equal(new Set(PROBLEMS.map((p) => p.id)).size, PROBLEMS.length);
  for (const p of PROBLEMS) {
    const b = setup(19, p.b, p.w);
    assert.equal(b.nEmpty, 361 - p.b.split(' ').length - p.w.split(' ').length, p.id);
    for (const t of p.target) assert.equal(b.color[b.pt(at(t, 19))], p.kill ? 2 : 1);
    const go = rightMoves(p.tree)[0];
    assert.ok(b.legal(b.pt(at(toName(go), 19))), p.id);
    assert.equal(toKey(at(toName(go), 19)), go);
  }
});
