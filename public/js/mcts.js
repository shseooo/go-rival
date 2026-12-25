import { Board, Game, PASS, KOMI, canonical, sym, unsym } from './board.js';

// ---- 3x3 모양 (끊음, 젖힘, 막음) ----
const PAT = new Uint8Array(65536);
(() => {
  const src = [
    ['XOX', '...', '???'], ['XO.', '...', '?.?'], ['XO?', 'X..', 'x.?'], ['.O.', 'X..', '...'],
    ['XO?', 'O.o', '?o?'], ['XO?', 'O.X', '???'], ['?X?', 'O.O', 'ooo'], ['OX?', 'o.O', '???'],
    ['X.?', 'O.?', '   '], ['OX?', 'X.O', '   '], ['?X?', 'x.O', '   '], ['?XO', 'x.x', '   '], ['?OX', 'X.O', '   '],
  ];
  const opts = { '.': [0], X: [1], O: [2], ' ': [3], '?': [0, 1, 2, 3], x: [0, 2, 3], o: [0, 1, 3] };
  const swap = { X: 'O', O: 'X', x: 'o', o: 'x' };
  const rot = (g) => [0, 1, 2].map((y) => [0, 1, 2].map((x) => g[2 - x][y]));
  const flip = (g) => g.map((r) => [...r].reverse());
  for (const s of src) {
    let g = s.map((r) => [...r]);
    for (let f = 0; f < 2; f++, g = flip(g)) for (let r = 0; r < 4; r++, g = rot(g)) for (let c = 0; c < 2; c++) {
      const cells = [0, 1, 2, 3, 5, 6, 7, 8].map((i) => g[(i / 3) | 0][i % 3]).map((ch) => (c && swap[ch]) || ch);
      const rec = (i, code) => {
        if (i === 8) { PAT[code] = 1; return; }
        for (const v of opts[cells[i]]) rec(i + 1, code | (v << (2 * i)));
      };
      rec(0, 0);
    }
  }
})();
function pat3(b, p) {
  const c = b.color, W = b.W;
  return PAT[c[p - W - 1] | (c[p - W] << 2) | (c[p - W + 1] << 4) | (c[p - 1] << 6) | (c[p + 1] << 8)
    | (c[p + W - 1] << 10) | (c[p + W] << 12) | (c[p + W + 1] << 14)];
}

// ---- 난수 ----
let seed = (Math.random() * 2 ** 31) | 1;
export function setSeed(s) { seed = s | 1; }
function rnd(n) {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) % n;
}
const rand = () => rnd(1 << 24) / (1 << 24);

