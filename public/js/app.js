import { Game, PASS, areaScore, chain } from './board.js';
import { analyze, applyResult, freshRecord, levelOf, mergeBook } from './profile.js';
import { MAX_LEVEL } from './mcts.js';
import { TERMS, linkTerms, termSvg } from './terms.js';
import { LEVEL_NAMES, LEVEL_NOTES, PROBLEMS, problemText, rightMoves, toKey, toName } from './tsumego.js';
import { BASICS, JOSEKI, at, setup, put } from './lessons.js';

const $ = (id) => document.getElementById(id);
const KEY = 'baduk-rival-v1';
const COLS = 'ABCDEFGHJKLMNOPQRST';
const COLOR = { 1: '흑', 2: '백' };

const TRAIT = {
  territory: ['귀와 변을 낮게 지키며 집을 챙겼습니다', '위에서 눌러 집이 커지지 못하게 합니다'],
  influence: ['중앙을 높게 차지해 세력을 쌓았습니다', '낮게 파고들어 세력 밑의 집을 지웁니다'],
  fighter: ['돌을 바짝 붙여 싸움을 걸었습니다', '끊길 곳을 먼저 이어 두고 무리수를 기다립니다'],
  calm: ['부딪치지 않고 조용히 집을 지었습니다', '붙이고 끊어서 싸움으로 끌어냅니다'],
  loose: ['단수에 몰린 돌을 자주 잡혔습니다', '활로가 둘 남은 돌부터 노립니다'],
  balanced: ['공격과 수비를 고르게 섞었습니다', '먼저 붙여 균형을 흔듭니다'],
};
const SAY = {
  book: '지난 판을 복기하며 찾아 둔 수입니다. 같은 길로는 가지 않습니다.',
  steal: '지난 판에 즐겨 두신 자리라 먼저 차지했습니다.',
  press: '낮게 집을 짓지 못하도록 위에서 눌렀습니다.',
  undercut: '세력이 집이 되기 전에 밑으로 파고들었습니다.',
  solid: '싸움에 대비해 약한 곳을 이어 두었습니다.',
  disrupt: '조용히 집을 짓지 못하게 부딪쳤습니다.',
  punish: '활로가 줄어든 돌을 노렸습니다.',
};

// ---- 저장 ----
let store = { size: 9, color: 1, rec: { 9: freshRecord(), 13: freshRecord(), 19: freshRecord() }, game: null };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && s.rec && s.rec[9] && s.rec[13]) store = { ...s, rec: { ...store.rec, ...s.rec } };
} catch { /* 저장본이 깨졌으면 새로 시작 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 저장 불가 환경 */ } };
const rec = (size = store.size) => store.rec[size];

// ---- 엔진 (별도 스레드) ----
function engine() {
  const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const wait = new Map();
  let id = 0;
  w.onmessage = ({ data }) => {
    const j = wait.get(data.id);
    if (!j) return;
    if ('progress' in data) return j.onProgress?.(data.progress);
    wait.delete(data.id);
    data.error ? j.no(new Error(data.error)) : j.ok(data.result);
  };
  w.onerror = (e) => { for (const j of wait.values()) j.no(new Error(e.message || '엔진 오류')); wait.clear(); };
  return (type, args, onProgress) => new Promise((ok, no) => { wait.set(++id, { ok, no, onProgress }); w.postMessage({ id, type, ...args }); });
}
const play = engine(), study = engine();

// ---- 상태 ----
let phase = 'idle'; // idle | play | score | over | learn
let tab = 'play', learn = null, glossary = false;
let game = new Game(store.size), human = store.color, thinking = false, token = 0;
let undos = 0, lowTurns = 0, dead = new Set(), talk = '', status = '', result = null, reviewing = null;
let ghost = null; // 터치에서 확정을 기다리는 자리
let cursor = null, showHint = false;
const ai = () => 3 - human;

const persist = () => {
  store.game = phase === 'play' || phase === 'score' ? { size: game.size, moves: game.moves, human, undos, level: curLevel, talk, lowTurns, dead: phase === 'score' && !thinking ? [...dead] : null } : null;
  save();
};
let curLevel = levelOf(rec());

