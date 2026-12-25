// 바둑 규칙. 내부 좌표는 테두리를 두른 1차원 배열, 외부 좌표는 y*N+x (통과는 -1).
export const PASS = -1;
export const KOMI = 6.5;

export class Board {
  constructor(N) {
    this.N = N;
    const W = (this.W = N + 2);
    const S = (this.S = W * W);
    this.color = new Int8Array(S).fill(3);
    this.head = new Int16Array(S);
    this.next = new Int16Array(S);
    // 유사 활로: 개수, 합, 제곱합. cnt*sq === sum^2 이면 실제 활로가 하나(단수)다.
    this.cnt = new Int16Array(S);
    this.sum = new Int32Array(S);
    this.sq = new Int32Array(S);
    this.size = new Int16Array(S);
    this.empties = new Int16Array(N * N);
    this.pos = new Int16Array(S);
    this.nEmpty = 0;
    this.nb = [1, -1, W, -W];
    this.dg = [W + 1, W - 1, -W + 1, -W - 1];
    this.mark = new Int32Array(S);
    this.stamp = 0;
    this.turn = 1;
    this.ko = 0;
    this.last = 0;
    this.moveNo = 0;
    this.passes = 0;
    this.caps = [0, 0, 0];
    for (let i = 0; i < N * N; i++) {
      const p = this.pt(i);
      this.color[p] = 0;
      this.pos[p] = this.nEmpty;
      this.empties[this.nEmpty++] = p;
    }
  }
  pt(i) { return (((i / this.N) | 0) + 1) * this.W + (i % this.N) + 1; }
  idx(p) { return (((p / this.W) | 0) - 1) * this.N + (p % this.W) - 1; }
  line(p) {
    const x = p % this.W, y = (p / this.W) | 0, N = this.N;
    return Math.min(x, y, N + 1 - x, N + 1 - y);
  }
  copyFrom(b) {
    this.color.set(b.color); this.head.set(b.head); this.next.set(b.next);
    this.cnt.set(b.cnt); this.sum.set(b.sum); this.sq.set(b.sq); this.size.set(b.size);
    this.empties.set(b.empties); this.pos.set(b.pos);
    this.nEmpty = b.nEmpty; this.turn = b.turn; this.ko = b.ko; this.last = b.last;
    this.moveNo = b.moveNo; this.passes = b.passes;
    this.caps[1] = b.caps[1]; this.caps[2] = b.caps[2];
    return this;
  }
  clone() { return new Board(this.N).copyFrom(this); }

  atariLib(h) {
    const c = this.cnt[h], s = this.sum[h];
    return c > 0 && c * this.sq[h] === s * s ? s / c : 0;
  }
  legal(p) {
    if (this.color[p] !== 0 || p === this.ko) return false;
    const c = this.turn;
    for (let k = 0; k < 4; k++) {
      const q = p + this.nb[k], qc = this.color[q];
      if (qc === 0) return true;
      if (qc === 3) continue;
      if ((this.atariLib(this.head[q]) !== 0) !== (qc === c)) return true;
    }
    return false;
  }
  isEye(p, c) {
    const col = this.color;
    for (let k = 0; k < 4; k++) {
      const q = col[p + this.nb[k]];
      if (q !== c && q !== 3) return false;
    }
    let bad = 0, edge = 0;
    for (let k = 0; k < 4; k++) {
      const q = col[p + this.dg[k]];
      if (q === 3) edge = 1; else if (q === 3 - c) bad++;
    }
    return bad + edge < 2;
  }
  // 그룹의 실제 활로 목록 (limit개까지)
  libs(p, limit, out = []) {
    out.length = 0;
    const st = ++this.stamp, h = this.head[p];
    let s = h;
    do {
      for (let k = 0; k < 4; k++) {
        const q = s + this.nb[k];
        if (this.color[q] === 0 && this.mark[q] !== st) {
          this.mark[q] = st;
          out.push(q);
          if (out.length >= limit) return out;
        }
      }
      s = this.next[s];
    } while (s !== h);
    return out;
  }
  // p에 두면 자기 돌이 단수에 몰리는가. 몰리면 그 돌 수를, 아니면 0을 돌려준다.
  selfAtari(p) {
    const col = this.color, c = this.turn;
    let empty = 0;
    for (let k = 0; k < 4; k++) if (col[p + this.nb[k]] === 0) empty++;
    if (empty >= 2) return 0;
    const st = ++this.stamp;
    this.mark[p] = st;
    let n = 0, stones = 1;
    for (let k = 0; k < 4; k++) {
      const q = p + this.nb[k];
      if (col[q] === 0) { if (this.mark[q] !== st) { this.mark[q] = st; n++; } }
      else if (col[q] === 3 - c && this.atariLib(this.head[q])) return 0;
      else if (col[q] === c && this.mark[this.head[q]] !== st) {
        const h = this.head[q];
        this.mark[h] = st;
        stones += this.size[h];
        let s = h;
        do {
          for (let j = 0; j < 4; j++) {
            const r = s + this.nb[j];
            if (col[r] === 0 && this.mark[r] !== st) { this.mark[r] = st; n++; }
          }
          if (n >= 2) return 0;
          s = this.next[s];
        } while (s !== h);
      }
    }
    return n >= 2 ? 0 : stones;
  }
  play(p) {
    const { color, head, next, cnt, sum, sq, size, nb } = this;
    const c = this.turn, o = 3 - c;
    this.ko = 0;
    this.turn = o;
    this.moveNo++;
    this.last = p;
    if (p === 0) { this.passes++; return 0; }
    this.passes = 0;
    const e = this.pos[p], t = this.empties[--this.nEmpty];
    this.empties[e] = t; this.pos[t] = e;
    color[p] = c; head[p] = p; next[p] = p; size[p] = 1;
    cnt[p] = 0; sum[p] = 0; sq[p] = 0;
    for (let k = 0; k < 4; k++) {
      const q = p + nb[k], qc = color[q];
      if (qc === 0) { cnt[p]++; sum[p] += q; sq[p] += q * q; }
      else if (qc !== 3) { const h = head[q]; cnt[h]--; sum[h] -= p; sq[h] -= p * p; }
    }
    for (let k = 0; k < 4; k++) {
      const q = p + nb[k];
      if (color[q] !== c) continue;
      let a = head[p], b = head[q];
      if (a === b) continue;
      if (size[a] < size[b]) { const x = a; a = b; b = x; }
      cnt[a] += cnt[b]; sum[a] += sum[b]; sq[a] += sq[b]; size[a] += size[b];
      let s = b;
      do { head[s] = a; s = next[s]; } while (s !== b);
      const x = next[a]; next[a] = next[b]; next[b] = x;
    }
    let taken = 0, koPt = 0;
    for (let k = 0; k < 4; k++) {
      const q = p + nb[k];
      if (color[q] === o && cnt[head[q]] === 0) { taken += size[head[q]]; koPt = q; this.remove(head[q]); }
    }
    this.caps[c] += taken;
    const h = head[p];
    if (taken === 1 && size[h] === 1 && cnt[h] === 1) this.ko = koPt;
    return taken;
  }
  remove(h) {
    const { color, next, nb, head, cnt, sum, sq } = this;
    let s = h;
    do {
      color[s] = 0;
      this.pos[s] = this.nEmpty; this.empties[this.nEmpty++] = s;
      s = next[s];
    } while (s !== h);
    do {
      for (let k = 0; k < 4; k++) {
        const q = s + nb[k], qc = color[q];
        if (qc === 1 || qc === 2) { const g = head[q]; cnt[g]++; sum[g] += s; sq[g] += s * s; }
      }
      s = next[s];
    } while (s !== h);
  }
  key() {
    let s = '';
    for (let i = 0; i < this.N * this.N; i++) s += this.color[this.pt(i)];
    return s;
  }
}

