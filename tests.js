// 인수분해 대결 – 테스트 (브라우저에서 tests.html을 열면 실행됩니다)

// ---------- 작은 테스트 도구 ----------
var __tests = [];
function test(name, fn) { __tests.push([name, fn]); }
function eq(actual, expected, msg) {
  var a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error((msg ? msg + ": " : "") + "기대 " + b + " / 실제 " + a);
}
function ok(cond, msg) { if (!cond) throw new Error(msg || "조건이 거짓"); }

window.addEventListener("load", async function () {
  var pass = 0, fail = 0, log = document.getElementById("log");
  function add(cls, text) { var d = document.createElement("div"); d.className = cls; d.textContent = text; log.appendChild(d); }
  for (var i = 0; i < __tests.length; i++) {
    try { await __tests[i][1](); pass++; add("pass", "✔ " + __tests[i][0]); }
    catch (e) { fail++; add("fail", "✘ " + __tests[i][0] + " — " + (e && e.message)); }
  }
  document.getElementById("summary").textContent = "통과 " + pass + " / 실패 " + fail;
});

// ---------- 문제 검증 도구 (테스트 전용) ----------
// "2x² + x − 3", "x(x − 1)", "(x + 1)²" 같은 식을 x 값으로 계산
function evalSide(expr, x) {
  var s = expr.replace(/−/g, "-").replace(/\s+/g, "");
  s = s.replace(/(\d)(?=[x(])/g, "$1*").replace(/([x)])(?=[(x\d])/g, "$1*");
  s = s.replace(/(\([^()]*\)|x|\d+)²/g, "Math.pow($1,2)");
  return Function("x", "return " + s + ";")(x);
}
function gcdT(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = b; b = a % b; a = t; } return a; }

// 문제 하나의 오류 목록 (빈 배열이면 통과)
function checkProblem(p) {
  var errs = [];
  try {
    var sides = p.식.split("=");
    if (sides.length !== 2) return ["식에 등호가 하나가 아님"];
    var f = function (x) { return evalSide(sides[0], x) - evalSide(sides[1], x); };
    var c = f(0), f1 = f(1), fm = f(-1);
    var a = (f1 + fm) / 2 - c, b = (f1 - fm) / 2;
    if (Math.abs(f(2) - (4 * a + 2 * b + c)) > 1e-9 || Math.abs(f(3) - (9 * a + 3 * b + c)) > 1e-9) errs.push("이차식이 아님");
    if (!(Math.abs(a) >= 1 && Math.abs(a) <= 6) || a !== Math.round(a)) errs.push("이차항 계수 범위 밖: " + a);
    var roots = [];
    p.해.forEach(function (s) {
      var m = /^(-?\d+)(?:\/(\d+))?$/.exec(s);
      if (!m) { errs.push("해 형식 오류: " + s); return; }
      var n = +m[1], d = m[2] ? +m[2] : 1;
      if (m[2]) {
        if (d < 2 || d > 6) errs.push("분모 범위 밖: " + s);
        if (gcdT(n, d) !== 1) errs.push("기약분수 아님: " + s);
      } else if (Math.abs(n) > 12) errs.push("정수 해 범위 밖: " + s);
      roots.push(n / d);
      if (Math.abs(f(n / d)) > 1e-9) errs.push("해가 식을 만족하지 않음: " + s);
    });
    var disc = b * b - 4 * a * c;
    if (Math.abs(disc) < 1e-9) { if (p.해.length !== 1) errs.push("중근인데 해가 1개가 아님"); }
    else if (disc > 0) { if (p.해.length !== 2 || Math.abs(roots[0] - roots[1]) < 1e-9) errs.push("서로 다른 두 해가 아님"); }
    else errs.push("실근이 없음");
    var parts = p.풀이.split("→"), last = parts[parts.length - 1].split("=");
    if (last.length !== 2 || Math.abs(evalSide(last[1], 0)) > 1e-9) errs.push("풀이 마지막 식의 우변이 0이 아님");
    else {
      var g = function (x) { return evalSide(last[0], x); };
      var k = f(0.37) / g(0.37);
      if (!isFinite(k) || Math.abs(k) < 1e-9) errs.push("풀이가 식과 맞지 않음");
      else [0, 1, -1, 2, 3, 0.5].forEach(function (x) {
        if (Math.abs(f(x) - k * g(x)) > 1e-9) errs.push("풀이를 전개하면 식과 다름(x=" + x + ")");
      });
    }
    if (["공통인수", "합차", "완전제곱식", "합곱", "계수", "정리"].indexOf(p.유형) < 0) errs.push("유형 이름 오류: " + p.유형);
  } catch (e) { errs.push("계산 오류: " + e.message); }
  return errs;
}