// ---- 보던 화면 기억 (스크롤마다 쓰므로 기보와 따로 저장한다) ----
const VIEW = 'baduk-rival-view';
let viewReady = false, scrollTimer = 0, comeBack = null; // comeBack: 용어 사전을 열기 전에 하던 과정
const lessonAt = () => learn && { id: learn.l.id, step: learn.step, clear: learn.clear, ans: learn.ans, path: learn.path };
function saveView() {
  if (!viewReady) return;
  try { localStorage.setItem(VIEW, JSON.stringify({ tab, glossary, lesson: lessonAt(), comeBack, over: phase === 'over', y: Math.round(scrollY) })); } catch { /* 저장 불가 환경 */ }
}
addEventListener('scroll', () => { clearTimeout(scrollTimer); scrollTimer = setTimeout(saveView, 150); }, { passive: true });
addEventListener('pagehide', saveView);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveView(); });
/** 과정을 처음부터 다시 놓아 하던 단계까지 되돌린다. */
function resumeLesson({ id, step, clear, ans, path }) {
  const key = Object.keys(COURSE).find((k) => COURSE[k][2].some((l) => l.id === id)), l = key && COURSE[key][2].find((x) => x.id === id);
  if (!l || !l.steps[step]) return false;
  if (l.problem) {
    tab = key; glossary = false; comeBack = null; startProblem(l);
    for (const m of path || []) tryMove(m, true);
    return true;
  }
  if (clear && l.steps[step].auto) { step++; clear = false; }
  token++; tab = key; glossary = false; phase = 'learn'; human = 1; thinking = false; showHint = false; cursor = null; talk = ''; comeBack = null;
  learn = { l, step: 0, nums: new Map(), n: 0 };
  for (let k = 0; k <= step; k++) {
    const s = l.steps[k];
    learn.step = k; loadStep();
    if (!s.play || (k === step && !clear)) continue;
    learn.ans = k === step && words(s.play).includes(ans) ? ans : words(s.play)[0];
    lay(learn.ans, 1);
    if (s.post) lay(s.post, 2);
    learn.clear = true; learn.msg = s.ok || '좋습니다.';
  }
  return true;
}
function restoreView() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(VIEW)); } catch { /* 깨진 기록은 버린다 */ }
  if (!v) return 0;
  if (phase !== 'idle') return v.y || 0; // 두던 판이 먼저다
  if (v.over && store.over) {
    const o = store.over;
    game = new Game(o.size, o.moves); human = o.human; result = o.result; status = result.how; phase = 'over';
  } else if (v.glossary && COURSE[v.tab]) { tab = v.tab; openTerms(v.comeBack); }
  else if (v.lesson) { if (!resumeLesson(v.lesson)) return 0; }
  else if (COURSE[v.tab]) tab = v.tab;
  return v.y || 0;
}

