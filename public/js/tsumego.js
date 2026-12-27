import { LEVELS } from './tsumego-data.js';

const COLS = 'ABCDEFGHJKLMNOPQRST';
export const LEVEL_NAMES = ['입문', '초급', '중급', '고급'];
export const LEVEL_NOTES = ['한 수로 끝납니다', '두 수를 내다봅니다', '세 수를 내다봅니다', '네 수 이상 내다봅니다'];
/** 'ba'(가로, 세로) -> 'B19' */
export const toName = (k) => COLS[k.charCodeAt(0) - 97] + (19 - (k.charCodeAt(1) - 97));
export const toKey = (i) => String.fromCharCode(97 + (i % 19), 97 + ((i / 19) | 0));
const split = (s) => s.match(/../g) || [];

export const PROBLEMS = LEVELS.flatMap((list, level) => list.map((p, k) => {
  const xs = split(p.b + p.w).map((m) => m.charCodeAt(0) - 97), ys = split(p.b + p.w).map((m) => m.charCodeAt(1) - 97);
  const x = Math.min(...xs) <= 2 ? 0 : Math.min(...xs) - 1; // 변의 문제는 왼쪽 여백을 잘라 낸다
  return {
    id: `ts-${split(p.b).join('')}-${split(p.w).join('')}`, problem: true, level, no: k + 1, title: `${LEVEL_NAMES[level]} ${k + 1}번`,
    size: 19, numbers: true, kill: !!p.kill, tree: p.tree, steps: [{}],
    b: split(p.b).map(toName).join(' '), w: split(p.w).map(toName).join(' '), target: split(p.t).map(toName),
    view: { x, y: 0, n: Math.max(7, Math.max(...xs) - x + 2, Math.max(...ys) + 2) },
  };
}));

/** 이 마디의 정답들 */
export const rightMoves = (node) => Object.keys(node).filter((m) => typeof node[m] !== 'string');
export const problemText = (p) => p.kill ? '흑 차례입니다. 세모 표시한 백을 잡으세요.' : '흑 차례입니다. 세모 표시한 흑을 살리세요.';
