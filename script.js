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

// 결과 목록에 q번 문제의 결과를 한 번만 기록 (이미 났거나 아직 아닌 문제면 false)
QQ.recordResult = function (results, q, entry) {
  if (results.length !== q) return false;
  results.push(entry);
  return true;
};

// 정답 보여 주기: "x = 1 또는 x = −3/2", 중근이면 "x = 3 (중근)"
QQ.formatAnswer = function (problem) {
  var xs = problem.해.map(function (s) { return "x = " + s.replace("-", "−"); });
  return xs.length === 1 ? xs[0] + " (중근)" : xs.join(" 또는 ");
};

// ---- 시트 수합용 ----
// 학생이 낸 답을 글로: "x = 2, x = −3" / "x = −6/4" / "x = 3 (중근)"
QQ.studentAnswer = function (read) {
  function one(s) { var v = s.mode === "int" ? s.a : s.a + "/" + s.b; return "x = " + v.replace("-", "−"); }
  return read.single ? one(read.slots[0]) + " (중근)" : one(read.slots[0]) + ", " + one(read.slots[1]);
};
// 시트에 보낼 한 줄 (키는 Code.gs의 FIELDS와 같음). 빈칸 제출이면 null
QQ.sheetRow = function (who, mode, index, problem, read, grade) {
  var result = { correct: "O", wrong: "X", notReduced: "약분 안 함" }[grade.result];
  if (!result) return null;
  return { class: who.cls, number: who.num, mode: mode, pno: index + 1, type: problem.유형, eq: problem.식,
           answer: QQ.studentAnswer(read), result: result };
};
QQ.modeLabel = function (mode, level) {
  return mode === "cpu" ? "컴퓨터(" + ({ easy: "쉬움", normal: "보통", hard: "어려움" }[level] || "") + ")" : "친구";
};
QQ.whoOk = function (who) { return /^[1-9][0-9]?$/.test(who.cls) && /^[1-9][0-9]?$/.test(who.num); };

// ------------------------------------------------------------
// 시트로 보내기 — [공격!]을 누를 때마다 한 줄 (게임은 기다리지 않음)
// ------------------------------------------------------------
// 선생님이 받은 웹 앱 주소(끝이 /exec)를 여기에 넣는다
const SUBMIT_URL = 'https://script.google.com/macros/s/AKfycbwP8RJ7pgDaaxxBYcz_yJDsnoOcoUo9dFR2ZQjS84sUNPVHgEWbBjofgNR4CrSwZ3tnKw/exec';

var Sheet = {
  send: function (row) {
    if (!row || !/^https:\/\/script\.google\.com\/.+\/exec$/.test(SUBMIT_URL)) return;
    var body = new URLSearchParams();
    Object.keys(row).forEach(function (k) { body.append(k, row[k]); });
    fetch(SUBMIT_URL, { method: "POST", mode: "no-cors", body: body }).catch(function () {});   // 실패해도 게임은 계속
  }
};