// ---------- Task 1: 문제 은행 ----------
test("문제 은행: 36문제, 유형마다 6개", function () {
  eq(PROBLEMS.length, 36);
  ["공통인수", "합차", "완전제곱식", "합곱", "계수", "정리"].forEach(function (t) {
    eq(PROBLEMS.filter(function (p) { return p.유형 === t; }).length, 6, t);
  });
});
test("문제 은행: 모든 문제가 수학적으로 맞음", function () {
  PROBLEMS.forEach(function (p, i) { eq(checkProblem(p), [], i + "번 " + p.식); });
});
test("문제 은행: 같은 식이 두 번 없음", function () {
  var seen = {};
  PROBLEMS.forEach(function (p) { ok(!seen[p.식], "중복: " + p.식); seen[p.식] = true; });
});
test("checkProblem은 맞는 문제를 통과시킴", function () {
  eq(checkProblem({ 유형: "정리", 식: "(x + 1)² = 3x + 7", 해: ["3", "-2"], 풀이: "x² − x − 6 = 0 → (x − 3)(x + 2) = 0" }), []);
  eq(checkProblem({ 유형: "계수", 식: "2x² + x − 3 = 0", 해: ["1", "-3/2"], 풀이: "(x − 1)(2x + 3) = 0" }), []);
});
test("checkProblem은 틀린 문제를 잡아냄", function () {
  ok(checkProblem({ 유형: "합곱", 식: "x² − x − 6 = 0", 해: ["3", "2"], 풀이: "(x − 3)(x + 2) = 0" }).length > 0, "틀린 해");
  ok(checkProblem({ 유형: "합곱", 식: "x² − x − 6 = 0", 해: ["3", "-2"], 풀이: "(x − 3)(x − 2) = 0" }).length > 0, "틀린 풀이");
  ok(checkProblem({ 유형: "완전제곱식", 식: "x² − 6x + 9 = 0", 해: ["3", "3"], 풀이: "(x − 3)² = 0" }).length > 0, "중근을 두 번");
  ok(checkProblem({ 유형: "합차", 식: "4x² − 36 = 0", 해: ["3", "-6/2"], 풀이: "4(x + 3)(x − 3) = 0" }).length > 0, "기약분수 아님");
});

// ---------- Task 2: 채점 규칙 ----------
var TP = { 유형: "계수", 식: "2x² + x − 3 = 0", 해: ["1", "-3/2"], 풀이: "(x − 1)(2x + 3) = 0" };
var TD = { 유형: "완전제곱식", 식: "x² − 6x + 9 = 0", 해: ["3"], 풀이: "(x − 3)² = 0" };
var TZ = { 유형: "공통인수", 식: "x² − 7x = 0", 해: ["0", "7"], 풀이: "x(x − 7) = 0" };
function I(a) { return { mode: "int", a: a }; }
function F(a, b) { return { mode: "frac", a: a, b: b }; }
function G(single, slots, p) { return QQ.gradeAnswer({ single: single, slots: slots }, p); }

