import { Game, PASS } from './board.js';
import { MAX_LEVEL } from './mcts.js';

export const freshRecord = () => ({ rating: 3, wins: 0, losses: 0, streak: 0, history: [], last: null, plan: null, book: {} });
export const levelOf = (rec) => Math.max(1, Math.min(MAX_LEVEL, Math.floor(rec.rating)));

/** 결과로 레벨을 옮긴다. 연승할수록 크게 오르고, 첫 패배는 조금만 내린다. */
export function applyResult(rec, { won, undos = 0 }) {
  const before = levelOf(rec);
  const streak = won ? Math.max(1, rec.streak + 1) : Math.min(-1, rec.streak - 1);
  const played = rec.wins + rec.losses;
  let step = won ? Math.min(3, 1 + (streak - 1) * 0.5) : -Math.min(1.5, 0.5 * -streak);
  if (played < 4) step *= 1.5; // 처음 몇 판은 빠르게 실력을 찾는다
  if (won && undos) step *= 0.5;
  const rating = Math.max(1, Math.min(MAX_LEVEL, rec.rating + step));
  const next = { ...rec, rating, streak, wins: rec.wins + (won ? 1 : 0), losses: rec.losses + (won ? 0 : 1) };
  next.history = [...rec.history, { won, level: before }].slice(-30);
  return next;
}

/** 지난 판 기보에서 사람의 기풍을 읽고 대책을 세운다. */
export function analyze({ size, moves, human }) {
  const g = new Game(size), opening = [];
  let mine = 0, contact = 0, lineSum = 0, lineN = 0, lost = 0, took = 0, ignored = 0;
  const openN = { 9: 6, 13: 9, 19: 12 }[size];
  for (const m of moves) {
    const b = g.board;
    if (g.turn === human && m !== PASS) {
      const p = b.pt(m);
      mine++;
      if (opening.length < openN) { opening.push(m); lineSum += b.line(p); lineN++; }
      if (b.nb.some((d) => b.color[p + d] === 3 - human)) contact++;
    }
    const before = [b.caps[1], b.caps[2]];
    g.play(m);
    const c = [g.board.caps[1] - before[0], g.board.caps[2] - before[1]];
    took += c[human - 1];
    lost += c[2 - human];
    if (c[2 - human] >= 2) ignored++;
  }
  if (mine < 5) return null;
  const line = lineSum / lineN, contactRate = contact / mine;
  const traits = [], counters = [];
  if (line >= ({ 9: 3.6, 13: 4, 19: 3.9 }[size])) { traits.push('influence'); counters.push('undercut'); }
  else if (line <= ({ 9: 3, 13: 3.3, 19: 3.3 }[size])) { traits.push('territory'); counters.push('press'); }
  if (contactRate >= 0.5) { traits.push('fighter'); counters.push('solid'); }
  else if (contactRate <= 0.36) { traits.push('calm'); counters.push('disrupt'); }
  if (ignored >= 1 && lost >= 3) { traits.push('loose'); counters.push('punish'); }
  if (!counters.length) { traits.push('balanced'); counters.push('disrupt'); }
  return { traits, counters, steal: opening.slice(0, 3), stats: { line, contactRate, lost, took } };
}

/** 새 복기 결과를 앞에 두고, 오래된 대책은 버린다. */
export function mergeBook(old, fresh, cap = 300) {
  const out = { ...fresh };
  for (const k of Object.keys(old)) {
    if (Object.keys(out).length >= cap) break;
    if (!(k in out)) out[k] = old[k];
  }
  return out;
}
