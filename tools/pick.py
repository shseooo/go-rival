"""생성한 문제에서 단계별로 서로 닮지 않은 것을 골라 public/js/tsumego-data.js 뒤에 이어 붙인다: pick.py <단계별 개수> <json>...
이미 있는 문제는 번호와 푼 기록이 유지되도록 그대로 둔다."""
import json, sys, random
N = int(sys.argv[1])
DATA = "public/js/tsumego-data.js"
old = json.loads(open(DATA).read().split("LEVELS = ")[1].rstrip(";\n"))
pts = lambda s: {s[i:i + 2] for i in range(0, len(s), 2)}
def cells(x):
    b, w = pts(x['b']), pts(x['w'])
    return frozenset((p, 'b') for p in b) | frozenset((p, 'w') for p in w)
flip = lambda c: frozenset((p[::-1], k) for p, k in c)
def alike(c):  # 같은 모양으로 볼 변형: 귀는 대각선 뒤집기, 변은 옆으로 밀기와 좌우 뒤집기
    xs = [ord(p[0]) - 97 for p, _ in c]; lo, hi = min(xs), max(xs)
    if lo <= 2: return [c, flip(c)]
    move = lambda f: frozenset((chr(97 + f(ord(p[0]) - 97)) + p[1], k) for p, k in c)
    return [move(lambda x: x - lo + d) for d in (2, 3, 4)] + [move(lambda x: hi - x + d) for d in (2, 3, 4)]
def size(t):  # 풀이 나무의 마디 수
    return 1 + sum(size(v[1]) for v in t.values() if isinstance(v, list))
def breathes(x):  # 활로 없는 돌이 섞인 모양은 실제로 나올 수 없다
    at = {**{p: 'b' for p in pts(x['b'])}, **{p: 'w' for p in pts(x['w'])}}
    near = lambda p: [q for q in (chr(ord(p[0]) - 1) + p[1], chr(ord(p[0]) + 1) + p[1], p[0] + chr(ord(p[1]) - 1), p[0] + chr(ord(p[1]) + 1)) if q[0] >= 'a' and q[1] >= 'a']
    for p in at:
        g, free = [p], False
        for q in g:
            for r in near(q):
                if r not in at: free = True
                elif at[r] == at[p] and r not in g: g.append(r)
        if not free: return False
    return True
seen, all_ = {cells(x) for lv in old for x in lv}, []
for f in sys.argv[2:]:
    for l in open(f):
        x = json.loads(l); c = cells(x)
        if c in seen or flip(c) in seen: continue
        seen.add(c)
        own, tgt = pts(x['w' if x['kill'] else 'b']), pts(x['t'])
        if len(tgt) < 3 or len(own - tgt) > 3 or size(x['tree']) > (40 if x['depth'] < 4 else 80): continue
        if x['empty'] < 4 and x['depth'] > 1: continue
        if not breathes(x): continue
        x['c'] = c; all_.append(x)
random.seed(1); random.shuffle(all_)
levels = []
def dist(a, b):
    for x in (a, b):
        if 'v' not in x: x['v'] = alike(x['c'])
    return min(len(u ^ v) for u in a['v'] for v in b['v'])
for lv in range(4):
    pool = [x for x in all_ if min(x['depth'], 4) == lv + 1]
    pick = [{**x, 'c': cells(x)} for x in old[lv]]
    kept = len(pick)
    near = {id(x): min([dist(x, y) for y in pick] + [14]) for x in pool}
    while pool and len(pick) < N:
        kill = sum(x['kill'] for x in pick) * 2 <= len(pick)  # 잡기와 살리기를 번갈아
        side = [x for x in pool if bool(x['kill']) == kill] or pool
        best = max(side, key=lambda x: near[id(x)] + min(x['empty'], 8) * .5)
        pick.append(best); pool.remove(best)
        for x in pool: near[id(x)] = min(near[id(x)], dist(x, best))
    pick[kept:] = sorted(pick[kept:], key=lambda x: (x['depth'], x['empty'], x['nodes']))
    print(lv, len([x for x in all_ if min(x['depth'], 4) == lv + 1]), 'min거리', min([dist(a, b) for i, a in enumerate(pick) for b in pick[:i]] or [0]), len(pick), file=sys.stderr)
    levels.append([{k: x[k] for k in ('kill', 'b', 'w', 't', 'tree')} for x in pick])
open(DATA, 'w').write("""// tools/tsumego.cpp가 만들고 끝까지 읽어 정답을 증명한 문제. 직접 고치지 말 것.
// 좌표는 왼쪽 위 귀 기준 두 글자(가로, 세로). tree: 흑의 수 -> 1(완료) | [백의 응수, 다음 tree] | "백의 반박"(끝에 ?가 있으면 패)
export const LEVELS = """ + json.dumps(levels, separators=(',', ':')) + ';\n')