test("parseRoot", function () {
  eq(QQ.parseRoot("3"), { n: 3, d: 1 });
  eq(QQ.parseRoot("-3/2"), { n: -3, d: 2 });
});
test("채점: 정답·순서 무관", function () {
  eq(G(false, [I("1"), F("-3", "2")], TP).result, "correct");
  eq(G(false, [F("-3", "2"), I("1")], TP).result, "correct");
});
test("채점: 오답", function () { eq(G(false, [I("1"), F("3", "2")], TP).result, "wrong"); });
test("채점: 빈 칸·부호만", function () {
  eq(G(false, [I(""), I("1")], TP).result, "blank");
  eq(G(false, [I("-"), I("1")], TP).result, "blank");
  eq(G(false, [F("-3", ""), I("1")], TP).result, "blank");
});
test("채점: 기약분수 아님(멈춤 없음)", function () {
  eq(G(false, [I("1"), F("-6", "4")], TP).result, "notReduced");
  eq(G(false, [I("1"), F("3", "-2")], TP).result, "notReduced");
  eq(G(false, [F("2", "2"), F("-3", "2")], TP).result, "notReduced");
  eq(G(false, [F("1", "1"), F("-3", "2")], TP).result, "notReduced");
  eq(G(false, [I("1"), F("-3", "0")], TP).result, "notReduced");
});
test("채점: 중근", function () {
  eq(G(true, [I("3")], TD).result, "correct");
  var r = G(false, [I("3"), I("3")], TD); eq(r.result, "wrong"); eq(r.hint, "checkDouble");
  eq(G(true, [I("1")], TP).result, "wrong");
});
test("채점: -0, 007", function () {
  eq(G(false, [I("-0"), I("007")], TZ).result, "correct");
});
test("채점: 문구", function () {
  eq(QQ.MSG.blank, "빈 칸이 있어요.");
  eq(QQ.MSG.notReduced, "기약분수로 입력해 주세요.");
  eq(QQ.MSG.checkDouble, "해가 하나뿐인지 확인해 보세요.");
  eq(QQ.MSG.slower, "상대가 조금 더 빨랐어요!");
});

// ---------- Task 3: 대결 규칙 · 순서 · 시간 · 컴퓨터 ----------
function runResults(list) {
  var s = QQ.newState(), last;
  list.forEach(function (b) { last = QQ.applyResult(s, b); s = last.state; });
  return { s: s, last: last };
}
test("공격 10, 3연속 발차기 20 후 연속 0", function () {
  var r = runResults(["p1", "p1", "p1"]);
  eq(r.s.hp.p2, 60); eq(r.s.streak.p1, 0); ok(r.last.kick, "발차기"); eq(r.last.dmg, 20);
  eq(runResults(["p1", "p1", "p1", "p1"]).s.streak.p1, 1);
});
test("applyResult는 원래 state를 바꾸지 않음", function () {
  var s = QQ.newState(); QQ.applyResult(s, "p1"); eq(s, QQ.newState());
});
test("상대가 맞히면 내 연속 0, 시간 초과면 둘 다 0", function () {
  var r = runResults(["p1", "p1", "p2"]); eq(r.s.streak, { p1: 0, p2: 1 }); eq(r.s.hp.p1, 90);
  eq(runResults(["p1", "p2", "timeout"]).s.streak, { p1: 0, p2: 0 });
  eq(runResults(["timeout"]).last.dmg, 0);
});
test("체력은 0 아래로 안 내려가고 승자 판정", function () {
  var r = runResults(["p1", "p1", "p1", "p1", "p1", "p1", "p1", "p1", "p1"]);
  eq(r.s.hp.p2, 0); eq(QQ.winner(r.s), "p1"); eq(QQ.winner(QQ.newState()), null);
});
test("replay는 applyResult를 차례로 적용한 것과 같음", function () {
  eq(QQ.replay([{ by: "p1", at: 0 }, { by: "timeout", at: 0 }, { by: "p2", at: 0 }]), runResults(["p1", "timeout", "p2"]).s);
});
test("makeOrder는 0..35를 한 번씩, problemAt은 다 쓰면 처음부터", function () {
  var o = QQ.makeOrder(36, Math.random);
  eq(o.slice().sort(function (a, b) { return a - b; }), Array.from({ length: 36 }, function (_, i) { return i; }));
  eq(QQ.problemAt(o, 36), o[0]);
});
test("questionStart: 공격 뒤 3초, 시간 초과 뒤 5초", function () {
  eq(QQ.questionStart(1000, [], 0), 1000);
  eq(QQ.questionStart(1000, [{ by: "p1", at: 9000 }], 1), 12000);
  eq(QQ.questionStart(1000, [{ by: "p1", at: 9000 }, { by: "timeout", at: 72000 }], 2), 77000);
  eq(QQ.QUESTION_MS, 60000); eq(QQ.STUN_MS, 3000);
});
test("cpuPlan", function () {
  var seq = function (a) { var i = 0; return function () { return a[i++]; }; };
  eq(QQ.cpuPlan("normal", seq([0.5, 0.9])), { wrongAt: null, correctAt: 25000 });
  eq(QQ.cpuPlan("easy", seq([0, 0.1])), { wrongAt: 30000, correctAt: 30000 + 3000 + 12000 });
  eq(QQ.cpuPlan("hard", seq([1, 0.04])).wrongAt, 18750);
});
test("방 번호 4자리, 동물 6종", function () {
  eq(QQ.makeRoomCode(function () { return 0; }), "1000");
  eq(QQ.makeRoomCode(function () { return 0.99999; }), "9999");
  eq(QQ.ANIMALS, ["🐯", "🐻", "🦊", "🐰", "🐼", "🐸"]);
});