// ------------------------------------------------------------
// 2) 입력칸 · 숫자판
// ------------------------------------------------------------
var Input = {
  current: null,
  els: null,
  init: function () {
    var self = this;
    this.els = { slot1: byId("slot1"), slot2: byId("slot2"), double: byId("double"), orPart: byId("orPart") };
    this.els.double.onchange = function () { self.els.orPart.style.display = this.checked ? "none" : ""; self.focusFirst(); };
    document.addEventListener("focusin", function (e) { if (e.target.classList && e.target.classList.contains("box") && e.target.closest("#qcard")) self.current = e.target; });
    Array.prototype.forEach.call(byId("keys").querySelectorAll("button"), function (btn) {
      btn.addEventListener("mousedown", function (e) { e.preventDefault(); });   // 칸 포커스 유지
      btn.addEventListener("click", function () { self.key(btn.dataset.act || btn.textContent); });
    });
    // PC 키보드
    document.addEventListener("keydown", function (e) {
      if (!Screens.is("duel")) return;
      var k = e.key;
      if (/^[0-9]$/.test(k)) self.key(k);
      else if (k === "-" || k === "Subtract") self.key("minus");
      else if (k === "Backspace") self.key("back");
      else if (k === "Tab") self.key("next");
      else if (k === "Enter") self.key("submit");
      else return;
      e.preventDefault();
    });
  },
  makeSlot: function (el, mode) {
    var self = this;
    el.innerHTML = mode === "int"
      ? '<input class="box" readonly inputmode="none">'
      : '<span class="frac"><input class="box" readonly inputmode="none" placeholder="분자"><span class="bar"></span><input class="box" readonly inputmode="none" placeholder="분모"></span>';
    var t = document.createElement("span");
    t.className = "toggle";
    t.innerHTML = '<button type="button" class="' + (mode === "int" ? "on" : "") + '">정수</button><button type="button" class="' + (mode === "frac" ? "on" : "") + '">분수</button>';
    t.children[0].onclick = function () { self.makeSlot(el, "int"); el.querySelector("input").focus(); };
    t.children[1].onclick = function () { self.makeSlot(el, "frac"); el.querySelector("input").focus(); };
    el.appendChild(t);
    el.dataset.mode = mode;
  },
  reset: function () {
    this.makeSlot(this.els.slot1, "int");
    this.makeSlot(this.els.slot2, "int");
    this.els.double.checked = false;
    this.els.orPart.style.display = "";
    this.current = null;
  },
  boxes: function () {
    return Array.prototype.filter.call(document.querySelectorAll("#qcard input.box"), function (b) { return b.offsetParent !== null; });
  },
  focusFirst: function () { var b = this.boxes()[0]; if (b) { b.focus(); this.current = b; } },
  key: function (k) {
    if (k === "submit") { Duel.submit(); return; }
    if (!Duel.canType()) return;
    if (!this.current || this.current.offsetParent === null) { this.focusFirst(); if (k === "next") return; }
    var c = this.current;
    if (k === "back") c.value = c.value.slice(0, -1);
    else if (k === "minus") c.value = c.value.charAt(0) === "-" ? c.value.slice(1) : "-" + c.value;
    else if (k === "next") { var all = this.boxes(), i = all.indexOf(c); this.current = all[(i + 1) % all.length]; this.current.focus(); }
    else if (/^[0-9]$/.test(k) && c.value.replace("-", "").length < 3) c.value += k;
  },
  read: function () {
    function slot(el) {
      var ins = el.querySelectorAll("input");
      return el.dataset.mode === "int" ? { mode: "int", a: ins[0].value } : { mode: "frac", a: ins[0].value, b: ins[1].value };
    }
    return { single: this.els.double.checked, slots: [slot(this.els.slot1), slot(this.els.slot2)] };
  }
};

// ------------------------------------------------------------
// 3) 연습장
// ------------------------------------------------------------
var Pad = {
  init: function () {
    var pad = byId("pad"), ctx = pad.getContext("2d"), drawing = false, mode = "pen";
    this.pad = pad; this.ctx = ctx;
    pad.addEventListener("pointerdown", function (e) { drawing = true; ctx.beginPath(); ctx.moveTo(e.offsetX, e.offsetY); pad.setPointerCapture(e.pointerId); e.preventDefault(); });
    pad.addEventListener("pointermove", function (e) {
      if (!drawing) return;
      ctx.globalCompositeOperation = mode === "pen" ? "source-over" : "destination-out";
      ctx.lineWidth = mode === "pen" ? 3 : 24; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#222";
      ctx.lineTo(e.offsetX, e.offsetY); ctx.stroke();
    });
    pad.addEventListener("pointerup", function () { drawing = false; });
    pad.addEventListener("pointercancel", function () { drawing = false; });
    byId("pen").onclick = function () { mode = "pen"; byId("pen").className = "on"; byId("eraser").className = ""; };
    byId("eraser").onclick = function () { mode = "eraser"; byId("eraser").className = "on"; byId("pen").className = ""; };
    byId("clearPad").onclick = function () { Pad.clear(); };
    window.addEventListener("resize", function () { Pad.size(); });
  },
  // 고해상도 화면(태블릿)에서도 글씨가 또렷하도록 기기 픽셀 비율만큼 크게 그림
  size: function () {
    var r = this.pad.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (r.width && (this.pad.width !== w || this.pad.height !== h)) {
      this.pad.width = w; this.pad.height = h;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  },
  clear: function () {
    this.ctx.save(); this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.pad.width, this.pad.height);
    this.ctx.restore();
  }
};

