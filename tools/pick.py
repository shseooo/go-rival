"""생성한 문제에서 단계별로 서로 닮지 않은 것을 고른다: pick.py <json>... > public/js/tsumego-data.js"""
import json, sys, random
N = 15
pts = lambda s: {s[i:i + 2] for i in range(0, len(s), 2)}
def cells(x):
    b, w = pts(x['b']), pts(x['w'])
    return frozenset((p, 'b') for p in b) | frozenset((p, 'w') for p in w)
flip = lambda c: frozenset((p[::-1], k) for p, k in c)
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
seen, all_ = set(), []
for f in sys.argv[1:]:
    for l in open(f):
        x = json.loads(l); c = cells(x)
        if c in seen or flip(c) in seen: continue
        seen.add(c)
        own, tgt = pts(x['w' if x['kill'] else 'b']), pts(x['t'])
        if len(tgt) < 3 or len(own - tgt) > 3 or size(x['tree']) > 40: continue
        if x['empty'] < 4 and x['depth'] > 1: continue
        if not breathes(x): continue
        x['c'] = c; all_.append(x)
random.seed(1); random.shuffle(all_)
levels = []
dist = lambda a, b: min(len(a['c'] ^ b['c']), len(a['c'] ^ flip(b['c'])))
for lv in range(4):
    pool = [x for x in all_ if min(x['depth'], 4) == lv + 1]
    pick = []
    while pool and len(pick) < N:
        kill = sum(x['kill'] for x in pick) * 2 <= len(pick)  # 잡기와 살리기를 번갈아
        side = [x for x in pool if bool(x['kill']) == kill] or pool
        best = max(side, key=lambda x: min([dist(x, y) for y in pick] + [14]) + min(x['empty'], 8) * .5)
        if pick and min(dist(best, y) for y in pick) < 6 and side is not pool: side = pool; best = max(pool, key=lambda x: min(dist(x, y) for y in pick))
        pick.append(best); pool.remove(best)
    pick.sort(key=lambda x: (x['depth'], x['empty'], x['nodes']))
    print(lv, len([x for x in all_ if min(x['depth'], 4) == lv + 1]), 'min거리', min([dist(a, b) for i, a in enumerate(pick) for b in pick[:i]] or [0]), file=sys.stderr)
    levels.append([{k: x[k] for k in ('kill', 'b', 'w', 't', 'tree')} for x in pick])
print('// tools/tsumego.cpp가 만들고 끝까지 읽어 정답을 증명한 문제. 직접 고치지 말 것.')
print('// 좌표는 왼쪽 위 귀 기준 두 글자(가로, 세로). tree: 흑의 수 -> 1(완료) | [백의 응수, 다음 tree] | "백의 반박"(끝에 ?가 있으면 패)')
print('export const LEVELS = ' + json.dumps(levels, separators=(',', ':')) + ';')