// ---------- Task 4: 결과 기록 (이미 결과가 난 문제는 무시) ----------
test("recordResult: 현재 문제에만 한 번 기록", function () {
  var results = [];
  eq(QQ.recordResult(results, 0, { by: "p1", at: 1 }), true);
  eq(QQ.recordResult(results, 0, { by: "p2", at: 2 }), false);        // 늦은 정답
  eq(QQ.recordResult(results, 0, { by: "timeout", at: 3 }), false);   // 늦은 시간 초과
  eq(QQ.recordResult(results, 2, { by: "p1", at: 4 }), false);        // 아직 아닌 문제
  eq(results.length, 1); eq(results[0].by, "p1");
});
test("화면 코드는 테스트 페이지에서 시작하지 않음", function () {
  ok(!document.getElementById("app"), "tests.html에는 #app이 없어야 함");
});

// ---------- Task 5: 친구 대결 방 관리 (가짜 서버) ----------
// FakeNet: 여러 기기가 함께 쓰는 메모리 데이터베이스 흉내 (Net 인터페이스와 같은 모양)
//  · FakeNet()            새 서버 + 기기 하나
//  · net.peer()           같은 서버에 붙은 다른 기기
//  · { lag: true }        다른 기기가 쓴 값이 조금 늦게 도착 (실제 Firebase처럼)
function FakeNet(shared, opts) {
  var db = shared ? shared._db : { store: {}, t: 5000000, clients: [] };
  var lag = !!(opts && opts.lag);
  var me = { view: null, watchers: [], disc: [], conn: [] };
  db.clients.push(me);
  function clone(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }
  function parts(p) { return p.split("/").filter(Boolean); }
  function getIn(root, p) { var cur = root; parts(p).forEach(function (k) { cur = cur == null ? null : cur[k]; }); return cur === undefined ? null : cur; }
  function setIn(root, p, v) {
    var ks = parts(p), cur = root;
    for (var i = 0; i < ks.length - 1; i++) { if (cur[ks[i]] == null || typeof cur[ks[i]] !== "object") cur[ks[i]] = {}; cur = cur[ks[i]]; }
    if (v === null || v === undefined) delete cur[ks[ks.length - 1]]; else cur[ks[ks.length - 1]] = clone(v);
  }
  function fire(c) { c.watchers.slice().forEach(function (w) { w.cb(clone(getIn(c.view, w.path))); }); }
  function deliver(c) { c.view = clone(db.store); fire(c); }
  me.view = clone(db.store);
  // 서버에 쓰기: 내 화면에는 바로, 다른 기기에는 (lag이면) 조금 뒤에
  function write(pairs, from) {
    pairs.forEach(function (pv) { setIn(db.store, pv[0], pv[1]); });
    db.clients.forEach(function (c) {
      if (c === from && lag) { pairs.forEach(function (pv) { setIn(c.view, pv[0], pv[1]); }); fire(c); }
      else if (c !== from && c.lag) setTimeout(function () { deliver(c); }, 5);
      else deliver(c);
    });
  }
  me.lag = lag;
  var net = {
    _db: db,
    // 지켜보는(watch) 곳이면 기기에 있는 값, 아니면 서버 값 (Firebase once()와 같음)
    get: function (p) {
      var cached = lag && me.watchers.some(function (w) { return p === w.path || p.indexOf(w.path + "/") === 0; });
      return Promise.resolve(clone(getIn(cached ? me.view : db.store, p)));
    },
    set: function (p, v) { write([[p, v]], me); return Promise.resolve(); },
    update: function (p, obj) { write(Object.keys(obj).map(function (k) { return [p + "/" + k, obj[k]]; }), me); return Promise.resolve(); },
    remove: function (p) { write([[p, null]], me); return Promise.resolve(); },
    watch: function (p, cb) { var w = { path: p, cb: cb }; me.watchers.push(w); cb(clone(getIn(me.view, p))); return function () { var i = me.watchers.indexOf(w); if (i >= 0) me.watchers.splice(i, 1); }; },
    claim: function (p, v) { if (getIn(db.store, p) != null) return Promise.resolve(false); write([[p, v]], me); return Promise.resolve(true); },
    now: function () { return db.t; },
    onDisconnectSet: function (p, v) { me.disc.push([p, v]); },
    cancelDisconnect: function (p) { me.disc = me.disc.filter(function (d) { return d[0] !== p && d[0].indexOf(p + "/") !== 0; }); },
    onConnected: function (cb) { me.conn.push(cb); cb(true); return function () { var i = me.conn.indexOf(cb); if (i >= 0) me.conn.splice(i, 1); }; },
    // 테스트 도우미
    peer: function (o) { return FakeNet(net, o); },
    advance: function (ms) { db.t += ms; },
    disconnect: function () { var d = me.disc; me.disc = []; if (d.length) write(d, null); me.conn.slice().forEach(function (cb) { cb(false); }); },
    reconnect: function () { me.conn.slice().forEach(function (cb) { cb(true); }); }
  };
  return net;
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

test("방 만들기 → 들어가기 → 꽉 참 / 없는 방", async function () {
  var net = FakeNet(); Online.use(net);
  var code = await Online.createRoom("🐯"); ok(/^\d{4}$/.test(code), "4자리: " + code);
  eq(await Online.joinRoom(code, "🐻"), "ok");
  eq(await Online.joinRoom(code, "🦊"), "full");
  eq(await Online.joinRoom(code === "1234" ? "4321" : "1234", "🦊"), "notFound");
  var room = await net.get("rooms/" + code);
  eq(room.order.length, 36); ok(room.startAt >= net.now() + 3000, "startAt은 3초 뒤");
  eq(room.players.p1.animal, "🐯"); eq(room.players.p2.animal, "🐻");
});
test("claim race: 둘이 동시에 맞혀도 한 명만", async function () {
  var net = FakeNet(); Online.use(net); var code = await Online.createRoom("🐯"); await Online.joinRoom(code, "🐻");
  var a = Online.claim(code, 0, "p1"), b = Online.claim(code, 0, "p2");
  eq([await a, await b], [true, false]);
  eq(Online.resultsArray(await net.get("rooms/" + code))[0].by, "p1");
});
test("claim after result: 결과가 난 문제에 시간 초과·늦은 정답 무시", async function () {
  var net = FakeNet(); Online.use(net); var code = await Online.createRoom("🐯"); await Online.joinRoom(code, "🐻");
  eq(await Online.claim(code, 0, "p2"), true);
  eq(await Online.timeout(code, 0), false);
  eq(await Online.claim(code, 0, "p1"), false);
  eq(Online.resultsArray(await net.get("rooms/" + code)).length, 1);
});
test("resultsArray: 순서대로, 중간이 비면 거기까지", function () {
  eq(Online.resultsArray(null), []);
  eq(Online.resultsArray({ results: { 0: { by: "p1", at: 1 }, 1: { by: "p2", at: 2 }, 3: { by: "p1", at: 3 } } }).map(function (r) { return r.by; }), ["p1", "p2"]);
  eq(Online.resultsArray({ results: [{ by: "p1", at: 1 }] }).length, 1);
});
test("한 판 더: 둘 다 눌러야 새 판", async function () {
  var net = FakeNet(); Online.use(net); var code = await Online.createRoom("🐯"); await Online.joinRoom(code, "🐻");
  await Online.claim(code, 0, "p1");
  var r1 = Online.rematch(code, "p1");   // 상대가 누를 때까지 기다림
  await sleep(10);
  var room = await net.get("rooms/" + code); eq(room.round, 1); eq(Online.resultsArray(room).length, 1);
  net.advance(10000);
  await Online.rematch(code, "p2"); await r1;
  room = await net.get("rooms/" + code);
  eq(room.round, 2); eq(Online.resultsArray(room), []); eq(room.rematch || null, null);
  ok(room.startAt >= net.now() + 3000, "새 판 시작은 3초 뒤"); eq(room.order.length, 36);
});
test("연결 끊김 표시", async function () {
  var a = FakeNet(), b = a.peer();
  Online.use(a); var code = await Online.createRoom("🐯");
  Online.use(b); await Online.joinRoom(code, "🐻");
  b.disconnect();
  var room = await a.get("rooms/" + code); eq(room.players.p2.online, false); eq(room.players.p1.online, true);
});

// ---------- 코드 리뷰 반영 ----------
test("리뷰1: Firebase 판정 기록은 서버가 확정한 뒤에만 화면에 반영 (applyLocally=false)", async function () {
  var saved = window.firebase, seen = null;
  function ref(p) { return { on: function () {}, transaction: function (fn, done, local) { seen = { p: p, local: local }; return Promise.resolve({ committed: true }); } }; }
  window.firebase = { apps: [1], database: function () { return { ref: ref }; } };
  try {
    var n = FirebaseNet({});
    eq(await n.claim("rooms/1234/results/0", { by: "p1" }), true);
    eq(seen.local, false);
  } finally { window.firebase = saved; }
});
test("리뷰2: 잠깐 끊겼다 다시 연결되면 다시 online, 또 끊기면 다시 offline", async function () {
  var a = FakeNet(), b = a.peer();
  Online.use(a); var code = await Online.createRoom("🐯");
  Online.use(b); await Online.joinRoom(code, "🐻");
  b.disconnect(); eq((await a.get("rooms/" + code)).players.p2.online, false);
  b.reconnect();  eq((await a.get("rooms/" + code)).players.p2.online, true);
  b.disconnect(); eq((await a.get("rooms/" + code)).players.p2.online, false);
  Online.use(b); await Online.leave(code, "p2");
});
test("리뷰3·12: 두 기기가 [한 판 더]를 동시에 눌러도 (서버 지연이 있어도) 새 판이 한 번만 시작", async function () {
  var a = FakeNet(null, { lag: true }), b = a.peer({ lag: true });
  Online.use(a); var code = await Online.createRoom("🐯");
  Online.use(b); await Online.joinRoom(code, "🐻");
  var ua = a.watch("rooms/" + code, function () {}), ub = b.watch("rooms/" + code, function () {});   // 화면처럼 방을 지켜봄
  await sleep(20);
  Online.use(a); var ra = Online.rematch(code, "p1");
  Online.use(b); var rb = Online.rematch(code, "p2");
  var done = await Promise.race([Promise.all([ra, rb]), sleep(300).then(function () { return "멈춤"; })]);
  ok(done !== "멈춤", "둘 다 기다리기만 하면 안 됨");
  eq(done.filter(Boolean).length, 1, "초기화는 한 번만");
  await sleep(20);
  var room = await a.get("rooms/" + code); eq(room.round, 2); eq(room.rematch || null, null);
  ua(); ub();
});
test("리뷰5: 기다리던 방장이 끊기면 방이 지워짐", async function () {
  var a = FakeNet(); Online.use(a); var code = await Online.createRoom("🐯");
  a.disconnect();
  eq(await a.get("rooms/" + code), null);
});
test("리뷰5: 방장이 없는 방(오프라인·껍데기)에는 들어갈 수 없음", async function () {
  var a = FakeNet(); Online.use(a);
  await a.set("rooms/1111", { createdAt: a.now(), round: 1, order: [0], players: { p1: { animal: "🐯", online: false } } });
  await a.set("rooms/2222", { players: { p1: { online: false } } });
  eq(await Online.joinRoom("1111", "🐻"), "notFound");
  eq(await Online.joinRoom("2222", "🐻"), "notFound");
});
test("리뷰5: 방장이 나간 뒤 끊겨도 빈 방 껍데기가 다시 생기지 않음", async function () {
  var a = FakeNet(), b = a.peer();
  Online.use(a); var code = await Online.createRoom("🐯");
  Online.use(b); await Online.joinRoom(code, "🐻");
  Online.use(a); Online.presence(code, "p1", false);   // 대결 시작
  await Online.leave(code, "p1");
  a.disconnect();
  eq(await a.get("rooms/" + code), null);
});
test("리뷰5: 연결이 끊겨 끝나면 역할과 상관없이 방을 지움", async function () {
  var a = FakeNet(), b = a.peer();
  Online.use(a); var code = await Online.createRoom("🐯");
  Online.use(b); await Online.joinRoom(code, "🐻");
  await Online.close(code);
  eq(await a.get("rooms/" + code), null);
});
test("리뷰4: Firebase 파일은 화면이 뜬 뒤 차례로(async) 불러옴", async function () {
  var added = [];
  var fakeDoc = { head: { appendChild: function (s) { added.push(s); setTimeout(function () { s.onload(); }, 1); } },
                  createElement: function () { return {}; } };
  var p = OnlineUI.loadScripts(["a.js", "b.js"], fakeDoc);
  eq(added.length, 1, "두 번째는 첫 번째가 끝난 뒤");
  eq(await p, true);
  eq(added.map(function (s) { return s.src; }), ["a.js", "b.js"]);
  ok(added[0].async, "async");
  var bad = { head: { appendChild: function (s) { setTimeout(function () { s.onerror(); }, 1); } }, createElement: function () { return {}; } };
  eq(await OnlineUI.loadScripts(["x.js"], bad), false);
});
test("나가기: 방장이 나가면 방 삭제, 손님이 나가면 오프라인 표시", async function () {
  var net = FakeNet(); Online.use(net); var code = await Online.createRoom("🐯"); await Online.joinRoom(code, "🐻");
  await Online.leave(code, "p2"); eq((await net.get("rooms/" + code)).players.p2.online, false);
  await Online.leave(code, "p1"); eq(await net.get("rooms/" + code), null);
});
test("오래된 방 번호는 다시 쓸 수 있음", async function () {
  var net = FakeNet(); Online.use(net, function () { return 0; });   // 방 번호가 항상 1000
  await net.set("rooms/1000", { createdAt: net.now() - 3 * 60 * 60 * 1000, round: 1 });
  eq(await Online.createRoom("🐯"), "1000");
  eq((await net.get("rooms/1000")).players.p1.animal, "🐯");
});
test("방 번호가 겹치면 다른 번호", async function () {
  var seq = [0, 0, 0.5], i = 0; var net = FakeNet();
  Online.use(net, function () { return i < seq.length ? seq[i++] : 0.3; });
  await net.set("rooms/1000", { createdAt: net.now(), round: 1 });
  var code = await Online.createRoom("🐯"); ok(code !== "1000", "다른 번호: " + code);
});

// ---------------- 시트 수합 ----------------
test("시트: 학생 답을 글로 바꿈 (정수·분수·중근)", function () {
  eq(QQ.studentAnswer({ single: false, slots: [{ mode: "int", a: "2" }, { mode: "int", a: "-3" }] }), "x = 2, x = −3");
  eq(QQ.studentAnswer({ single: false, slots: [{ mode: "int", a: "1" }, { mode: "frac", a: "-6", b: "4" }] }), "x = 1, x = −6/4");
  eq(QQ.studentAnswer({ single: true, slots: [{ mode: "int", a: "3" }, { mode: "int", a: "" }] }), "x = 3 (중근)");
});
test("시트: 한 줄 만들기 — 결과 O / X / 약분 안 함, 빈칸은 안 보냄", function () {
  var p = { 유형: "합곱", 식: "x² − x − 6 = 0", 해: ["3", "-2"] };
  var read = { single: false, slots: [{ mode: "int", a: "3" }, { mode: "int", a: "-2" }] };
  var who = { cls: "3", num: "12" };
  eq(QQ.sheetRow(who, "컴퓨터(보통)", 12, p, read, { result: "correct" }),
     { class: "3", number: "12", mode: "컴퓨터(보통)", pno: 13, type: "합곱", eq: "x² − x − 6 = 0", answer: "x = 3, x = −2", result: "O" });
  eq(QQ.sheetRow(who, "친구", 0, p, read, { result: "wrong" }).result, "X");
  eq(QQ.sheetRow(who, "친구", 0, p, read, { result: "notReduced" }).result, "약분 안 함");
  eq(QQ.sheetRow(who, "친구", 0, p, read, { result: "blank" }), null);
});
test("시트: 대결 종류 글자", function () {
  eq(QQ.modeLabel("cpu", "easy"), "컴퓨터(쉬움)");
  eq(QQ.modeLabel("cpu", "hard"), "컴퓨터(어려움)");
  eq(QQ.modeLabel("online"), "친구");
});
test("시트: 반·번호 확인 (1~2자리 숫자)", function () {
  ok(QQ.whoOk({ cls: "3", num: "12" }));
  ok(!QQ.whoOk({ cls: "", num: "12" }));
  ok(!QQ.whoOk({ cls: "3", num: "가" }));
  ok(!QQ.whoOk({ cls: "0", num: "5" }));
});