// 실제 대국 진행: 동형반복(슈퍼패) 검사를 포함한다.
export class Game {
  constructor(size, moves = []) {
    this.size = size;
    this.moves = [];
    this.board = new Board(size);
    this.seen = new Set([this.board.key()]);
    for (const m of moves) if (!this.play(m)) throw new Error('잘못된 기보: ' + m);
  }
  get turn() { return this.board.turn; }
  after(m) {
    if (m === PASS) return this.board.clone();
    const p = this.board.pt(m);
    if (!this.board.legal(p)) return null;
    const b = this.board.clone();
    b.play(p);
    return this.seen.has(b.key()) ? null : b;
  }
  legal(m) { return !!this.after(m); }
  play(m) {
    if (m === PASS) { this.board.play(0); this.moves.push(m); return true; }
    const b = this.after(m);
    if (!b) return false;
    this.board = b;
    this.seen.add(b.key());
    this.moves.push(m);
    return true;
  }
}

export function chain(board, i) {
  const h = board.head[board.pt(i)], out = [];
  let s = h;
  do { out.push(board.idx(s)); s = board.next[s]; } while (s !== h);
  return out;
}

// 중국식(면적) 계가. dead는 죽은 돌 좌표 집합.
export function areaScore(board, dead = new Set()) {
  const N = board.N, col = [];
  for (let i = 0; i < N * N; i++) col.push(dead.has(i) ? 0 : board.color[board.pt(i)]);
  const owner = col.slice(), seen = new Set();
  for (let i = 0; i < N * N; i++) {
    if (col[i] || seen.has(i)) continue;
    const region = [i];
    let touch = 0;
    seen.add(i);
    for (let k = 0; k < region.length; k++) {
      const q = region[k], x = q % N;
      for (const r of [x ? q - 1 : -1, x < N - 1 ? q + 1 : -1, q - N, q + N]) {
        if (r < 0 || r >= N * N) continue;
        if (col[r]) touch |= col[r];
        else if (!seen.has(r)) { seen.add(r); region.push(r); }
      }
    }
    for (const q of region) owner[q] = touch === 3 ? 0 : touch;
  }
  const black = owner.filter((o) => o === 1).length;
  const white = owner.filter((o) => o === 2).length + KOMI;
  return { black, white, diff: black - white, owner };
}

// 8방향 대칭
export function sym(i, N, t) {
  let x = i % N, y = (i / N) | 0;
  if (t & 1) x = N - 1 - x;
  if (t & 2) y = N - 1 - y;
  if (t & 4) [x, y] = [y, x];
  return y * N + x;
}
export function unsym(i, N, t) {
  let x = i % N, y = (i / N) | 0;
  if (t & 4) [x, y] = [y, x];
  if (t & 1) x = N - 1 - x;
  if (t & 2) y = N - 1 - y;
  return y * N + x;
}
// 대칭인 국면을 같은 국면으로 묶는 열쇠와 그때 쓴 변환
export function canonical(board) {
  const N = board.N, src = board.key();
  let best = null, bt = 0;
  for (let t = 0; t < 8; t++) {
    const a = new Array(N * N);
    for (let i = 0; i < N * N; i++) a[sym(i, N, t)] = src[i];
    const s = a.join('');
    if (best === null || s < best) { best = s; bt = t; }
  }
  return { key: N + ':' + board.turn + ':' + best, t: bt };
}