// ---- 플레이아웃 ----
const cand = [];
function playoutMove(b) {
  const last = b.last, c = b.turn;
  if (last) {
    if (rnd(10) < 9) {
      const l = b.atariLib(b.head[last]);
      if (l && b.legal(l)) return l;
      for (let k = 0; k < 4; k++) {
        const q = last + b.nb[k];
        if (b.color[q] !== c) continue;
        const e = b.atariLib(b.head[q]);
        if (e && b.legal(e) && !b.selfAtari(e)) return e;
      }
    }
    if (rnd(10) < 9) {
      cand.length = 0;
      for (let k = 0; k < 8; k++) {
        const q = last + (k < 4 ? b.nb[k] : b.dg[k - 4]);
        if (b.color[q] === 0 && pat3(b, q) && b.legal(q) && !b.selfAtari(q)) cand.push(q);
      }
      if (cand.length) return cand[rnd(cand.length)];
    }
  }
  const n = b.nEmpty;
  if (!n) return 0;
  const s = rnd(n);
  let spare = 0;
  for (let i = 0; i < n; i++) {
    const p = b.empties[(s + i) % n];
    if (b.isEye(p, c) || !b.legal(p)) continue;
    const sa = b.selfAtari(p);
    if (sa > 1 || (sa === 1 && rnd(3))) { if (sa < 6) spare = spare || p; continue; }
    return p;
  }
  return spare && rnd(2) ? spare : 0;
}
// amaf[p]: p에 처음 둔 쪽
function playout(b, amaf) {
  const limit = b.moveNo + b.N * b.N * 2;
  while (b.passes < 2 && b.moveNo < limit) {
    const p = playoutMove(b);
    if (p && amaf && !amaf[p]) amaf[p] = b.turn;
    b.play(p);
  }
}
function pointOwner(b, p) {
  const c = b.color[p];
  if (c) return c;
  let m = 0;
  for (let k = 0; k < 4; k++) { const q = b.color[p + b.nb[k]]; if (q !== 3) m |= q || 4; }
  return m === 1 || m === 2 ? m : 0;
}
function finalDiff(b) {
  let d = -KOMI;
  for (let y = 1; y <= b.N; y++) for (let x = 1; x <= b.N; x++) {
    const o = pointOwner(b, y * b.W + x);
    d += o === 1 ? 1 : o === 2 ? -1 : 0;
  }
  return d;
}
// 각 점이 끝에 누구 것이 되는지 (-1 백 ~ +1 흑)
export function ownership(board, n = 300) {
  const own = new Float32Array(board.N ** 2), b = new Board(board.N);
  for (let k = 0; k < n; k++) {
    b.copyFrom(board); b.passes = 0;
    playout(b, null);
    for (let i = 0; i < own.length; i++) { const o = pointOwner(b, b.pt(i)); own[i] += o === 1 ? 1 : o === 2 ? -1 : 0; }
  }
  return own.map((v) => v / n);
}
export function deadStones(board, n = 600) {
  const own = ownership(board, n), dead = [], done = new Set();
  for (let i = 0; i < own.length; i++) {
    const p = board.pt(i), c = board.color[p];
    if (!c || done.has(board.head[p])) continue;
    const h = board.head[p], g = [];
    done.add(h);
    let s = h, sum = 0;
    do { const j = board.idx(s); g.push(j); sum += own[j]; s = board.next[s]; } while (s !== h);
    if ((c === 1 ? -sum : sum) / g.length > 0.35) dead.push(...g);
  }
  return dead;
}

// ---- 축 읽기: 단수에 몰린 pt의 그룹이 달아날 수 있는가 (둘 차례는 달아나는 쪽) ----
const pool = [];
const tmp = (N, d) => { const k = N * 100 + d; return pool[k] || (pool[k] = new Board(N)); };
function escapes(b, pt, d = 0) {
  if (d > 60) return true;
  const c = b.color[pt], h = b.head[pt];
  let s = h;
  do {
    for (let k = 0; k < 4; k++) {
      const q = s + b.nb[k];
      if (b.color[q] === 3 - c) { const l = b.atariLib(b.head[q]); if (l && b.legal(l)) return true; }
    }
    s = b.next[s];
  } while (s !== h);
  const l = b.atariLib(h);
  if (!l) return true;
  if (!b.legal(l)) return false;
  const a = tmp(b.N, d).copyFrom(b);
  a.play(l);
  const ls = a.libs(pt, 3);
  if (ls.length !== 2) return ls.length > 2;
  for (const m of ls) {
    if (!a.legal(m) || a.selfAtari(m)) continue;
    const e = tmp(b.N, d + 1).copyFrom(a);
    e.play(m);
    if (!escapes(e, pt, d + 2)) return false;
  }
  return true;
}

// ---- 상대 기풍을 깨는 가산점. plan = {ai, counters:[], steal:[]} ----
export function counterBonus(b, p, plan) {
  if (!plan || b.turn !== plan.ai) return null;
  const me = b.turn, foe = 3 - me, line = b.line(p), early = b.moveNo < b.N * 2;
  let best = null;
  const put = (v, tag) => { if (!best || v > best.v) best = { v, tag }; };
  if (b.moveNo < 12 && plan.steal && plan.steal.includes(b.idx(p))) put(1, 'steal');
  let foeAdj = 0, foeNear = 0, meAdj = 0, foeLow = 0, foeHigh = 0, empty = 0;
  const heads = new Set();
  for (let k = 0; k < 8; k++) {
    const q = p + (k < 4 ? b.nb[k] : b.dg[k - 4]), c = b.color[q];
    if (c === foe) {
      foeNear++;
      if (k < 4) foeAdj++;
      if (b.line(q) < line) foeLow++; else if (b.line(q) > line) foeHigh++;
    } else if (c === me) { heads.add(b.head[q]); if (k < 4) meAdj++; }
    else if (c === 0 && k < 4) empty++;
  }
  for (const t of plan.counters) {
    if (t === 'press') { if (foeLow && line >= 3) put(0.8, t); else if (early && line >= 4 && !foeNear) put(0.4, t); }
    else if (t === 'undercut') { if (foeHigh && line >= 2 && line <= 3) put(0.7, t); else if (early && line === 3 && !foeNear) put(0.5, t); }
    else if (t === 'solid') { if (heads.size >= 2 && empty) put(0.7, t); else if (meAdj && !foeAdj && empty >= 2 && foeNear) put(0.4, t); }
    else if (t === 'disrupt') { if (foeAdj && empty >= 2) put(0.6, t); else if (foeNear && empty >= 3) put(0.4, t); }
    else if (t === 'punish') {
      for (let k = 0; k < 4; k++) {
        const q = p + b.nb[k];
        if (b.color[q] === foe && b.libs(q, 3).length === 2) put(b.size[b.head[q]] > 1 ? 0.8 : 0.4, t);
      }
    }
  }
  return best;
}