// ------------------------------------------------------------
// 4) 화면 전환
// ------------------------------------------------------------
function byId(id) { return document.getElementById(id); }

var Screens = {
  cur: null,
  show: function (name) {
    Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (s) { s.classList.remove("active"); });
    byId("screen-" + name).classList.add("active");
    this.cur = name;
    window.scrollTo(0, 0);
  },
  is: function (name) { return this.cur === name; }
};

var App = { mode: "cpu", animal: null, level: "normal", oppAnimal: null, ctrl: null, who: { cls: "", num: "" } };

App.home = function () {
  Duel.stop();
  if (App.onHome) App.onHome();
  Screens.show("start");
};

App.pickOpponentAnimal = function () {
  var rest = QQ.ANIMALS.filter(function (a) { return a !== App.animal; });
  return rest[Math.floor(Math.random() * rest.length)];
};

// ------------------------------------------------------------
// 5) 대결 화면
//    ctrl = {myRole, animals:{p1,p2}, order, startAt, now(), claim(q)→Promise<bool>,
//            timeout(q), onEnd(state, results), onQuestion?(q, start), stop?()}
// ------------------------------------------------------------
var Duel = {
  ctrl: null, results: [], shown: 0, state: null, curQ: -1, tickT: null,
  stunUntil: 0, claiming: false, ended: false, timeoutAsked: {}, tried: {},

  begin: function (ctrl) {
    this.stop();
    this.ctrl = ctrl; this.results = []; this.shown = 0; this.state = QQ.newState();
    this.curQ = -1; this.stunUntil = 0; this.claiming = false; this.ended = false; this.timeoutAsked = {}; this.tried = {};
    var me = ctrl.myRole, opp = this.opp();
    byId("name0").innerHTML = heroName(ctrl.animals[me]) + " <small>나</small>";
    byId("name1").innerHTML = "<small>" + (App.mode === "cpu" ? "컴퓨터" : "상대") + "</small> " + heroName(ctrl.animals[opp]);
    byId("eq").textContent = ""; byId("qno").textContent = "";
    this.setMsg("", "#000"); this.feed("");
    byId("stun").classList.remove("show");
    Input.reset();
    Screens.show("duel");
    Arena.setup(ctrl.animals[me], ctrl.animals[opp]);
    Pad.size(); Pad.clear();
    this.draw();
    var self = this;
    this.tickT = setInterval(function () { self.tick(); }, 200);
    this.tick();
  },

  stop: function () {
    if (this.tickT) clearInterval(this.tickT);
    this.tickT = null;
    if (this.ctrl && this.ctrl.stop) this.ctrl.stop();
    if (window.Arena) Arena.stop();
  },

  opp: function () { return this.ctrl.myRole === "p1" ? "p2" : "p1"; },
  problem: function (q) { return PROBLEMS[QQ.problemAt(this.ctrl.order, q)]; },
  // 어두운 화면에서 잘 보이는 색으로 바꿔 씀
  MSG_COLOR: { "#2e7d32": "#4dff9a", "#c62828": "#ff6b81", "#b26a00": "#ffc23d", "#555": "#c7d3ee", "#000": "#e8eefc" },
  setMsg: function (html, color) { var m = byId("msg"); m.style.color = this.MSG_COLOR[color] || color; m.innerHTML = html; },
  feed: function (t) { byId("feed").textContent = t; },

  // 지금 입력할 수 있는지: 문제가 시작됐고, 결과가 아직 없고, 멈춤 중이 아님
  canType: function () {
    if (!this.ctrl || this.ended) return false;
    var now = this.ctrl.now(), q = this.results.length;
    return this.curQ === q && now >= QQ.questionStart(this.ctrl.startAt, this.results, q) && now >= this.stunUntil;
  },

  tick: function () {
    if (!this.ctrl || this.ended) return;
    var now = this.ctrl.now(), q = this.results.length;
    var start = QQ.questionStart(this.ctrl.startAt, this.results, q);
    var cd = byId("countdown");
    if (now < start) {
      cd.textContent = q === 0 ? Math.ceil((start - now) / 1000) : "";
      if (q === 0) this.feed("준비…");
      byId("timer").textContent = QQ.QUESTION_MS / 1000; byId("timer").className = "timer";
      byId("submit").disabled = true;
      return;
    }
    cd.textContent = "";
    if (this.curQ !== q) this.newQuestion(q, start);
    var left = Math.max(0, Math.ceil((start + QQ.QUESTION_MS - now) / 1000));
    var t = byId("timer"); t.textContent = left; t.className = "timer" + (left <= 10 ? " low" : "");
    // 멈춤 표시
    var stun = byId("stun");
    if (now < this.stunUntil) { stun.classList.add("show"); byId("stunN").textContent = Math.ceil((this.stunUntil - now) / 1000); }
    else stun.classList.remove("show");
    byId("submit").disabled = !this.canType() || this.claiming;
    if (left <= 0 && !this.timeoutAsked[q]) { this.timeoutAsked[q] = true; this.ctrl.timeout(q); }
  },

  newQuestion: function (q, start) {
    this.curQ = q; this.stunUntil = 0; this.claiming = false;
    var p = this.problem(q);
    byId("eq").textContent = p.식;
    byId("qno").textContent = (q + 1) + "번째 문제";
    Input.reset(); Pad.clear();
    this.setMsg("", "#000"); this.feed("누가 먼저 맞힐까?");
    byId("stun").classList.remove("show");
    if (this.ctrl.onQuestion) this.ctrl.onQuestion(q, start);
  },

  submit: function () {
    if (!this.canType() || this.claiming) return;
    var q = this.curQ, read = Input.read(), g = QQ.gradeAnswer(read, this.problem(q));
    if (g.result === "blank") { this.setMsg(QQ.MSG.blank, "#b26a00"); return; }
    Sheet.send(QQ.sheetRow(App.who, QQ.modeLabel(App.mode, App.level), QQ.problemAt(this.ctrl.order, q), this.problem(q), read, g));
    if (g.result === "notReduced") { this.setMsg(QQ.MSG.notReduced + " (멈춤 없음)", "#b26a00"); return; }
    if (g.result === "wrong") {
      this.stunUntil = this.ctrl.now() + QQ.STUN_MS;
      byId("stunHint").textContent = g.hint === "checkDouble" ? QQ.MSG.checkDouble : "";
      this.setMsg(g.hint === "checkDouble" ? QQ.MSG.checkDouble : "", "#c62828");
      this.tick();
      return;
    }
    // 정답 → 먼저 맞혔는지 판정 요청
    var self = this;
    this.tried[q] = true;   // 이 문제에 정답을 냈음 (늦었으면 '조금 더 빨랐어요' 안내)
    this.claiming = true; byId("submit").disabled = true;
    this.setMsg("정답! 판정 중…", "#2e7d32");
    Promise.resolve(this.ctrl.claim(q)).then(function (won) {
      self.claiming = false;
      if (!won && self.results.length > q && self.results[q].by !== self.ctrl.myRole) {
        self.setMsg(QQ.MSG.slower + "<br>" + self.answerHtml(q), "#c62828");
      }
    });
  },

  answerHtml: function (q) {
    var p = this.problem(q);
    return "정답: " + QQ.formatAnswer(p) + "<br><small>풀이: " + p.풀이 + "</small>";
  },

  // 결과 목록이 바뀔 때마다 호출
  update: function (results) {
    if (!this.ctrl) return;
    this.results = results.slice();
    if (this.results.length < this.shown) this.shown = 0;   // 새 판
    var last = null;
    while (this.shown < this.results.length) { last = this.results[this.shown]; this.shown++; }
    this.state = QQ.replay(this.results);
    this.draw();
    if (last) this.showResult(this.shown - 1, last);
    var w = QQ.winner(this.state);
    if (w && !this.ended) {
      this.ended = true;
      var self = this, st = this.state, rs = this.results.slice();
      setTimeout(function () { self.stop(); self.ctrl.onEnd(st, rs); }, 2800);   // K.O. 연출을 보여 준 뒤 결과 화면
    }
  },

  showResult: function (q, r) {
    var me = this.ctrl.myRole;
    byId("stun").classList.remove("show");
    if (r.by === "timeout") {
      this.feed("시간 초과! 아무도 못 맞혔어요.");
      this.setMsg("시간 초과! " + this.answerHtml(q), "#555");
      return;
    }
    var prev = QQ.replay(this.results.slice(0, q)), res = QQ.applyResult(prev, r.by);
    var mine = r.by === me, ko = res.state.hp[mine ? this.opp() : me] <= 0;
    Arena.attack(mine ? 0 : 1, res.kick, res.dmg, ko);
    var who = mine ? "내가" : (App.mode === "cpu" ? "컴퓨터가" : "상대가");
    this.feed(who + " 먼저 맞혔다!" + (res.kick ? " 3연속 궁극기!" : ""));
    if (mine) this.setMsg("정답! 먼저 맞혔어요!" + (res.kick ? " 궁극기 발동!" : ""), "#2e7d32");
    else if (!this.claiming) this.setMsg((this.tried[q] ? QQ.MSG.slower : (App.mode === "cpu" ? "컴퓨터가" : "상대가") + " 먼저 맞혔어요.") + "<br>" + this.answerHtml(q), "#c62828");
  },

  draw: function () {
    var me = this.ctrl.myRole, opp = this.opp(), s = this.state;
    // 체력: 10칸(한 칸 = 10) / 궁극기 게이지: 연속 정답 0~2 → 0·33·67%
    [[me, 0], [opp, 1]].forEach(function (x) {
      var segs = "";
      for (var i = 0; i < 10; i++) segs += '<i class="' + (i < s.hp[x[0]] / 10 ? "on" : "") + '"></i>';
      byId("seg" + x[1]).innerHTML = segs;
      var pct = Math.round(s.streak[x[0]] / QQ.KICK_STREAK * 100), ring = byId("ring" + x[1]);
      ring.style.setProperty("--p", pct); byId("ringt" + x[1]).textContent = pct + "%";
      ring.classList.toggle("ready", s.streak[x[0]] === QQ.KICK_STREAK - 1);
    });
  }
};

