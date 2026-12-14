// ============================================================
//  인수분해 대결 – 게임 동작
//  1) QQ 규칙 함수(채점·대결 규칙·시간 계산)  ← 화면과 분리, tests.html에서 테스트
//  2) 입력칸·숫자판  3) 연습장  4) 화면 전환  5) 대결 화면  6) 컴퓨터 대결
// ============================================================

// ------------------------------------------------------------
// 1) QQ 규칙 함수
// ------------------------------------------------------------
var QQ = {};

QQ.MSG = {
  blank: "빈 칸이 있어요.",
  notReduced: "기약분수로 입력해 주세요.",
  checkDouble: "해가 하나뿐인지 확인해 보세요.",
  slower: "상대가 조금 더 빨랐어요!"
};

QQ.gcd = function (a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { var t = b; b = a % b; a = t; }
  return a;
};

// "3" → {n:3, d:1}, "-3/2" → {n:-3, d:2}
QQ.parseRoot = function (s) {
  var parts = String(s).split("/");
  return { n: +parts[0], d: parts.length > 1 ? +parts[1] : 1 };
};

function qqInt(s) {
  s = String(s == null ? "" : s).trim();
  return /^-?\d+$/.test(s) ? +s : null;   // "", "-" → null(빈 칸)
}

// input = {single, slots:[{mode:"int", a} | {mode:"frac", a, b}]}
// 결과: {result: "correct"|"wrong"|"blank"|"notReduced", hint?: "checkDouble"}
QQ.gradeAnswer = function (input, problem) {
  var slots = input.single ? input.slots.slice(0, 1) : input.slots.slice(0, 2);
  var vals = [], i;
  // (1) 빈 칸
  for (i = 0; i < slots.length; i++) {
    var s = slots[i], n = qqInt(s.a), d = s.mode === "frac" ? qqInt(s.b) : 1;
    if (n === null || d === null) return { result: "blank" };
    vals.push({ n: n, d: d, frac: s.mode === "frac" });
  }
  // (2) 분수 칸 형식: 분모 0·음수·1, 약분 가능
  for (i = 0; i < vals.length; i++) {
    var v = vals[i];
    if (v.frac && (v.d <= 1 || QQ.gcd(v.n, v.d) !== 1)) return { result: "notReduced" };
  }
  // (3) 값 비교 (교차곱으로 정확히)
  var ans = problem.해.map(QQ.parseRoot);
  function same(x, y) { return x.n * y.d === y.n * x.d; }
  var ok = vals.length === ans.length &&
    (vals.length === 1 ? same(vals[0], ans[0])
      : (same(vals[0], ans[0]) && same(vals[1], ans[1])) || (same(vals[0], ans[1]) && same(vals[1], ans[0])));
  if (ok) return { result: "correct" };
  if (ans.length === 1 && vals.length === 2 && same(vals[0], vals[1])) return { result: "wrong", hint: "checkDouble" };
  return { result: "wrong" };
};

// ---- 대결 규칙 ----
QQ.HP = 100; QQ.HIT = 10; QQ.KICK = 20; QQ.KICK_STREAK = 3;
QQ.QUESTION_MS = 60000;   // 문제마다 제한 시간
QQ.STUN_MS = 3000;        // 오답 멈춤
QQ.AFTER_HIT_MS = 3000;   // 공격 뒤 다음 문제까지
QQ.AFTER_TIMEOUT_MS = 5000; // 시간 초과 뒤(정답·해설 표시) 다음 문제까지
QQ.ANIMALS = ["🐯", "🐻", "🦊", "🐰", "🐼", "🐸"];

QQ.newState = function () { return { hp: { p1: QQ.HP, p2: QQ.HP }, streak: { p1: 0, p2: 0 } }; };

// by: "p1" | "p2" | "timeout" → {state(새 객체), dmg, kick}
QQ.applyResult = function (state, by) {
  var s = { hp: { p1: state.hp.p1, p2: state.hp.p2 }, streak: { p1: state.streak.p1, p2: state.streak.p2 } };
  if (by === "timeout") { s.streak.p1 = 0; s.streak.p2 = 0; return { state: s, dmg: 0, kick: false }; }
  var other = by === "p1" ? "p2" : "p1";
  s.streak[by]++; s.streak[other] = 0;
  var kick = s.streak[by] >= QQ.KICK_STREAK, dmg = kick ? QQ.KICK : QQ.HIT;
  if (kick) s.streak[by] = 0;
  s.hp[other] = Math.max(0, s.hp[other] - dmg);
  return { state: s, dmg: dmg, kick: kick };
};

QQ.replay = function (results) {
  var s = QQ.newState();
  results.forEach(function (r) { s = QQ.applyResult(s, r.by).state; });
  return s;
};

QQ.winner = function (state) {
  if (state.hp.p2 <= 0) return "p1";
  if (state.hp.p1 <= 0) return "p2";
  return null;
};

// ---- 문제 순서 ----
QQ.makeOrder = function (n, rng) {
  var o = [], i;
  for (i = 0; i < n; i++) o.push(i);
  for (i = n - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
  return o;
};
QQ.problemAt = function (order, q) { return order[q % order.length]; };

// ---- 시간 계산: 기기 안에서 초를 세지 않고, 시작 시각 기준으로 매번 계산 ----
QQ.questionStart = function (startAt, results, q) {
  if (q === 0) return startAt;
  var prev = results[q - 1];
  return prev.at + (prev.by === "timeout" ? QQ.AFTER_TIMEOUT_MS : QQ.AFTER_HIT_MS);
};

// ---- 컴퓨터 ----
QQ.CPU = { easy: { base: 40, miss: 0.30 }, normal: { base: 25, miss: 0.15 }, hard: { base: 15, miss: 0.05 } };
QQ.cpuPlan = function (level, rng) {
  var c = QQ.CPU[level], t = c.base * (0.75 + 0.5 * rng()) * 1000;
  if (rng() < c.miss) return { wrongAt: t, correctAt: t + QQ.STUN_MS + c.base * 300 };
  return { wrongAt: null, correctAt: t };
};

QQ.makeRoomCode = function (rng) { return String(1000 + Math.floor(rng() * 9000)); };