// ---- 탐색 트리 (UCT + RAVE + 사전 지식) ----
function expand(b, plan, ban) {
  const c = b.turn, N = b.N, mv = [], pn = [], pw = [];
  const good = new Map();
  const add = (p, n, w) => { const g = good.get(p) || [0, 0]; g[0] += n; g[1] += w; good.set(p, g); };
  const seen = new Set();
  for (let i = 0; i < N * N; i++) {
    const q = b.pt(i), qc = b.color[q];
    if (!qc) continue;
    const h = b.head[q];
    if (seen.has(h)) continue;
    seen.add(h);
    const l = b.atariLib(h);
    if (!l) continue;
    const big = b.size[h] > 1 ? 24 : 12;
    if (qc !== c) add(l, big, big);
    else if (escapes(b, q)) add(l, big, big);
    else add(l, 12, 0);
  }
  const lx = b.last % b.W, ly = (b.last / b.W) | 0;
  for (let i = 0; i < b.nEmpty; i++) {
    const p = b.empties[i];
    if (b.isEye(p, c) || !b.legal(p) || (ban && ban(b.idx(p)))) continue;
    let n = 10, w = 5;
    const g = good.get(p);
    if (g) { n += g[0]; w += g[1]; }
    if (b.selfAtari(p)) n += 15;
    if (pat3(b, p)) { n += 8; w += 8; }
    const x = p % b.W, y = (p / b.W) | 0;
    if (b.last) {
      const d = Math.abs(x - lx) + Math.abs(y - ly);
      if (d <= 2) { n += 7; w += 6; } else if (d <= 4) { n += 4; w += 2.8; }
    }
    const line = b.line(p);
    if (line <= 3) {
      let lonely = true;
      for (let dy = -2; dy <= 2 && lonely; dy++) for (let dx = -2; dx <= 2; dx++) {
        const X = x + dx, Y = y + dy;
        if (X > 0 && Y > 0 && X <= N && Y <= N && b.color[Y * b.W + X]) { lonely = false; break; }
      }
      if (lonely) { n += 10; if (line === 3) w += 8; }
    }
    const cb = counterBonus(b, p, plan);
    if (cb) { n += 8 * cb.v; w += 8 * cb.v; }
    mv.push(p); pn.push(n); pw.push(w);
  }
  if (!mv.length) { mv.push(0); pn.push(10); pw.push(5); }
  const k = mv.length;
  return {
    k, turn: c, mv: Int16Array.from(mv), rn: Float32Array.from(pn), rw: Float32Array.from(pw),
    n: new Float32Array(k), w: new Float32Array(k), kids: new Array(k),
  };
}
const RAVE = 2500;
function select(nd) {
  let best = -1, bi = 0;
  for (let i = 0; i < nd.k; i++) {
    const rv = nd.rw[i] / nd.rn[i], n = nd.n[i];
    let v = rv;
    if (n > 0) {
      const beta = nd.rn[i] / (nd.rn[i] + n + (nd.rn[i] * n) / RAVE);
      v = beta * rv + (1 - beta) * (nd.w[i] / n);
    }
    v += rnd(1000) * 1e-6;
    if (v > best) { best = v; bi = i; }
  }
  return bi;
}