// 결과 화면
App.showResult = function (state, results) {
  var me = App.ctrl.myRole, win = QQ.winner(state) === me;
  var title = byId("r-title");
  title.textContent = win ? "VICTORY · 승리" : "DEFEAT · 패배";
  title.className = win ? "win" : "lose";
  App.faces(App.ctrl.animals[me], App.ctrl.animals[me === "p1" ? "p2" : "p1"]);
  var first = 0, kicks = 0, s = QQ.newState();
  results.forEach(function (r) {
    var res = QQ.applyResult(s, r.by); s = res.state;
    if (r.by === me) { first++; if (res.kick) kicks++; }
  });
  byId("r-stats").innerHTML =
    "<tr><td>내가 먼저 맞힌 문제</td><td>" + first + "개</td></tr>" +
    "<tr><td>궁극기(3연속)</td><td>" + kicks + "번</td></tr>" +
    "<tr><td>나온 문제(시간 초과 포함)</td><td>" + results.length + "개</td></tr>";
  byId("r-note").textContent = "";
  byId("btn-again").disabled = false;
  Screens.show("result");
};

// 결과 화면의 두 영웅 그림
App.faces = function (meKey, oppKey) {
  var box = byId("r-faces");
  box.innerHTML = '<figure class="mine"><svg></svg><figcaption>' + heroName(meKey) + '</figcaption></figure>VS' +
                  '<figure class="theirs"><svg></svg><figcaption>' + heroName(oppKey) + '</figcaption></figure>';
  var svgs = box.querySelectorAll("svg");
  heroPortrait(svgs[0], meKey, FIG.TEAM[0]);
  heroPortrait(svgs[1], oppKey, FIG.TEAM[1]);
};