function begin() {
  token++;
  game = new Game(store.size); human = store.color; curLevel = levelOf(rec());
  phase = 'play'; thinking = false; undos = 0; lowTurns = 0; dead = new Set(); talk = ''; result = null; showHint = false; cursor = null;
  status = '';
  persist(); next();
  if (innerWidth <= 820) $('boardWrap').scrollIntoView({ block: 'center' });
}
async function next() {
  ghost = null;
  if (phase !== 'play') return draw();
  if (game.board.passes >= 2) return toScore();
  if (game.turn === human) { thinking = false; status = game.board.passes ? 'AI가 통과했습니다. 더 둘 곳이 없으면 통과하세요.' : `내 차례입니다 (${COLOR[human]})`; return draw(); }
  thinking = true; status = 'AI가 생각하고 있습니다'; draw();
  const t = ++token, t0 = performance.now();
  const r = rec(game.size);
  let a;
  try {
    a = await play('move', { size: game.size, moves: game.moves, level: curLevel, plan: r.plan ? { ai: ai(), counters: r.plan.counters, steal: r.plan.steal } : null, book: r.book });
  } catch {
    if (t === token) { thinking = false; status = 'AI가 멈췄습니다. 새로고침하면 이 판을 이어서 둘 수 있습니다.'; draw(); }
    return;
  }
  const gap = 350 - (performance.now() - t0);
  if (gap > 0) await new Promise((ok) => setTimeout(ok, gap));
  if (t !== token) return;
  thinking = false;
  if (a.winrate !== null) lowTurns = a.winrate < 0.06 ? lowTurns + 1 : 0;
  if (lowTurns >= 3 && a.move !== PASS && game.moves.length > game.size ** 2 * 0.35) return finish({ won: true, how: 'AI가 돌을 거두었습니다' });
  game.play(a.move);
  talk = a.reason ? SAY[a.reason] : '';
  persist(); next();
}
// ---- 배우기 ----
function showTerm(id) {
  const t = TERMS.find((x) => x.id === id);
  $('termName').textContent = t.term; $('termBody').innerHTML = `${termSvg(t)}<p>${t.def}</p>`;
  $('termBox').showModal();
}
function say(el, text) {
  // 화면 낭독기가 같은 문장을 되풀이하지 않도록 바뀔 때만 다시 쓴다
  if (el.textContent === text && el.querySelector('.term')) return;
  el.replaceChildren(...linkTerms(text).map((p) => {
    if (!p.id) return document.createTextNode(p.text);
    const e = btn(p.text, () => showTerm(p.id), 'term');
    e.setAttribute('aria-label', `${p.text}, 용어 설명 보기`);
    return e;
  }));
}
function openTerms(from) {
  const back = tab, lesson = from || lessonAt();
  const leave = () => { if (!lesson || !resumeLesson(lesson)) return setTab(back); draw(); scrollTo({ top: 0 }); };
  const label = lesson ? '하던 과정으로' : '목록으로';
  setTab(tab); glossary = true; comeBack = lesson;
  $('terms').innerHTML = '<h2>바둑 용어</h2><p>정석 설명에 나오는 말들입니다. 테두리 있는 돌이 설명하는 수입니다.</p>'
    + TERMS.map((t) => `${t.group ? `<h3>${t.group}</h3>` : ''}<article>${termSvg(t)}<div><b>${t.term}</b><p>${t.def}</p></div></article>`).join('');
  $('terms').prepend(btn(label, leave));
  $('terms').append(btn(label, leave));
  draw(); scrollTo({ top: 0 });
}
const COURSE = {
  basics: ['바둑 기초', '한 수씩 직접 두며 규칙부터 익힙니다. 처음이라면 위에서부터 차례로 하세요.', BASICS],
  joseki: ['귀의 정석', '정석은 귀에서 양쪽이 손해 없이 두는 정해진 수순입니다. 흑이 되어 한 수씩 따라 두세요. 설명에서 밑줄 친 말을 누르면 그림과 뜻이 나옵니다.', JOSEKI],
  tsumego: ['사활 문제', '돌이 사느냐 죽느냐를 읽는 연습입니다. 흑으로 두어 백을 잡거나 흑을 살리세요. 백은 가장 끈질긴 수로 받습니다.', PROBLEMS],
};
const words = (s) => (s ? s.split(' ') : []);
const taught = () => (store.done ||= {});
function setTab(t) {
  token++; tab = t; learn = null; glossary = false; comeBack = null; phase = 'idle'; showHint = false; thinking = false; cursor = null; talk = '';
  human = store.color; game = new Game(store.size); draw();
}
// ---- 사활 ----
function startProblem(l) {
  token++; phase = 'learn'; showHint = false; cursor = null; talk = ''; human = 1; thinking = false;
  learn = { l, step: 0, nums: new Map(), n: 0, path: [], node: l.tree, last: null, msg: problemText(l), board: setup(19, l.b, l.w), hint: false, clear: false, bad: false, wait: false, failed: false, undo: null };
  game = { size: 19, board: learn.board, moves: [], turn: 1 };
}
/** 흑의 수를 두고 백이 받는다. now: 기다리지 않고 바로 (다시 열었을 때) */
function tryMove(m, now = false) {
  const L = learn, v = L.node[m], l = L.l;
  if (v === undefined) return;
  const t = ++token;
  L.undo = { board: L.board.clone(), nums: new Map(L.nums), n: L.n, last: L.last, msg: L.msg };
  L.path.push(m); L.hint = L.bad = false;
  lay(toName(m), 1);
  const later = (fn) => {
    if (now) return fn();
    L.wait = true; draw();
    setTimeout(() => { if (t === token) { L.wait = false; fn(); draw(); } }, 600);
  };
  const white = (k) => {
    L.board.turn = 2;
    if (k && L.board.legal(L.board.pt(at(toName(k), 19)))) lay(toName(k), 2);
    L.board.turn = 1;
  };
  if (v === 1) {
    L.clear = true; markDone();
    L.msg = l.kill ? '정답입니다. 백은 어떻게 두어도 살 수 없습니다.' : '정답입니다. 백이 어떻게 두어도 흑은 삽니다.';
    if (!now) draw();
  } else if (typeof v === 'string') {
    L.failed = true;
    later(() => {
      const reply = v.replace('?', '');
      white(reply); L.bad = true;
      L.msg = (v.endsWith('?') ? `이 수는 패가 됩니다. 패 없이 ${l.kill ? '잡는' : '사는'} 수가 있습니다.`
        : `${reply ? `백 ${L.n}의 응수로` : '백이 다른 곳에 두어도'} ${l.kill ? '백이 삽니다.' : '흑이 잡힙니다.'}`) + ' 무르고 다시 찾아보세요.';
    });
  } else later(() => {
    white(v[0]); L.node = v[1];
    L.msg = l.kill ? '좋은 수입니다. 백이 버팁니다. 끝까지 잡으세요.' : '좋은 수입니다. 백이 계속 노립니다. 끝까지 살리세요.';
  });
}
function takeBack() {
  const L = learn, u = L.undo;
  token++; L.path.pop();
  Object.assign(L, u, { failed: false, bad: false, wait: false, undo: null });
  game.board = L.board; L.board.turn = 1;
  draw();
}
function tapProblem(i) {
  const L = learn, b = L.board, m = toKey(i);
  if (L.clear || L.wait || L.failed || b.color[b.pt(i)]) return;
  const legal = b.legal(b.pt(i));
  if (legal && L.node[m] !== undefined) return tryMove(m);
  L.msg = legal ? '벽 바깥입니다. 둘러싸인 안쪽에서 수를 찾으세요.' : '여기는 둘 수 없는 자리입니다.';
  draw();
}
function openLesson(l) {
  if (l.problem) { startProblem(l); draw(); if (innerWidth <= 820) scrollTo({ top: 0 }); return; }
  token++; phase = 'learn'; showHint = false; cursor = null; talk = ''; human = 1; thinking = false;
  learn = { l, step: 0, nums: new Map(), n: 0 };
  loadStep(); draw();
  if (innerWidth <= 820) scrollTo({ top: 0 });
}
function lay(m, color) {
  put(learn.board, m, color);
  const i = at(m, learn.l.size);
  learn.nums.set(i, ++learn.n); learn.last = i;
}
function loadStep() {
  const L = learn, s = L.l.steps[L.step];
  if (s.b !== undefined) { L.board = setup(L.l.size, s.b, s.w); L.nums.clear(); L.n = 0; L.last = null; }
  for (const m of words(s.pre)) lay(m, 2);
  L.board.turn = 1;
  Object.assign(L, { misses: 0, hint: false, clear: !s.play, bad: false, msg: s.text });
  game = { size: L.l.size, board: L.board, moves: [], turn: 1 };
  if (!s.play && L.step === L.l.steps.length - 1) markDone();
}
function markDone() { taught()[learn.l.id] = true; save(); }
function stepOn() { learn.step++; loadStep(); draw(); }
function answer(i) {
  if (learn.l.problem) return tapProblem(i);
  const L = learn, s = L.l.steps[L.step], b = L.board;
  if (L.clear || b.color[b.pt(i)]) return;
  if (!words(s.play).some((m) => at(m, L.l.size) === i)) {
    L.misses++; L.bad = true;
    if (L.misses >= 2) L.hint = true;
    L.msg = !b.legal(b.pt(i)) ? '여기는 둘 수 없는 자리입니다.' : (s.no || '그 수로는 안 됩니다. 다시 찾아보세요.') + (L.hint ? ' 동그라미로 표시한 곳에 두세요.' : '');
    return draw();
  }
  L.ans = words(s.play).find((m) => at(m, L.l.size) === i);
  lay(L.ans, 1);
  L.clear = true; L.hint = L.bad = false; L.msg = s.ok || '좋습니다.';
  const t = ++token, last = L.step === L.l.steps.length - 1;
  if (last) markDone();
  draw();
  if (s.auto) setTimeout(() => { if (t === token) stepOn(); }, 600);
  else if (s.post) setTimeout(() => { if (t === token) { lay(s.post, 2); draw(); } }, 700);
}
function drawCourse() {
  const c = COURSE[tab];
  $('terms').hidden = !glossary;
  $('course').hidden = !c || glossary || phase === 'play' || phase === 'score';
  if (!c) return;
  $('courseTitle').textContent = c[0]; $('courseIntro').textContent = c[1]; $('courseIntro').hidden = !!learn;
  $('toTerms').hidden = tab === 'tsumego';
  $('toTerms').textContent = tab === 'joseki' ? '모르는 용어 찾아보기' : '바둑 용어 그림 사전';
  if (tab === 'tsumego') {
    $('lessons').replaceChildren(...LEVEL_NAMES.flatMap((lv, k) => {
      const list = PROBLEMS.filter((p) => p.level === k), h = document.createElement('li'), li = document.createElement('li'), n = document.createElement('span');
      h.className = 'group'; h.textContent = lv; h.append(n);
      n.textContent = `${LEVEL_NOTES[k]}. ${list.filter((p) => taught()[p.id]).length}/${list.length} 해결`;
      li.className = 'grid';
      li.append(...list.map((p) => {
        const ok = taught()[p.id], e = btn(p.no, () => openLesson(p), ok ? 'done' : '');
        e.setAttribute('aria-label', p.title + (ok ? ', 해결함' : ''));
        if (learn && learn.l === p) e.setAttribute('aria-current', 'true');
        return e;
      }));
      return [h, li];
    }));
    return;
  }
  let group = '';
  $('lessons').replaceChildren(...c[2].flatMap((l) => {
    const li = document.createElement('li'), e = btn(l.title, () => openLesson(l));
    if (learn && learn.l === l) e.setAttribute('aria-current', 'true');
    if (taught()[l.id]) { const s = document.createElement('small'); s.textContent = '배움'; e.append(s); }
    li.append(e);
    if (!l.group || l.group === group) return li;
    const h = document.createElement('li');
    h.className = 'group'; h.textContent = group = l.group;
    return [h, li];
  }));
}
function learnActions(act) {
  const L = learn, s = L.l.steps[L.step], all = COURSE[tab][2], nextL = all[all.indexOf(L.l) + 1];
  if (L.l.problem) {
    if (L.clear) act.append(nextL ? btn('다음 문제', () => openLesson(nextL), 'primary') : btn('대국하러 가기', () => setTab('play'), 'primary'));
    else if (L.failed) act.append(btn('무르기', takeBack, 'primary', L.wait));
    else act.append(btn('힌트', () => { L.hint = true; draw(); }, '', L.hint || L.wait));
    act.append(btn('처음부터', () => openLesson(L.l)), btn('목록', () => setTab(tab)));
    return;
  }
  if (!L.clear) act.append(btn('힌트', () => { L.hint = true; draw(); }, '', L.hint));
  else if (L.step < L.l.steps.length - 1) { if (!s.auto) act.append(btn('다음', () => { token++; if (s.post && L.last !== at(s.post, L.l.size)) lay(s.post, 2); stepOn(); }, 'primary')); }
  else act.append(nextL ? btn('다음 과정', () => openLesson(nextL), 'primary') : btn(tab === 'basics' ? '정석 배우기' : '대국하러 가기', () => setTab(tab === 'basics' ? 'joseki' : 'play'), 'primary'));
  act.append(btn('처음부터', () => openLesson(L.l)), btn('목록', () => setTab(tab)));
}

