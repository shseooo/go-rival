// 사활 문제 생성기 겸 풀이기: tsumego <씨앗> <초>
// 귀나 변에 완전히 둘러싸인 모양을 무작위로 만들고, 대상(가장 큰 무리)이 잡히는지를 끝까지 읽는다.
// 패를 흑이 이기는 경우와 백이 이기는 경우 모두에서 흑의 첫 수가 정확히 하나만 성립하는 문제만
// 풀이 나무와 함께 한 줄에 하나씩 내보낸다. 읽기 어려운 형태(반복, 한도 초과)는 버린다.
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>
#include <unordered_map>
#include <unordered_set>
#include <ctime>
#include <algorithm>
#include <functional>
using namespace std;
typedef uint64_t u64;
enum { E = 0, B = 1, W = 2, X = 3, O = 4 }; // X: 판 끝, O: 바깥
static int WD, HT, S;
static int NB[4];
static u64 Z[512][3], ZT;
static const long LIMIT = 8000;
struct St { uint8_t c[256]; };
struct Give {};

struct Solver {
  int def, tgt, koWin;
  vector<int> pts;
  unordered_map<u64, bool> memo;
  unordered_set<u64> path;
  long nodes = 0; bool rep = false;
  int att() const { return 3 - def; }
  // 무리의 활로. 바깥에 닿으면 큰 수
  int libs(const St& s, int p, vector<int>* out = nullptr, int* lib = nullptr) const {
    static thread_local int seen[256], st = 0; st++;
    int stk[256], n = 0, L = 0, c = s.c[p]; stk[n++] = p; seen[p] = st;
    for (int i = 0; i < n; i++) for (int d : NB) {
      int q = stk[i] + d; if (seen[q] == st) continue;
      if (s.c[q] == E) { seen[q] = st; L++; if (lib) *lib = q; }
      else if (s.c[q] == O) { if (c == att()) L += 100; }
      else if (s.c[q] == c) { seen[q] = st; stk[n++] = q; }
    }
    if (out) out->assign(stk, stk + n);
    return L;
  }
  // 0 불가, 1 가능
  bool play(St& s, int p, int c) const {
    if (s.c[p] != E) return false;
    s.c[p] = c; vector<int> g; int cap = 0, cp = 0;
    for (int d : NB) if (s.c[p + d] == 3 - c && libs(s, p + d, &g) == 0) { cap += g.size(); cp = g[0]; for (int q : g) s.c[q] = E; }
    int l = 0, L = libs(s, p, &g, &l);
    if (L == 0) return false;
    if (cap == 1 && g.size() == 1 && L == 1 && l == cp && c != koWin) return false; // 패는 정해진 쪽이 이긴다
    return true;
  }
  bool caught(const St& s) const { return s.c[tgt] != def; }
  bool alive(const St& s) const {
    vector<int> g; libs(s, tgt, &g);
    static thread_local int in[256], st = 0; st++; for (int q : g) in[q] = st;
    int eyes = 0;
    for (int p : pts) if (s.c[p] == E) { bool e = true; for (int d : NB) if (s.c[p + d] != X && in[p + d] != st) { e = false; break; } eyes += e; }
    return eyes >= 2;
  }
  u64 key(const St& s, int t) const { u64 k = t == B ? ZT : 0; for (int p : pts) if (s.c[p]) k ^= Z[p][s.c[p]]; return k; }
  // 공격하는 쪽이 잡는가
  bool cap(const St& s, int t, bool passed = false) {
    if (caught(s)) return true;
    if (alive(s)) return false;
    u64 k = key(s, t);
    auto it = memo.find(k); if (it != memo.end()) return it->second;
    if (path.count(k)) { rep = true; return false; }
    if (++nodes > LIMIT) throw Give();
    path.insert(k);
    bool r;
    if (t == att()) { r = false; for (int p : pts) { St n = s; if (play(n, p, t) && cap(n, 3 - t)) { r = true; break; } } }
    else {
      r = true;
      for (int p : pts) { St n = s; if (play(n, p, t) && !cap(n, 3 - t)) { r = false; break; } }
      if (r && !cap(s, 3 - t)) r = false; // 손을 빼는 편이 나을 때 (빅)
    }
    path.erase(k); memo[k] = r; return r;
  }
};

struct Prob { string name;  bool kill; vector<string> g; };
static int id(int x, int y) { return (y + 1) * WD + x + 1; }