// ------------------------------------------------------------
// 6) 컴퓨터 대결
// ------------------------------------------------------------
App.startCpuMatch = function () {
  App.mode = "cpu";
  var results = [], timers = [];
  function now() { return Date.now(); }
  function add(q, by) {
    if (QQ.recordResult(results, q, { by: by, at: now() })) { Duel.update(results); return true; }
    return false;
  }
  App.ctrl = {
    myRole: "p1",
    animals: { p1: App.animal, p2: App.oppAnimal },
    order: QQ.makeOrder(PROBLEMS.length, Math.random),
    startAt: now() + 3000,
    now: now,
    claim: function (q) { return Promise.resolve(add(q, "p1")); },
    timeout: function (q) { add(q, "timeout"); },
    onQuestion: function (q, start) {
      var plan = QQ.cpuPlan(App.level, Math.random), base = start - now();
      if (plan.wrongAt !== null) timers.push(setTimeout(function () {
        if (results.length === q) Duel.feed("컴퓨터가 틀려서 3초 멈춤!");
      }, base + plan.wrongAt));
      timers.push(setTimeout(function () { add(q, "p2"); }, base + plan.correctAt));
    },
    stop: function () { timers.forEach(clearTimeout); timers = []; },
    onEnd: function (state, rs) { App.showResult(state, rs); }
  };
  Duel.begin(App.ctrl);
};

