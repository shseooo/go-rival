// 레벨 간 실력 차 확인: node test/selfplay.js 강한레벨 약한레벨 판수
import { Game, PASS, areaScore } from '../public/js/board.js';
import { chooseMove, deadStones } from '../public/js/mcts.js';
const [hi, lo, n, size = 9] = process.argv.slice(2).map(Number);
let w = 0, len = 0, t = 0, k = 0;
for (let i = 0; i < n; i++) {
  const g = new Game(size), hiCol = 1 + (i % 2);
  let ps = 0;
  while (ps < 2 && g.moves.length < size * size * 2.5) {
    const L = g.turn === hiCol ? hi : lo, t0 = Date.now();
    const { move } = chooseMove(g, { level: L });
    if (L === hi) { t += Date.now() - t0; k++; }
    ps = move === PASS ? ps + 1 : 0;
    g.play(move);
  }
  const d = areaScore(g.board, new Set(deadStones(g.board))).diff;
  if (d > 0 === (hiCol === 1)) w++;
  len += g.moves.length;
}
console.log(`L${hi} vs L${lo} (${size}x${size}): ${w}/${n} 승, 평균 ${(len / n) | 0}수, L${hi} 수당 ${(t / k) | 0}ms`);