int main(int ac, char** av) {
  u64 r = 88172645463325252ull; auto rnd = [&] { r ^= r << 13; r ^= r >> 7; r ^= r << 17; return r; };
  for (auto& a : Z) for (auto& b : a) b = rnd(); ZT = rnd();
  r = 0x9E3779B97F4A7C15ull * (atoi(av[1]) + 1); for (int i = 0; i < 50; i++) rnd(); // 프로세스마다 다른 난수열
  auto R = [&](int n) { return int((rnd() >> 20) % n); };
  const time_t stop = time(0) + atoi(av[2]);
  unordered_set<string> had;
  for (int no = 0; time(0) < stop; no++) {
    // 귀(또는 변)에 안쪽 영역을 키우고 수비 돌, 공격 돌로 차례로 두른다
    const int GW = 13, GH = 8; Prob P; P.kill = R(2); P.name = string(av[1]) + "-" + to_string(no);
    char D = P.kill ? 'o' : 'x', A = P.kill ? 'x' : 'o';
    vector<string> g(GH, string(GW, '.')), a(GH, string(GW, '.'));
    int side = R(4) == 0, size = 6 + R(4), sx = side ? 5 + R(2) : R(2), sy = 0; a[sy][sx] = 'r';
    for (int n = 1, t = 0; n < size && t < 900; t++) { int x = R(GW), y = R(4); if (R(3) < y) continue; if (a[y][x] == 'r' || x > (side ? 9 : 6) || (side && x < 3)) continue;
      bool adj = (x && a[y][x - 1] == 'r') || (x + 1 < GW && a[y][x + 1] == 'r') || (y && a[y - 1][x] == 'r') || a[y + 1][x] == 'r'; if (adj) { a[y][x] = 'r'; n++; } }
    auto near = [&](int x, int y, const char* set, bool dia) { for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { if ((!i && !j) || (!dia && i && j)) continue; int X1 = x + i, Y1 = y + j; if (X1 >= 0 && Y1 >= 0 && X1 < GW && Y1 < GH && strchr(set, a[Y1][X1])) return true; } return false; };
    vector<pair<int,int>> ring; for (int y = 0; y < GH; y++) for (int x = 0; x < GW; x++) if (a[y][x] == '.' && near(x, y, "r", false)) ring.push_back({x, y});
    for (auto& c : ring) a[c.second][c.first] = R(9) == 0 ? 'A' : 'D';
    vector<pair<int,int>> out; for (int y = 0; y < GH; y++) for (int x = 0; x < GW; x++) if (a[y][x] == '.' && (near(x, y, "D", false) || (near(x, y, "D", true) && R(3)))) out.push_back({x, y});
    for (auto& c : out) a[c.second][c.first] = 'A';
    int ia = 1 + R(4), id2 = 1 + R(3);
    for (int y = 0; y < GH; y++) for (int x = 0; x < GW; x++) g[y][x] = a[y][x] == 'D' ? D : a[y][x] == 'A' ? A : '.';
    for (int t = 0; t < 40 && (ia || id2); t++) { int x = R(GW), y = R(4); if (a[y][x] != 'r' || g[y][x] != '.') continue; if (ia) { g[y][x] = A; ia--; } else { g[y][x] = D; id2--; } }
    P.g = g; string key = P.kill ? "k" : "l"; for (auto& l : g) key += l; if (!had.insert(key).second) continue;
    auto why = [&](const char*) {};
    int x0 = 99, y0 = 99, x1 = 0, y1 = 0; auto col = [&](int x, int y) { if (y < 0 || x < 0 || y >= (int)P.g.size() || x >= (int)P.g[y].size()) return 0; char c = P.g[y][x]; return c == 'x' || c == 'b' ? B : c == 'o' || c == 'w' ? W : 0; };
    for (int y = 0; y < (int)P.g.size(); y++) for (int x = 0; x < (int)P.g[y].size(); x++) if (col(x, y)) { x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y); }
    bool ex = x0 <= 2, ey = y0 <= 2; if (ex) x0 = 0; if (ey) y0 = 0;
    x1 += 2; y1 += 2; if (!ex) x0 = max(0, x0 - 2); if (!ey) y0 = max(0, y0 - 2);
    int w = x1 - x0 + 1, h = y1 - y0 + 1; if (w > 14 || h > 14) { why("크기"); continue; }
    WD = w + 2; HT = h + 2; S = WD * HT; NB[0] = 1; NB[1] = -1; NB[2] = WD; NB[3] = -WD;
    St s; memset(s.c, X, sizeof s.c);
    for (int y = -1; y <= h; y++) for (int x = -1; x <= w; x++) s.c[id(x, y)] = (y < 0 && ey) || (x < 0 && ex) ? X : (x < 0 || y < 0 || x >= w || y >= h) ? O : col(x + x0, y + y0);
    int def = P.kill ? W : B, att = 3 - def;
    auto chain = [&](int p) { vector<int> g{p}; vector<char> v(S); v[p] = 1; for (size_t i = 0; i < g.size(); i++) for (int d : NB) { int q = g[i] + d; if (q >= 0 && q < S && !v[q] && s.c[q] == s.c[p]) { v[q] = 1; g.push_back(q); } } return g; };
    vector<int> best; vector<char> done(S);
    for (int p = 0; p < S; p++) if (s.c[p] == def && !done[p]) { auto g = chain(p); bool out = false; for (int q : g) { done[q] = 1; for (int d : NB) if (s.c[q + d] == O) out = true; } if (!out && g.size() > best.size()) best = g; }
    if (best.size() < 2) { why("대상없음"); continue; }
    // 대상에서 빈 자리와 갇힌 돌을 따라 퍼지는 영역
    vector<char> in(S); vector<int> q(best); for (int p : best) in[p] = 1;
    while (true) {
      for (size_t i = 0; i < q.size(); i++) for (int d : NB) { int n = q[i] + d; if (!in[n] && (s.c[n] == E || s.c[n] == def)) { in[n] = 1; q.push_back(n); } }
      bool more = false;
      for (int p = 0; p < S; p++) if (s.c[p] == att && !in[p]) { auto g = chain(p); bool shut = true, touch = false; for (int a : g) for (int d : NB) { int n = a + d; if (s.c[n] == O || (s.c[n] == E && !in[n])) shut = false; if (in[n]) touch = true; } if (shut && touch) { for (int a : g) { in[a] = 1; q.push_back(a); } more = true; } }
      if (!more) break;
    }
    // 영역이 바깥과 이어지거나 벽의 바깥 활로가 둘보다 적으면 버린다
    vector<int> pts; int emp = 0; bool fail = false;
    for (int p = 0; p < S; p++) if (in[p]) { pts.push_back(p); emp += s.c[p] == E; for (int d : NB) if (s.c[p + d] == O) fail = true; }
    for (int p = 0; p < S; p++) if (!in[p] && s.c[p] == E) s.c[p] = O;
    for (int p = 0; p < S; p++) if (s.c[p] == att && !in[p]) { auto c = chain(p); unordered_set<int> o; for (int a2 : c) for (int d : NB) if (s.c[a2 + d] == O) o.insert(a2 + d); if (o.size() < 2) fail = true; }
    for (int p = 0; p < S; p++) if (s.c[p] == def && !in[p]) fail = true;
    if (fail || emp > 12 || emp < 3) { why("영역"); continue; }
    // 급소부터 보도록 대상에 가까운 순서로
    auto deg = [&](int p) { int n = 0; for (int d : NB) n += s.c[p + d] == E ? 2 : s.c[p + d] == def ? 1 : 0; return -n; };
    stable_sort(pts.begin(), pts.end(), [&](int a, int b) { return deg(a) < deg(b); });
    Solver V[2]; for (int i = 0; i < 2; i++) { V[i].def = def; V[i].tgt = best[0]; V[i].koWin = 1 + (i & 1); V[i].pts = pts; }
    auto win = [&](int i, const St& a, int t) { bool c = V[i].cap(a, t); return P.kill ? c : !c; };
    // 결과 비트: 두 가정에서 흑이 성공하는가
    auto res = [&](const St& a, int t) { int m = 0; for (int i = 0; i < 2; i++) m |= win(i, a, t) << i; return m; };
    auto put = [&](const St& a, int p, int c, St& n) { n = a; return V[c == B ? 0 : 1].play(n, p, c); }; // 자기가 패를 이기는 가정으로 합법 여부만
    auto legalRes = [&](const St& a, int p, int c, int& m) { m = 0; bool any = false; for (int i = 0; i < 2; i++) { St n = a; if (V[i].play(n, p, c)) { any = true; m |= win(i, n, 3 - c) << i; } else m |= (c == W) << i; } return any; };
    try {
      if (res(s, W) == 3) { why("손빼도됨"); continue; }
      vector<int> good;
      for (int p : pts) { int m; if (s.c[p] || !legalRes(s, p, B, m)) continue; if (m == 3) good.push_back(p); }
      if (good.size() != 1) { why(good.empty() ? "답없음" : "답여럿"); continue; }
      auto xy = [&](int p) { int x = p % WD - 1 + x0, y = p / WD - 1 + y0; return string(1, 'a' + x) + char('a' + y); };
      int count = 0;
      // 흑이 한 번 손을 빼도 성공이면 끝난 모양이다
      function<bool(const St&)> settled = [&](const St& a) {
        if (P.kill && a.c[best[0]] != W) return true;
        if (res(a, W) != 3) return false;
        for (int p : pts) { St n; if (a.c[p] == E && put(a, p, W, n) && res(n, W) != 3) return false; }
        return true;
      };
      // 흑 차례 마디. 돌려주는 값: 정답 수순의 흑 수
      function<string(const St&, int&, int)> node = [&](const St& a, int& depth, int lv) -> string {
        if (++count > 260 || lv > 9) throw Give();
        string out = "{"; bool first = true; depth = 0;
        for (int p : pts) {
          int m; if (a.c[p] != E || !legalRes(a, p, B, m)) continue;
          St n; if (!put(a, p, B, n)) continue;
          string v;
          if (m == 3) {
            int d = 1;
            if (settled(n)) v = "1";
            else {
              // 가장 버티는 백의 수: 흑이 손을 빼면 안 되고, 흑의 정답이 적은 수
              int bs = 1 << 30, bp = 0; St bn;
              for (int w2 : pts) { St k; if (n.c[w2] != E || !put(n, w2, W, k)) continue; if (P.kill ? k.c[best[0]] != W : k.c[best[0]] != B) continue; int rk = res(k, W); if (rk == 3) continue;
                int g2 = 0; bool ok = true; for (int p2 : pts) { int m2; if (k.c[p2] == E && legalRes(k, p2, B, m2) && m2 == 3) g2++; } if (!g2) ok = false; if (!ok) continue;
                int sc = g2 * 100 + (V[0].libs(k, w2) == 1 ? 50 : 0) - __builtin_popcount(3 ^ rk); if (sc < bs) { bs = sc; bp = w2; bn = k; } }
              if (!bp) v = "1";
              else { int dd; string sub = node(bn, dd, lv + 1); d = 1 + dd; v = "[\"" + xy(bp) + "\"," + sub + "]"; }
            }
            depth = max(depth, d);
          } else {
            // 틀린 수를 깨는 백의 수. 확실히 깨는 수를 먼저 찾는다
            int rp = 0, rm = 4; for (int w2 : pts) { int m2; if (n.c[w2] != E || !legalRes(n, w2, W, m2)) continue; int pc = __builtin_popcount(m2); if (pc < rm) { rm = pc; rp = w2; } }
            int pas = __builtin_popcount(res(n, B)); if (pas <= rm) { rp = pas < rm ? 0 : rp; }
            v = string("\"") + (rp ? xy(rp) : "") + (m ? "?" : "") + "\""; // ?: 패가 되는 수
          }
          out += (first ? "\"" : ",\"") + xy(p) + "\":" + v; first = false;
        }
        return out + "}";
      };
      int depth; string tree = node(s, depth, 0);
      bool rep = false; long nd = 0; for (auto& v : V) { rep |= v.rep; nd += v.nodes; }
      if (rep) { why("반복형"); continue; }
      string b, wh, t; for (int p = 0; p < S; p++) if (s.c[p] == B) b += xy(p); else if (s.c[p] == W) wh += xy(p);
      for (int p : best) t += xy(p);
      printf("{\"id\":\"%s\",\"kill\":%d,\"b\":\"%s\",\"w\":\"%s\",\"t\":\"%s\",\"a\":\"%s\",\"depth\":%d,\"empty\":%d,\"nodes\":%ld,\"tree\":%s}\n", P.name.c_str(), P.kill, b.c_str(), wh.c_str(), t.c_str(), xy(good[0]).c_str(), depth, emp, nd, tree.c_str());
      fflush(stdout);
    } catch (Give&) { why("한도"); }
  }
}
