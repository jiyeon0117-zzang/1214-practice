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