function tap(i) {
  if (phase === 'learn') return answer(i);
  if (phase === 'score') {
    if (!game.board.color[game.board.pt(i)]) return;
    const c = chain(game.board, i), on = dead.has(i);
    for (const q of c) on ? dead.delete(q) : dead.add(q);
    persist();
    return draw();
  }
  if (phase !== 'play' || thinking || game.turn !== human) return;
  if (touch && game.size > 9 && ghost !== i && game.legal(i)) {
    // 칸이 좁은 판은 한 번 눌러 자리를 보고, 한 번 더 눌러 둔다
    ghost = i; status = `${name(i, game.size)}. 한 번 더 누르면 둡니다.`;
    return draw();
  }
  ghost = null;
  if (!game.play(i)) {
    if (!game.board.color[game.board.pt(i)]) { status = '여기는 둘 수 없습니다. 패이거나 활로가 없는 자리입니다.'; draw(); }
    return;
  }
  persist(); next();
}
function pass() { if (phase === 'play' && !thinking && game.turn === human) { game.play(PASS); persist(); next(); } }
function undo() {
  const myPlies = game.moves.filter((_, i) => i % 2 === human - 1).length;
  if (phase !== 'play' || thinking || !myPlies) return;
  game = new Game(game.size, game.moves.slice(0, -2));
  undos++; lowTurns = 0; talk = '';
  persist(); next();
}
async function toScore() {
  phase = 'score'; status = '죽은 돌을 가리고 있습니다'; thinking = true; persist(); draw();
  const t = ++token;
  let d = [];
  try { d = await play('dead', { size: game.size, moves: game.moves }); } catch { /* 직접 표시할 수 있다 */ }
  if (t !== token) return;
  dead = new Set(d); thinking = false; persist(); draw();
}
function resume() {
  // 계가에서 돌아오면 양쪽 통과를 물리고 내 차례부터 잇는다
  token++;
  let mv = game.moves.slice(0, -2);
  if (mv.length % 2 !== human - 1) mv = game.moves.slice(0, -1);
  game = new Game(game.size, mv);
  phase = 'play'; dead = new Set(); persist(); next();
}
function finish(r) {
  token++; thinking = false; phase = 'over'; result = r; talk = '';
  const size = game.size, before = levelOf(rec(size)), moves = [...game.moves];
  let n = applyResult(rec(size), { won: r.won, undos });
  const plan = analyze({ size, moves, human });
  if (plan) n.plan = plan;
  if (moves.length >= 8) n.last = { moves, human, won: r.won, reviewed: false };
  store.rec[size] = n;
  result.from = before; result.to = levelOf(n);
  status = r.how;
  store.over = { size, moves, human, result };
  persist(); draw();
  runReview(size);
}
async function runReview(size) {
  const last = rec(size).last;
  if (!last || last.reviewed || reviewing) return;
  reviewing = { size, p: 0 }; draw();
  try {
    const v = await study('review', { size, moves: last.moves, ai: 3 - last.human, aiLost: last.won }, (p) => { reviewing.p = p; const e = $('prog'); if (e) e.textContent = Math.round(p * 100) + '%'; });
    const n = rec(size);
    n.book = mergeBook(n.book, v.book);
    if (n.last === last) { last.reviewed = true; last.view = { wr: v.wr, turning: v.turning, slip: v.slip, prepared: Object.keys(v.book).length }; }
    save();
  } catch { /* 다음 접속 때 다시 복기한다 */ reviewing = null; draw(); return; }
  reviewing = null; draw();
  if (rec(size).last !== last) runReview(size);
}

