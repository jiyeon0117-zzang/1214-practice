// ============================================================
//  인수분해 대결 – 친구 대결 (Firebase)
//  · Online: 방 만들기·들어가기·판정·한 판 더·나가기 (Net 인터페이스만 사용)
//  · Net 인터페이스: get, set, update, remove, watch, claim, now, onDisconnectSet
//    실제로는 FirebaseNet, 테스트에서는 FakeNet(tests.js)을 씁니다.
// ============================================================

var Online = {
  net: null,
  rng: Math.random,
  ROOM_TTL_MS: 2 * 60 * 60 * 1000,   // 이보다 오래된 방 번호는 다시 씀
  START_DELAY_MS: 3000,              // 둘이 모이면 3초 뒤 시작

  use: function (net, rng) { this.net = net; this.rng = rng || Math.random; },
  path: function (code) { return "rooms/" + code; },

  createRoom: async function (animal) {
    var net = this.net;
    for (var i = 0; i < 20; i++) {
      var code = QQ.makeRoomCode(this.rng), p = this.path(code);
      var old = await net.get(p);
      if (old && net.now() - (old.createdAt || 0) > this.ROOM_TTL_MS) await net.remove(p);
      var room = {
        createdAt: net.now(),
        round: 1,
        order: QQ.makeOrder(PROBLEMS.length, this.rng),
        players: { p1: { animal: animal, online: true } }
      };
      if (await net.claim(p, room)) {
        net.onDisconnectSet(p + "/players/p1/online", false);
        return code;
      }
    }
    throw new Error("방을 만들 수 없어요. 잠시 뒤 다시 해 보세요.");
  },

  // 결과: "ok" | "notFound" | "full"
  joinRoom: async function (code, animal) {
    var net = this.net, p = this.path(code);
    var room = await net.get(p);
    if (!room || !room.players || !room.players.p1) return "notFound";
    if (!(await net.claim(p + "/players/p2", { animal: animal, online: true }))) return "full";
    net.onDisconnectSet(p + "/players/p2/online", false);
    await net.set(p + "/startAt", net.now() + this.START_DELAY_MS);
    return "ok";
  },

  watchRoom: function (code, cb) { return this.net.watch(this.path(code), cb); },

  // q번 문제를 먼저 맞혔다고 기록 (이미 결과가 있으면 false)
  claim: function (code, q, role) {
    return this.net.claim(this.path(code) + "/results/" + q, { by: role, at: this.net.now() });
  },
  timeout: function (code, q) {
    return this.net.claim(this.path(code) + "/results/" + q, { by: "timeout", at: this.net.now() });
  },

  // 한 판 더: 내 표시를 남기고, 둘 다 눌렀으면 (한 번만) 새 판으로 초기화
  rematch: async function (code, role) {
    var net = this.net, p = this.path(code);
    await net.set(p + "/rematch/" + role, true);
    var room = await net.get(p);
    if (!room || !room.rematch || !room.rematch.p1 || !room.rematch.p2) return false;
    if (!(await net.claim(p + "/resetFor/" + room.round, true))) return false;
    await net.update(p, {
      order: QQ.makeOrder(PROBLEMS.length, this.rng),
      results: null,
      rematch: null,
      startAt: net.now() + this.START_DELAY_MS,
      round: room.round + 1
    });
    return true;
  },

  leave: function (code, role) {
    var p = this.path(code);
    if (role === "p1") return this.net.remove(p);
    return this.net.set(p + "/players/p2/online", false);
  },

  // results(객체 또는 배열)를 0,1,2… 순서 배열로. 중간이 비면 거기서 멈춤
  resultsArray: function (room) {
    var out = [];
    if (!room || !room.results) return out;
    for (var i = 0; room.results[i]; i++) out.push(room.results[i]);
    return out;
  }
};

// ------------------------------------------------------------
// Firebase로 Net 인터페이스 만들기 (compat SDK)
// ------------------------------------------------------------
function FirebaseNet(config) {
  if (!firebase.apps.length) firebase.initializeApp(config);
  var db = firebase.database(), offset = 0, connected = true, listeners = [];
  db.ref(".info/serverTimeOffset").on("value", function (s) { offset = s.val() || 0; });
  db.ref(".info/connected").on("value", function (s) {
    connected = !!s.val();
    listeners.forEach(function (cb) { cb(connected); });
  });
  return {
    get: function (p) { return db.ref(p).once("value").then(function (s) { return s.val(); }); },
    set: function (p, v) { return db.ref(p).set(v); },
    update: function (p, obj) { return db.ref(p).update(obj); },
    remove: function (p) { return db.ref(p).remove(); },
    watch: function (p, cb) {
      var ref = db.ref(p), h = function (s) { cb(s.val()); };
      ref.on("value", h);
      return function () { ref.off("value", h); };
    },
    // 비어 있을 때만 쓰기: 트랜잭션은 서버 값 기준으로 다시 돌기 때문에 둘 중 한 명만 성공
    claim: function (p, v) {
      return db.ref(p).transaction(function (cur) { return cur === null ? v : undefined; })
        .then(function (r) { return r.committed; });
    },
    now: function () { return Date.now() + offset; },
    onDisconnectSet: function (p, v) { db.ref(p).onDisconnect().set(v); },
    onConnected: function (cb) { listeners.push(cb); cb(connected); }
  };
}

