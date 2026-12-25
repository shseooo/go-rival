import { Game } from './board.js';
import { chooseMove, deadStones, review } from './mcts.js';

onmessage = ({ data: { id, type, ...a } }) => {
  try {
    let result;
    if (type === 'move') result = chooseMove(new Game(a.size, a.moves), a);
    else if (type === 'dead') result = deadStones(new Game(a.size, a.moves).board);
    else if (type === 'review') {
      let sent = 0;
      result = review(a, { onProgress: (p) => { if (p - sent > 0.03) { sent = p; postMessage({ id, progress: p }); } } });
    }
    postMessage({ id, result });
  } catch (e) {
    postMessage({ id, error: String(e && e.message || e) });
  }
};