// ---- 그리기 ----
const STAR = { 9: [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]], 13: [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]], 19: [3, 9, 15].flatMap((y) => [3, 9, 15].map((x) => [x, y])) };
const name = (i, N) => COLS[i % N] + (N - ((i / N) | 0));
const MARGIN = 0.85;
// 화면에 보이는 정사각 영역. 정석은 19줄 판의 왼쪽 아래 귀만 보여준다.
function area() {
  if (phase === 'learn' && learn.l.view) return { ...learn.l.view, v: learn.l.view.n - 1 + 2 * MARGIN };
  const n = (phase === 'learn' && learn.l.corner) || game.size;
  return { n, x: 0, y: game.size - n, v: n - 1 + 2 * MARGIN };
}
function drawBoard() {
  const N = game.size, b = game.board, A = area(), svg = $('board');
  svg.setAttribute('viewBox', `${A.x - MARGIN} ${A.y - MARGIN} ${A.v} ${A.v}`);
  let s = `<defs><radialGradient id="g1" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#4c5453"/><stop offset=".5" stop-color="#1b2020"/><stop offset="1" stop-color="#0c0f0f"/></radialGradient>
  <radialGradient id="g2" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#f4f2ea"/><stop offset="1" stop-color="#cfccbf"/></radialGradient></defs>`;
  let d = '';
  for (let k = 0; k < N; k++) d += `M0 ${k}H${N - 1}M${k} 0V${N - 1}`;
  s += `<path d="${d}" stroke="#4a3511" stroke-width=".035" stroke-linecap="square" fill="none"/>`;
  for (const [x, y] of STAR[N]) s += `<circle cx="${x}" cy="${y}" r=".09" fill="#4a3511"/>`;
  const last = [...game.moves].reverse().find((m) => m !== PASS), lastPassed = game.moves[game.moves.length - 1] === PASS;
  const st = phase === 'learn' ? learn.l.steps[learn.step] : null;
  const owner = (phase === 'score' && !thinking) || (st && st.area) ? areaScore(b, dead).owner : null;
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = (i / N) | 0, c = b.color[b.pt(i)], gone = phase === 'score' && dead.has(i);
    if (c) {
      s += `<g${gone ? ' opacity=".4"' : ''}><circle cx="${x + 0.03}" cy="${y + 0.06}" r=".47" fill="#3a280a" opacity=".35"/><circle cx="${x}" cy="${y}" r=".47" fill="url(#g${c})"/></g>`;
      if (st && learn.l.numbers && learn.nums.has(i)) s += `<text x="${x}" y="${y + 0.17}" font-size=".5" font-weight="600" text-anchor="middle" fill="${c === 1 ? '#fff' : '#15191a'}">${learn.nums.get(i)}</text>`;
      else if (st && i === learn.last) s += `<circle cx="${x}" cy="${y}" r=".2" fill="none" stroke="${c === 1 ? '#fff' : '#8c2f4b'}" stroke-width=".07"/>`;
      if (i === last && !lastPassed && phase !== 'score') s += `<circle cx="${x}" cy="${y}" r=".2" fill="none" stroke="${c === 1 ? '#fff' : '#8c2f4b'}" stroke-width=".07"/>`;
    }
    if (owner && owner[i] && (!c || gone)) s += `<rect x="${x - 0.14}" y="${y - 0.14}" width=".28" height=".28" fill="${owner[i] === 1 ? '#15191a' : '#fbfaf5'}"/>`;
  }
  if (st && learn.l.problem) for (const m of learn.l.target) {
    const i = at(m, N), x = i % N, y = (i / N) | 0, c = b.color[b.pt(i)];
    if (c === (learn.l.kill ? 2 : 1) && !learn.nums.has(i)) s += `<path d="M${x} ${y - 0.26}l.23 .4h-.46z" fill="none" stroke="${c === 1 ? '#fff' : '#8c2f4b'}" stroke-width=".07"/>`;
  }
  const hints = !st || !learn.hint ? [] : learn.l.problem ? rightMoves(learn.node).slice(0, 1).map(toName) : words(st.play);
  if (st) for (const m of words(st.mark).concat(hints)) {
    const i = at(m, N);
    if (!b.color[b.pt(i)]) s += `<circle cx="${i % N}" cy="${(i / N) | 0}" r=".3" fill="none" stroke="#8c2f4b" stroke-width=".1"/>`;
  }
  const slip = showHint && rec(game.size).last?.view?.slip;
  if (slip) {
    const x = slip.better % N, y = (slip.better / N) | 0;
    s += `<circle cx="${x}" cy="${y}" r=".3" fill="none" stroke="#8c2f4b" stroke-width=".1"/>`;
  }
  if (ghost !== null && phase === 'play') {
    const x = ghost % N, y = (ghost / N) | 0;
    s += `<path d="M0 ${y}H${N - 1}M${x} 0V${N - 1}" stroke="#8c2f4b" stroke-width=".09"/><circle cx="${x}" cy="${y}" r=".47" fill="url(#g${human})" opacity=".75"/>`;
  }
  if (cursor !== null) s += `<rect x="${(cursor % N) - 0.46}" y="${((cursor / N) | 0) - 0.46}" width=".92" height=".92" fill="none" stroke="#8c2f4b" stroke-width=".07"/>`;
  svg.innerHTML = s;
  svg.classList.toggle('mine', (phase === 'play' && !thinking && game.turn === human) || phase === 'score' || (st && !learn.clear && !learn.failed && !learn.wait));
}
function btn(label, fn, cls = '', off = false) {
  const e = document.createElement('button');
  e.type = 'button'; e.textContent = label; e.className = cls; e.disabled = off; e.onclick = fn;
  return e;
}
function spark(wr, turning) {
  const W = 320, H = 90, x = (i) => (i / (wr.length - 1)) * W, y = (v) => 4 + (1 - v) * (H - 8);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="지난 판 나의 승률 흐름"><path d="M0 ${H / 2}H${W}" stroke="#18302b" stroke-opacity=".3" stroke-dasharray="3 4"/>
  <path d="M${wr.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" fill="none" stroke="#18302b" stroke-width="2.5" stroke-linejoin="round"/>
  ${turning ? `<circle cx="${x(turning)}" cy="${y(wr[turning])}" r="5" fill="#8c2f4b"/>` : ''}</svg>`;
}
function drawNote() {
  const N = phase === 'idle' ? store.size : game.size, r = rec(N), plan = r.plan;
  let title, html = '';
  if (phase === 'over') {
    title = result.won ? `이겼습니다. ${result.to > result.from ? `다음 상대는 레벨 ${result.to}` : `레벨 ${result.to} 유지`}` : `졌습니다. ${result.to < result.from ? `레벨 ${result.to}로 조정` : `레벨 ${result.to}에서 다시`}`;
  } else title = plan ? 'AI가 세운 대책' : '첫 판은 탐색전';
  if (!plan) html = '<p>이기면 다음 상대가 강해집니다. AI는 판이 끝날 때마다 기보를 복기해, 다음 판에 내 전략을 깨는 수를 준비합니다.</p>';
  else {
    html = '<dl>' + plan.traits.map((t) => `<div><dt>${TRAIT[t][0]}</dt><dd>${TRAIT[t][1]}</dd></div>`).join('') + '</dl>';
    const v = r.last?.view;
    if (reviewing) html += `<p>지난 판을 복기하는 중 <span id="prog">${Math.round(reviewing.p * 100)}%</span></p>`;
    else if (v) {
      html += `<p>대비한 국면 <strong>${v.prepared}개</strong>. ${v.turning ? `AI는 ${v.turning}수째를 패인으로 보고 그 자리에서 다르게 둡니다.` : '같은 포석을 다시 두면 준비한 수로 받습니다.'}</p>`;
      if (phase !== 'play' && phase !== 'score') {
        html += spark(v.wr, v.turning);
        if (v.slip) html += `<p>가장 아쉬운 내 수는 ${v.slip.ply}수째 ${name(v.slip.move, N)}. ${name(v.slip.better, N)}가 나았습니다.</p>`;
      }
    }
  }
  $('noteTitle').textContent = title; $('note').innerHTML = html;
  $('talk').hidden = !talk; $('talk').textContent = talk;
}
function draw() {
  saveView();
  const size = phase === 'idle' ? store.size : game.size, r = rec(size), lv = phase === 'play' || phase === 'score' ? curLevel : levelOf(r);
  document.querySelector('main').className = phase;
  const busy = phase === 'play' || phase === 'score';
  $('tabs').hidden = busy;
  for (const e of $('tabs').children) e.dataset.tab === tab ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current');
  $('top').hidden = $('bottom').hidden = phase === 'learn';
  $('levelBox').hidden = $('noteBox').hidden = tab !== 'play';
  drawCourse();
  drawBoard(); drawNote();
  const row = (c, who, busy) => `<span class="dot c${c}"></span><b>${who}</b><span class="${busy ? 'thinking' : ''}"></span><span class="caps">따낸 돌 ${game.board.caps[c]}</span>`;
  $('top').innerHTML = row(ai(), `AI 레벨 ${lv}`, thinking);
  $('bottom').innerHTML = row(human, '나', false);
  $('levelText').textContent = `레벨 ${lv}`;
  $('ladder').innerHTML = Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i + 1 < lv ? 'on' : i + 1 === lv ? 'now' : ''}"></i>`).join('');
  $('ladder').setAttribute('aria-label', `${MAX_LEVEL}단계 중 ${lv}단계`);
  $('record').textContent = `${size}줄 전적 ${r.wins}승 ${r.losses}패${r.streak > 1 ? `, ${r.streak}연승 중` : ''}`;
  $('setup').hidden = busy || tab !== 'play';
  $('start').textContent = phase === 'over' ? '다음 판 시작' : '대국 시작';
  const act = $('actions'), mine = !thinking && game.turn === human;
  act.replaceChildren();
  $('status').classList.toggle('bad', phase === 'learn' && learn.bad);
  if (phase === 'learn') { learnActions(act); say($('status'), learn.msg); return; }
  if (phase === 'play' && ghost !== null) act.append(btn('여기에 두기', () => tap(ghost), 'primary'), btn('취소', () => { ghost = null; next(); }));
  else if (phase === 'play') act.append(btn('통과', pass, '', !mine), btn('무르기', undo, '', !mine || game.moves.length < 2), btn('기권', () => { if (confirm('이 판을 기권할까요?')) finish({ won: false, how: '기권했습니다' }); }));
  if (phase === 'score' && !thinking) {
    const a = areaScore(game.board, dead), lead = Math.abs(a.diff), w = a.diff > 0 ? 1 : 2;
    status = `흑 ${a.black}집, 백 ${a.white}집. ${COLOR[w]} ${lead}집 승. 죽은 돌이 잘못 표시됐으면 눌러서 바꾸세요.`;
    act.append(btn('계가 확정', () => finish({ won: w === human, how: `${COLOR[w]} ${lead}집 승` }), 'primary'), btn('계속 두기', resume));
  }
  if (phase === 'over' && r.last?.view?.slip) act.append(btn(showHint ? '돌아가기' : '아쉬운 수 보기', toggleHint));
  $('status').textContent = phase === 'idle' ? '' : status;
}
let finalGame = null;
function toggleHint() {
  showHint = !showHint;
  const l = rec(game.size).last;
  if (showHint) { finalGame = game; game = new Game(game.size, l.moves.slice(0, l.view.slip.ply)); status = `${l.view.slip.ply}수째 국면. 동그라미가 더 나은 자리입니다.`; }
  else { game = finalGame; status = result.how; }
  draw();
}

