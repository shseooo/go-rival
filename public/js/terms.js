// 그림 용어 사전. f: 설명하는 돌(테두리), mark: 빈 자리 표시, zone: 칠할 구역, n: 보이는 줄 수(왼쪽 아래부터)
// find: 설명 문장에서 이 용어를 찾는 식. 없으면 사전에만 나온다.
export const TERMS = [
  { group: '판 위의 자리', id: 'corner', term: '귀', find: '(?<![가-힣])귀(?=[를의에와가는로도 ])', n: 19, zone: 'A1 F6,O1 T6,A14 F19,O14 T19', def: '판의 네 모퉁이입니다. 적은 돌로 집을 만들 수 있어 보통 여기부터 둡니다.' },
  { id: 'side', term: '변', find: '(?<![가-힣])변(?=[을의에과으까])', n: 19, zone: 'G1 N6,G14 N19,A7 F13,O7 T13', def: '귀와 귀 사이의 가장자리입니다. 귀 다음으로 집을 짓기 쉽습니다.' },
  { id: 'center', term: '중앙', find: '중앙', n: 19, zone: 'G7 N13', def: '판의 가운데입니다. 집을 짓기는 어렵지만 싸울 때 힘이 됩니다.' },
  { id: 'hoshi', term: '화점', find: '화점', b: 'D4', f: 'D4', def: '귀에서 가로세로 네 번째 줄이 만나는, 점이 찍힌 자리입니다. 바깥으로 힘을 펴기 좋습니다.' },
  { id: 'komoku', term: '소목', find: '소목', b: 'C4', f: 'C4', mark: 'D3', def: '세 번째 줄과 네 번째 줄이 만나는 자리입니다. 귀의 집을 지키기 좋습니다. 동그라미 자리도 소목입니다.' },
  { id: 'sansan', term: '삼삼', find: '삼삼(?!침입)', b: 'C3', f: 'C3', def: '가로세로 세 번째 줄이 만나는 자리입니다. 3과 3이라서 삼삼입니다. 한 수로 귀의 집을 차지합니다.' },
  { id: 'gaimoku', term: '외목', find: '외목', b: 'E3', f: 'E3', mark: 'C5', def: '세 번째 줄과 다섯 번째 줄이 만나는 자리입니다. 귀보다 변을 중시합니다.' },
  { id: 'gomoku', term: '고목', find: '고목', b: 'E4', f: 'E4', mark: 'D5', def: '네 번째 줄과 다섯 번째 줄이 만나는 자리입니다. 중앙으로 뻗는 힘을 중시합니다.' },

  { group: '돌을 움직이는 모양', id: 'jump', term: '한 칸 뛰기', find: '한 칸 뛰', b: 'D3 D5', f: 'D5', def: '내 돌에서 똑바로 한 칸을 비우고 두는 수입니다. 빠르면서 잘 끊기지 않습니다.' },
  { id: 'knight', term: '날일자', find: '날일자', b: 'D3 E5', f: 'E5', def: '옆으로 한 칸, 위로 두 칸 떨어진 자리입니다. 한자 日(날 일) 모양이라 날일자이고, 장기의 말이 가는 길과 같습니다. 방향은 어느 쪽이든 됩니다.' },
  { id: 'large', term: '눈목자', find: '눈목자', b: 'D3 E6', f: 'E6', def: '옆으로 한 칸, 위로 세 칸 떨어진 자리입니다. 한자 目(눈 목) 모양입니다. 날일자보다 한 칸 더 넓습니다.' },
  { id: 'diagonal', term: '마늘모', find: '마늘모', b: 'D3 E4', f: 'E4', def: '대각선으로 바로 옆에 두는 수입니다. 느리지만 거의 끊기지 않습니다.' },
  { id: 'spread', term: '벌리기', find: '벌[려리렸]', n: 9, b: 'E3 H3', f: 'H3', def: '변을 따라 몇 칸 띄워 두는 수입니다. 집을 넓히고 돌이 살 자리를 만듭니다.' },
  { id: 'stretch', term: '뻗기, 늘기', find: '뻗[으어었]|늘어(?! ?났)', b: 'D3 D4', w: 'C3 E3', f: 'D4', def: '내 돌에 바로 이어서 한 칸 더 나아가는 수입니다. 활로가 늘어 튼튼해집니다.' },
  { id: 'pull', term: '끌기', find: '끌어', b: 'C4 E3 D3', w: 'E4 F3', f: 'D3', def: '상대에게 붙인 돌을 내 돌이 있는 쪽으로 이어 물러나는 수입니다.' },
  { id: 'slide', term: '미끄러지기', find: '미끄러[져졌]', b: 'D4 C6', w: 'F3 D2', f: 'D2', def: '상대 돌 밑의 낮은 줄로 들어가는 수입니다. 상대의 집을 줄이면서 자리를 잡습니다.' },

  { group: '상대와 부딪치는 수', id: 'attach', term: '붙이기', find: '붙[이여인였]', b: 'D4 F4', w: 'F3', f: 'F4', def: '상대 돌 바로 옆에 붙여 두는 수입니다. 싸움이나 자리 잡기를 시작할 때 둡니다.' },
  { id: 'hane', term: '젖히기', find: '젖[혀히혔]', b: 'D4 E5', w: 'E4', f: 'E5', def: '맞붙은 상대 돌의 앞을 대각선으로 돌아 막는 수입니다.' },
  { id: 'cut', term: '끊기', find: '끊[기을어긴]', b: 'C3 D4', w: 'C4 D3', f: 'D4', def: '대각선으로 놓인 상대 돌이 이어지지 못하게 갈라놓는 수입니다. 그림에서는 백 두 점이 나뉘었습니다.' },
  { id: 'tiger', term: '호구', find: '호구', b: 'C4 D3 E4', f: 'C4 D3 E4', mark: 'D4', def: '돌 세 개가 빈 자리를 감싼 모양입니다. 상대가 동그라미에 들어오면 바로 따낼 수 있어 끊길 곳을 지켜 줍니다.' },
  { id: 'push', term: '밀기', find: '(?<!내)밀[고어었]', b: 'D3 E3', w: 'D4', f: 'E3', def: '상대 돌에 맞닿은 채로 한 칸씩 나아가는 수입니다.' },
  { id: 'press', term: '누르기', find: '누[르릅]|눌[러렀]', b: 'D4 E4', w: 'D3 E3', f: 'E4', def: '상대 돌의 위쪽에 두어 낮은 곳에 머물게 하는 수입니다.' },
  { id: 'shoulder', term: '어깨짚기', find: '어깨', b: 'D4', w: 'C3', f: 'D4', def: '상대 돌의 대각선 위에 두어 누르는 수입니다. 그 자리를 어깨라고 부릅니다.' },
  { id: 'cap', term: '덮기', find: '덮[으어었]', b: 'E5', w: 'E3', f: 'E5', def: '상대 돌의 위쪽에 조금 떨어져 두어 중앙으로 못 나오게 하는 수입니다.' },
  { id: 'head', term: '머리', find: '머리', w: 'D3 D4', mark: 'D5', def: '돌이 앞으로 나아가려는 쪽의 바로 앞자리입니다. 이곳을 막으면 상대가 답답해집니다.' },

  { group: '작전과 상태', id: 'approach', term: '걸침', find: '(?<!양)걸[쳐쳤친침]', b: 'D4', w: 'F3', f: 'F3', def: '상대가 먼저 차지한 귀에 다가가 두는 수입니다. 상대가 귀를 혼자 갖지 못하게 합니다.' },
  { id: 'double', term: '양걸침', find: '양걸침', b: 'D4', w: 'F3 C6', f: 'F3 C6', def: '귀의 돌 하나에 양쪽에서 모두 걸친 모양입니다. 가운데 돌이 갇히기 쉽습니다.' },
  { id: 'pincer', term: '협공', find: '협공', n: 9, b: 'D4 H3', w: 'F3', f: 'H3', def: '걸쳐 온 상대 돌을 반대쪽에서도 막아 양쪽에서 압박하는 수입니다.' },
  { id: 'invasion', term: '삼삼침입', find: '삼삼침입', b: 'D4', w: 'C3', f: 'C3', def: '상대의 화점 안쪽인 삼삼에 들어가 귀의 집을 빼앗는 작전입니다.' },
  { id: 'influence', term: '세력', find: '세력', n: 9, b: 'D3 D4 D5 D6', zone: 'E2 J8', def: '아직 집은 아니지만 주변에 미치는 힘입니다. 색칠한 쪽에서 싸우면 흑이 유리합니다.' },
  { id: 'thick', term: '두터움, 벽', find: '두터[운워움]|벽(?=[을의이과])', b: 'D3 D4 D5 D6', w: 'C3 C4 C5', f: 'D3 D4 D5 D6', def: '끊길 걱정 없이 튼튼하게 늘어선 돌입니다. 나중에 싸울 때 도움이 됩니다.' },
  { id: 'territory', term: '집', b: 'A4 B4 C4 D4 D3 D2 D1', zone: 'A1 C3', def: '내 돌로 둘러싸 확보한 빈 자리입니다. 마지막에 이것을 세어 승부를 가립니다.' },
  { id: 'settle', term: '안정', find: '안정', n: 9, b: 'C6', w: 'E3 H3', f: 'E3 H3', def: '돌이 살 자리를 마련해 쉽게 공격받지 않는 상태입니다.' },
  { id: 'sacrifice', term: '사석 작전', find: '사석 작전', n: 10, b: 'C4 E4 E3 C3 F5 G5 H3', w: 'F3 F4 D2 E2 G2 H4 J4', f: 'H3', def: '돌을 일부러 내주고 다른 곳에서 더 큰 이익을 얻는 작전입니다. 내주는 돌을 사석이라고 합니다.' },
  { id: 'tenuki', term: '손 빼기', find: '손을 돌려', def: '지금 싸우는 곳을 그대로 두고 다른 큰 곳에 두는 것입니다.' },
  { id: 'joseki', term: '정석', find: '정석', def: '귀에서 서로 손해 없이 두는 정해진 수순입니다.' },

  { group: '돌을 잡는 말', id: 'liberty', term: '활로', find: '활로', b: 'D4', mark: 'D5 D3 C4 E4', def: '돌에서 선을 따라 바로 이어진 빈 자리입니다. 모두 막히면 잡힙니다.' },
  { id: 'atari', term: '단수', find: '단수', b: 'D5 C4 E4', w: 'D4', f: 'D4', mark: 'D3', def: '활로가 하나만 남은 상태입니다. 다음 수에 잡힐 수 있습니다.' },
  { id: 'eye', term: '눈', b: 'A2 B2 C2 D2 D1 B1', mark: 'A1 C1', def: '내 돌로 완전히 둘러싼 빈 자리입니다. 떨어진 눈이 두 개 있으면 잡히지 않습니다.' },
  { id: 'ko', term: '패', find: '(?<![가-힣])패(?=[가를 ])', b: 'C4 D5 D3', w: 'E5 F4 E3 D4', f: 'D4', mark: 'E4', def: '서로 한 점씩 번갈아 따낼 수 있는 모양입니다. 흑이 동그라미에 두어 따내면, 백은 다른 곳에 한 수 둔 뒤에야 되따낼 수 있습니다. 결과가 확실하지 않아, 사활에서는 패 없이 해결하는 수가 더 좋습니다.' },
  { id: 'lifedeath', term: '사활', find: '사활', def: '둘러싸인 돌이 두 눈을 만들어 사느냐, 만들지 못해 잡히느냐의 문제입니다.' },
];