// ------------------------------------------------------------
// 시작 (index.html에서만 – tests.html에는 #app이 없음)
// ------------------------------------------------------------
App.init = function () {
  Input.init(); Pad.init();
  var grid = byId("animal-grid");
  Arena.mount({ svg: byId("scene"), banner: byId("banner"), bannerB: byId("bannerB"), bannerS: byId("bannerS"),
                flash: byId("flash"), ko: byId("ko"), koText: byId("koText") });
  QQ.ANIMALS.forEach(function (a) {
    var h = HEROES[a], b = document.createElement("button");
    b.className = "hero-card"; b.style.setProperty("--acc", h.acc);
    b.innerHTML = "<svg></svg><b>" + h.name + "</b><small>" + h.role + "</small>";
    heroPortrait(b.querySelector("svg"), a, FIG.TEAM[0]);
    b.onclick = function () {
      App.animal = a;
      if (App.mode === "cpu") Screens.show("level");
      else if (App.onAnimalPicked) App.onAnimalPicked();
    };
    grid.appendChild(b);
  });
  // 반·번호: 둘 다 적어야 대결 버튼이 눌림. 이 기기에 기억해 둠
  var cls = byId("who-cls"), num = byId("who-num"), startBox = byId("screen-start").querySelector(".center-box");
  try { var saved = JSON.parse(localStorage.getItem("qq-who") || "{}"); cls.value = saved.cls || ""; num.value = saved.num || ""; } catch (e) {}
  function whoChanged() {
    cls.value = cls.value.replace(/\D/g, ""); num.value = num.value.replace(/\D/g, "");
    App.who = { cls: cls.value, num: num.value };
    var ok = QQ.whoOk(App.who);
    startBox.classList.toggle("need-who", !ok);
    byId("who-note").textContent = ok ? "" : "반과 번호를 적어야 시작할 수 있어요.";
    try { localStorage.setItem("qq-who", JSON.stringify(App.who)); } catch (e) {}
  }
  cls.oninput = whoChanged; num.oninput = whoChanged; whoChanged();
  startBox.addEventListener("click", function (e) {   // 반·번호가 없으면 대결 버튼을 막음
    if (e.target.closest(".big-btn") && !QQ.whoOk(App.who)) { e.stopPropagation(); e.preventDefault(); (cls.value ? num : cls).focus(); }
  }, true);
  byId("btn-cpu").onclick = function () { App.mode = "cpu"; Screens.show("animal"); };
  var on = byId("btn-online");
  on.disabled = true; on.textContent = "👥 친구와 대결 (준비 중)";
  Array.prototype.forEach.call(document.querySelectorAll(".level"), function (b) {
    b.onclick = function () { App.level = b.dataset.level; App.oppAnimal = App.pickOpponentAnimal(); App.startCpuMatch(); };
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-go]"), function (b) {
    b.onclick = function () { Screens.show(b.dataset.go); };
  });
  byId("btn-again").onclick = function () { if (App.mode === "cpu") App.startCpuMatch(); else if (App.onRematch) App.onRematch(); };
  byId("btn-home").onclick = function () { App.home(); };
  // 그만두기: 확인 창을 띄운 뒤 처음 화면으로 (대결 시간은 계속 흘러요)
  var modal = byId("quit-modal");
  byId("btn-quit").onclick = function () {
    byId("quit-text").textContent = App.mode === "cpu" ? "지금까지의 대결은 기록되지 않아요."
                                                       : "상대에게도 대결이 끝나요.";
    modal.classList.add("on");
  };
  byId("quit-no").onclick = function () { modal.classList.remove("on"); };
  byId("quit-yes").onclick = function () { modal.classList.remove("on"); App.home(); };
  Screens.show("start");
};

if (document.getElementById("app")) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", App.init);
  else App.init();
}