// ------------------------------------------------------------
// 친구 대결 화면 (index.html에서만)
// ------------------------------------------------------------
var OnlineUI = {
  code: null, role: null, unwatch: null, started: false, round: 0,
  offSince: null, checkT: null, waitT: null, ended: false,

  available: function () {
    if (!window.FIREBASE_CONFIG) return "선생님이 아직 Firebase 설정을 하지 않았어요. (컴퓨터 대결은 할 수 있어요)";
    if (!window.firebase || !firebase.database) return "친구 대결은 인터넷 연결이 필요해요.";
    return "";
  },

  init: function () {
    var btn = byId("btn-online"), why = this.available(), self = this;
    btn.textContent = "👥 친구와 대결";
    btn.disabled = !!why;
    byId("online-note").textContent = why;
    btn.onclick = function () { App.mode = "online"; Screens.show("animal"); };
    App.onAnimalPicked = function () { self.menu(); };
    App.onRematch = function () { self.rematch(); };
    App.onHome = function () { self.leave(); };
  },

  ensureNet: function () {
    if (!Online.net) {
      Online.use(FirebaseNet(window.FIREBASE_CONFIG));
      Online.net.onConnected(function (ok) { byId("net-warn").hidden = ok || App.mode !== "online"; });
    }
  },

  box: function (html) { byId("room-box").innerHTML = html; Screens.show("room"); },

  menu: function () {
    var self = this;
    this.box('<h2>친구와 대결</h2><div class="r-faces">' + App.animal + '</div>' +
      '<button class="big-btn" id="btn-make">🏠 방 만들기</button>' +
      '<button class="big-btn" id="btn-join">🚪 방 들어가기</button>' +
      '<p class="note" id="room-note"></p><button class="link-btn" id="btn-room-home">← 처음으로</button>');
    byId("btn-make").onclick = function () { self.make(); };
    byId("btn-join").onclick = function () { self.joinForm(); };
    byId("btn-room-home").onclick = function () { App.home(); };
  },

  make: async function () {
    var self = this;
    byId("btn-make").disabled = true;
    try {
      this.ensureNet();
      this.code = await Online.createRoom(App.animal);
    } catch (e) {
      byId("room-note").textContent = "방을 만들지 못했어요. 인터넷 연결을 확인해 주세요.";
      byId("btn-make").disabled = false;
      return;
    }
    this.role = "p1";
    this.box('<h2>방 번호</h2><div class="room-code">' + this.code + '</div>' +
      '<p>친구에게 이 번호를 알려 주세요.<br>친구를 기다리는 중…</p>' +
      '<button class="link-btn" id="btn-room-home">← 그만두기</button>');
    byId("btn-room-home").onclick = function () { App.home(); };
    this.waitT = setTimeout(function () {
      if (self.started) return;
      Online.leave(self.code, "p1");
      self.cleanup();
      self.box('<h2>방이 없어졌어요</h2><p>10분 동안 아무도 들어오지 않았어요.</p>' +
        '<button class="big-btn" id="btn-room-home">처음으로</button>');
      byId("btn-room-home").onclick = function () { App.home(); };
    }, 10 * 60 * 1000);
    this.watch();
  },

  joinForm: function () {
    var self = this, code = "";
    var keys = "";
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "들어가기"].forEach(function (k) { keys += "<button>" + k + "</button>"; });
    this.box('<h2>방 번호 4자리</h2><input class="code-input" id="code-in" readonly inputmode="none">' +
      '<div class="code-keys" id="code-keys">' + keys + '</div>' +
      '<p class="note" id="room-note"></p><button class="link-btn" id="btn-room-back">← 뒤로</button>');
    var input = byId("code-in");
    function press(k) {
      if (k === "⌫") code = code.slice(0, -1);
      else if (k === "들어가기") { go(); return; }
      else if (code.length < 4) code += k;
      input.value = code;
    }
    async function go() {
      if (code.length !== 4) { byId("room-note").textContent = "번호 4자리를 넣어 주세요."; return; }
      try { self.ensureNet(); } catch (e) { byId("room-note").textContent = "인터넷 연결을 확인해 주세요."; return; }
      byId("room-note").textContent = "들어가는 중…";
      var r;
      try { r = await Online.joinRoom(code, App.animal); }
      catch (e) { byId("room-note").textContent = "인터넷 연결을 확인해 주세요."; return; }
      if (r === "notFound") { byId("room-note").textContent = "그런 방이 없어요. 번호를 확인해 주세요."; return; }
      if (r === "full") { byId("room-note").textContent = "이미 두 명이 들어간 방이에요."; return; }
      self.code = code; self.role = "p2";
      self.watch();
    }
    Array.prototype.forEach.call(byId("code-keys").querySelectorAll("button"), function (b) {
      b.onclick = function () { press(b.textContent); };
    });
    this.keyHandler = function (e) {
      if (!Screens.is("room") || !byId("code-in")) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("⌫");
      else if (e.key === "Enter") press("들어가기");
    };
    document.addEventListener("keydown", this.keyHandler);
    byId("btn-room-back").onclick = function () { self.menu(); };
  },

  watch: function () {
    var self = this;
    this.started = false; this.ended = false; this.round = 0; this.offSince = null;
    this.unwatch = Online.watchRoom(this.code, function (room) { self.onRoom(room); });
    this.checkT = setInterval(function () { self.checkPresence(); }, 1000);
  },

  oppRole: function () { return this.role === "p1" ? "p2" : "p1"; },

  onRoom: function (room) {
    if (!this.code) return;
    if (!room) { if (this.started || this.role === "p2") this.endDisconnected("상대가 방을 나갔어요."); return; }
    var ready = room.players && room.players.p1 && room.players.p2 && room.startAt;
    if (ready && (!this.started || room.round !== this.round)) { this.startRound(room); return; }
    if (this.started && Screens.is("duel")) Duel.update(Online.resultsArray(room));
    if (Screens.is("result") && room.rematch && room.rematch[this.oppRole()] && !room.rematch[this.role])
      byId("r-note").textContent = "상대가 한 판 더를 원해요!";
    var opp = room.players && room.players[this.oppRole()];
    if (this.started && opp && opp.online === false) { if (!this.offSince) this.offSince = Date.now(); }
    else this.offSince = null;
  },

  checkPresence: function () {
    if (this.offSince && !this.ended && Date.now() - this.offSince > 10000) this.endDisconnected("상대와 연결이 끊겼어요.");
  },

  startRound: function (room) {
    clearTimeout(this.waitT);
    this.started = true; this.round = room.round;
    var self = this, code = this.code, role = this.role;
    App.ctrl = {
      myRole: role,
      animals: { p1: room.players.p1.animal, p2: room.players.p2.animal },
      order: room.order,
      startAt: room.startAt,
      now: function () { return Online.net.now(); },
      claim: function (q) { return Online.claim(code, q, role).catch(function () { return false; }); },
      timeout: function (q) { Online.timeout(code, q).catch(function () {}); },
      onEnd: function (state, rs) { App.showResult(state, rs); }
    };
    Duel.begin(App.ctrl);
    Duel.update(Online.resultsArray(room));
  },

  rematch: function () {
    byId("btn-again").disabled = true;
    byId("r-note").textContent = "상대를 기다리는 중…";
    Online.rematch(this.code, this.role).catch(function () { byId("r-note").textContent = "인터넷 연결을 확인해 주세요."; byId("btn-again").disabled = false; });
  },

  endDisconnected: function (text) {
    if (this.ended) return;
    this.ended = true;
    Duel.stop();
    var code = this.code, role = this.role;
    this.cleanup();
    if (code) Online.leave(code, role).catch(function () {});
    byId("btn-again").disabled = true;
    if (Screens.is("result")) { byId("r-note").textContent = text; return; }   // 이미 나온 승패는 그대로 둠
    byId("r-title").textContent = "🔌 " + text;
    byId("r-faces").textContent = "";
    byId("r-stats").innerHTML = "";
    byId("r-note").textContent = "승패 없이 끝났어요.";
    byId("btn-again").disabled = true;
    Screens.show("result");
  },

  cleanup: function () {
    if (this.unwatch) this.unwatch();
    clearInterval(this.checkT); clearTimeout(this.waitT);
    if (this.keyHandler) document.removeEventListener("keydown", this.keyHandler);
    this.unwatch = null; this.checkT = null; this.waitT = null; this.keyHandler = null;
    this.code = null; this.role = null; this.started = false; this.offSince = null;
  },

  leave: function () {
    var code = this.code, role = this.role;
    this.cleanup();
    if (code && Online.net) Online.leave(code, role).catch(function () {});
    byId("net-warn").hidden = true;
  }
};

if (document.getElementById("app")) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { OnlineUI.init(); });
  else OnlineUI.init();
}