const RE = new RegExp(TERMS.filter((t) => t.find).sort((a, b) => b.term.length - a.term.length).map((t) => `(?<${t.id}>${t.find})`).join('|'), 'g');
/** 문장을 [{text, id?}] 조각으로 나눈다. 같은 용어는 한 문단에서 처음 한 번만 잇는다. */
export function linkTerms(text) {
  const out = [], used = new Set();
  let end = 0;
  for (const m of text.matchAll(RE)) {
    const id = Object.keys(m.groups).find((k) => m.groups[k] !== undefined);
    if (used.has(id)) continue;
    used.add(id);
    if (m.index > end) out.push({ text: text.slice(end, m.index) });
    out.push({ text: m[0], id });
    end = m.index + m[0].length;
  }
  if (end < text.length) out.push({ text: text.slice(end) });
  return out;
}

const COLS = 'ABCDEFGHJKLMNOPQRST';
const xy = (s) => [COLS.indexOf(s[0]), 19 - +s.slice(1)];
export function termSvg(t) {
  if (!t.b && !t.w && !t.zone) return '';
  const n = t.n || 7, y0 = 19 - n, list = (s) => (s ? s.split(' ') : []), M = 0.7;
  let s = `<svg class="diagram" viewBox="${-M} ${y0 - M} ${n - 1 + 2 * M} ${n - 1 + 2 * M}" role="img" aria-label="${t.term} 그림">`;
  for (const z of t.zone ? t.zone.split(',') : []) {
    const [[a, b], [c, d]] = z.split(' ').map(xy);
    s += `<rect x="${a - 0.5}" y="${d - 0.5}" width="${c - a + 1}" height="${b - d + 1}" fill="#8c2f4b" opacity=".45"/>`;
  }
  let d = '';
  for (let k = 0; k < 19; k++) d += `M0 ${k}H18M${k} 0V18`;
  s += `<path d="${d}" stroke="#4a3511" stroke-width="${n > 10 ? 0.08 : 0.04}" fill="none"/>`;
  for (const x of [3, 9, 15]) for (const y of [3, 9, 15]) s += `<circle cx="${x}" cy="${y}" r="${n > 10 ? 0.2 : 0.1}" fill="#4a3511"/>`;
  for (const [set, fill] of [[t.b, '#15191a'], [t.w, '#fbfaf5']]) for (const m of list(set)) {
    const [x, y] = xy(m);
    s += `<circle cx="${x}" cy="${y}" r=".46" fill="${fill}"/>`;
    if (list(t.f).includes(m)) s += `<circle cx="${x}" cy="${y}" r=".22" fill="none" stroke="${set === t.b ? '#fff' : '#8c2f4b'}" stroke-width=".1"/>`;
  }
  for (const m of list(t.mark)) { const [x, y] = xy(m); s += `<circle cx="${x}" cy="${y}" r=".28" fill="none" stroke="#8c2f4b" stroke-width=".11"/>`; }
  return s + '</svg>';
}