// ---- 입력 ----
let touch = false;
$('board').addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; });
$('board').addEventListener('click', (e) => {
  const N = game.size, A = area(), r = $('board').getBoundingClientRect(), w = $('board').clientWidth;
  const x = A.x + Math.round(((e.clientX - r.left) / w) * A.v - MARGIN), y = A.y + Math.round(((e.clientY - r.top) / w) * A.v - MARGIN);
  cursor = null;
  if (x >= A.x && y >= A.y && x < A.x + A.n && y < A.y + A.n) tap(y * N + x);
});
$('board').addEventListener('keydown', (e) => {
  touch = false;
  const N = game.size, A = area(), D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (D) {
    e.preventDefault();
    if (cursor === null) cursor = (A.y + (A.n >> 1)) * N + A.x + (A.n >> 1);
    else cursor = Math.max(A.y, Math.min(A.y + A.n - 1, ((cursor / N) | 0) + D[1])) * N + Math.max(A.x, Math.min(A.x + A.n - 1, (cursor % N) + D[0]));
    drawBoard();
  } else if ((e.key === 'Enter' || e.key === ' ') && cursor !== null) { e.preventDefault(); tap(cursor); }
});
$('setup').addEventListener('change', (e) => {
  store[e.target.name] = +e.target.value; save();
  phase = 'idle'; showHint = false; human = store.color; game = new Game(store.size); talk = ''; draw(); runReview(store.size);
});
$('setup').addEventListener('submit', (e) => { e.preventDefault(); begin(); });

