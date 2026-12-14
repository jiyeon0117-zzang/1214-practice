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