/** 국면을 탐색한다. winrate는 둘 차례인 쪽 기준. */
export function search(game, { playouts = 1000, plan = null, maxMs = 1e9, avoid = null } = {}) {
  const base = game.board, b = new Board(base.N), amaf = new Uint8Array(base.S);
  const root = expand(base, plan, (i) => i === avoid || !game.legal(i));
  const path = [], pick = [], t0 = Date.now();
  let done = 0, wins = 0;
  while (done < playouts) {
    if ((done & 63) === 0 && Date.now() - t0 > maxMs) break;
    b.copyFrom(base); b.passes = 0;
    amaf.fill(0);
    path.length = pick.length = 0;
    let nd = root;
    while (true) {
      const i = select(nd), m = nd.mv[i];
      path.push(nd); pick.push(i);
      if (m && !amaf[m]) amaf[m] = b.turn;
      b.play(m);
      if (b.passes >= 2) break;
      if (nd.kids[i]) { nd = nd.kids[i]; continue; }
      if (nd.n[i] >= 2) nd.kids[i] = expand(b, plan, null);
      break;
    }
    playout(b, amaf);
    const d = finalDiff(b);
    // 승패가 거의 전부, 집 차이는 아주 조금만 반영해 끝내기를 대충 두지 않게 한다
    const vb = 0.96 * (d > 0 ? 1 : 0) + 0.04 / (1 + Math.exp(-d / 8));
    for (let k = 0; k < path.length; k++) {
      const q = path[k], v = q.turn === 1 ? vb : 1 - vb, i = pick[k];
      q.n[i]++; q.w[i] += v;
      for (let j = 0; j < q.k; j++) if (amaf[q.mv[j]] === q.turn) { q.rn[j]++; q.rw[j] += v; }
    }
    wins += (d > 0) === (base.turn === 1) ? 1 : 0;
    done++;
  }
  const list = [];
  for (let i = 0; i < root.k; i++) {
    const p = root.mv[i];
    if (root.n[i]) list.push({ move: p ? base.idx(p) : PASS, p, n: root.n[i], wr: root.w[i] / root.n[i] });
  }
  list.sort((x, y) => y.n - x.n);
  return { list, best: list[0], winrate: list[0] ? list[0].wr : wins / Math.max(1, done), playouts: done };
}

export const MAX_LEVEL = 20;
// 한 수의 시간 상한. 9줄은 1초, 큰 판은 2초 안에 두도록 여유를 뺀 값이다.
const timeLimit = (size) => (size === 9 ? 850 : 1700);
export function levelParams(level, size) {
  const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return {
    playouts: Math.round(20 * (size === 9 ? 1.48 : 1.53) ** (L - 1)),
    // 낮은 레벨은 가끔 엉뚱한 수를 둔다
    blunder: Math.max(0, 0.42 - 0.06 * (L - 1)),
    temperature: L <= 8 ? 1 - (L - 1) / 8 : 0,
  };
}