// ---- 판 크기 그림, 앱 설치 ----
for (const e of document.querySelectorAll('.sizes svg')) {
  const n = +e.dataset.n, g = 40 / (n - 1);
  let d = '';
  for (let k = 0; k < n; k++) d += `M4 ${4 + k * g}H44M${4 + k * g} 4V44`;
  e.innerHTML = `<path d="${d}" stroke="#4a3511" stroke-width="${n === 19 ? 0.6 : 0.9}"/>`;
}
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installer = null;
if (ios && !standalone) $('install').hidden = false;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; $('install').hidden = false; });
addEventListener('appinstalled', () => { $('install').hidden = true; });
$('installBtn').onclick = async () => {
  if (installer) { installer.prompt(); await installer.userChoice; installer = null; $('install').hidden = true; return; }
  $('installHelp').hidden = false;
  $('installHelp').textContent = 'Safari 공유 버튼을 누른 뒤 ‘홈 화면에 추가’를 고르세요.';
};

$('toTerms').onclick = () => openTerms();
$('termBox').addEventListener('click', (e) => { if (e.target === $('termBox')) $('termBox').close(); });
for (const e of $('tabs').children) e.onclick = () => setTab(e.dataset.tab);

// ---- 시작 ----
for (const k of ['size', 'color']) document.querySelector(`input[name=${k}][value="${store[k]}"]`).checked = true;
if (store.game) {
  try {
    game = new Game(store.game.size, store.game.moves); human = store.game.human; undos = store.game.undos; curLevel = store.game.level; phase = 'play';
    talk = store.game.talk || ''; lowTurns = store.game.lowTurns || 0;
    if (store.game.dead) { phase = 'score'; dead = new Set(store.game.dead); } else next();
  } catch { store.game = null; phase = 'idle'; game = new Game(store.size); }
}
history.scrollRestoration = 'manual';
let startY = 0, moved = false;
try { startY = restoreView(); } catch { setTab('play'); }
draw();
scrollTo({ top: startY });
for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { moved = true; }, { once: true, passive: true });
// 글꼴이 늦게 들어오면 높이가 달라지므로 한 번 더 맞춘다
Promise.race([document.fonts.ready, new Promise((ok) => setTimeout(ok, 1500))]).then(() => {
  if (!moved) scrollTo({ top: startY });
  viewReady = true; saveView();
});
for (const s of [9, 13, 19]) if (rec(s).last && !rec(s).last.reviewed) { runReview(s); break; }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