/** AI의 한 수. {move, winrate, reason} — reason은 'book' 또는 대책 이름. */
export function chooseMove(game, { level = 5, plan = null, book = null, maxMs = timeLimit(game.size) } = {}) {
  const b = game.board, N = b.N, sign = b.turn === 1 ? 1 : -1;
  const foePassed = b.moveNo > 0 && b.passes > 0;

  if (book) {
    const { key, t } = canonical(b), e = book[key];
    if (e !== undefined) {
      const m = unsym(typeof e === 'number' ? e : e.m, N, t);
      if (game.legal(m)) return { move: m, winrate: null, reason: 'book' };
    }
  }
  if (b.nEmpty < N * N * 0.6 || foePassed) {
    const own = ownership(b, 250);
    let open = false, est = -KOMI;
    for (let i = 0; i < N * N; i++) est += own[i] > 0.3 ? 1 : own[i] < -0.3 ? -1 : 0;
    for (let i = 0; i < b.nEmpty && !open; i++) {
      const p = b.empties[i];
      if (Math.abs(own[b.idx(p)]) < 0.8 && !b.isEye(p, b.turn) && b.legal(p) && !b.selfAtari(p)) open = true;
    }
    const mv = game.moves, foePassedTwice = mv.length > 3 && mv[mv.length - 3] === PASS;
    if (!open || (foePassed && (est * sign > 0 || (foePassedTwice && b.nEmpty < N * N * 0.5)))) {
      return { move: PASS, winrate: est * sign > 0 ? 0.95 : 0.05, reason: null };
    }
  }
  const pr = levelParams(level, N);
  const r = search(game, { playouts: pr.playouts, plan, maxMs });
  if (!r.list.length) return { move: PASS, winrate: r.winrate, reason: null };
  let c = r.best;
  if (pr.blunder && rand() < pr.blunder) {
    const pool = r.list.filter((x) => x.move !== PASS && (b.line(x.p) > 1 || b.nEmpty < N * N * 0.5));
    if (pool.length) c = pool[rnd(pool.length)];
  } else if (pr.temperature) {
    const ws = r.list.map((x) => (x.n / r.best.n) ** (1 / (0.25 + pr.temperature * 0.6)));
    let u = rand() * ws.reduce((a, x) => a + x, 0);
    for (let i = 0; i < ws.length; i++) { u -= ws[i]; if (u <= 0) { c = r.list[i]; break; } }
  } else if (plan) {
    // 거의 비슷한 수들 중에서는 상대 기풍을 깨는 수를 고른다
    let top = -1;
    for (const x of r.list) {
      if (x.n < r.best.n * 0.5 || x.wr < r.best.wr - 0.03 || x.move === PASS) continue;
      const v = counterBonus(b, x.p, plan)?.v || 0;
      if (v > top) { top = v; c = x; }
    }
  }
  const tag = c.move === PASS ? null : counterBonus(b, c.p, plan);
  return { move: c.move, winrate: r.winrate, reason: tag && tag.v >= 0.5 ? tag.tag : null };
}

/**
 * 끝난 판을 복기해 AI가 받아야 했던 수를 정석집(book)으로 만든다.
 * AI가 졌다면 승률이 가장 크게 무너진 AI의 수는 금지하고 다른 수를 찾는다.
 */
export function review({ size, moves, ai, aiLost }, { quick = 250, deep = 2500, onProgress } = {}) {
  const wr = []; // 사람 승률, moves 앞/뒤 국면 전부
  const g = new Game(size), keep = [], bests = [];
  const depth = Math.min(moves.length, size === 9 ? 30 : 36);
  for (let t = 0; t <= moves.length; t++) {
    const aiTurn = g.turn === ai;
    const isBook = aiTurn && t < depth && moves[t] !== PASS;
    const r = search(g, { playouts: isBook ? deep : quick });
    wr.push(aiTurn ? 1 - r.winrate : r.winrate);
    bests.push(r.best ? r.best.move : PASS);
    if (isBook) keep.push({ t, best: r.best ? r.best.move : PASS });
    if (onProgress) onProgress((t + 1) / (moves.length + 1));
    if (t < moves.length) g.play(moves[t]);
  }
  let turning = null;
  if (aiLost) {
    let worst = -Infinity;
    for (const k of keep) {
      const drop = wr[Math.min(k.t + 2, wr.length - 1)] - wr[k.t];
      if (drop > worst) { worst = drop; turning = k.t; }
    }
  }
  const book = {};
  const h = new Game(size);
  for (let t = 0; t < moves.length; t++) {
    const k = keep.find((x) => x.t === t);
    if (k) {
      let m = k.best;
      if (t === turning && m === moves[t]) m = search(h, { playouts: deep, avoid: moves[t] }).best?.move ?? m;
      if (m !== PASS) { const { key, t: s } = canonical(h.board); book[key] = { m: sym(m, size, s), ply: t + 1 }; }
    }
    h.play(moves[t]);
  }
  // 사람의 가장 아픈 실수
  let slip = null;
  for (let t = 0; t < moves.length; t++) {
    if (t % 2 === (ai === 1 ? 0 : 1) || moves[t] === PASS) continue;
    const d = wr[t] - wr[t + 1];
    if (bests[t] !== moves[t] && bests[t] !== PASS && d > 0.12 && (!slip || d > slip.drop)) slip = { ply: t + 1, move: moves[t], better: bests[t], drop: d };
  }
  return { wr, book, turning: turning === null ? null : turning + 1, slip };
}
