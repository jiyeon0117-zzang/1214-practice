// ============================================================
//  인수분해 대결 – 영웅 그림과 격투 동작
//  · HEROES: 동물 이모지(방 기록에 쓰는 값)마다 영웅 이름·색
//  · 뼈대(어깨-팔꿈치-주먹, 엉덩이-무릎-발)의 각도를 매 프레임 계산해서 그림
//  · Arena: 대결 화면의 두 영웅, 펀치·궁극기·맞기·K.O. 연출
// ============================================================

var HEROES = {
  "🐯": { name: "블레이즈", role: "돌격", fur: "#f0963a", dark: "#5a2a0c", acc: "#ff6a3d", ear: "round", stripes: true },
  "🐻": { name: "아이언베어", role: "탱커", fur: "#9c6b46", dark: "#3e2717", acc: "#ffc23d", ear: "round" },
  "🦊": { name: "섀도우폭스", role: "암살", fur: "#e2703a", dark: "#4a1d0c", acc: "#b46cff", ear: "pointy" },
  "🐰": { name: "볼트", role: "스피드", fur: "#e6e2ef", dark: "#5d5870", acc: "#3df0ff", ear: "long" },
  "🐼": { name: "젠", role: "수호", fur: "#f1f1f1", dark: "#1b1b1f", acc: "#4dff9a", ear: "panda" },
  "🐸": { name: "톡식", role: "저격", fur: "#5cb35a", dark: "#1f4524", acc: "#c6ff3d", ear: "frog" }
};
function heroName(key) { return HEROES[key] ? HEROES[key].name : key; }

var FIG = { ARM: "#2a3246", ARM2: "#3c4864", EDGE: "#0b0f19", TEAM: ["#35d6ff", "#ff4d6a"] };

function heroEars(h) {
  var f = 'fill="' + h.fur + '" stroke="' + FIG.EDGE + '" stroke-width="2.5"';
  if (h.ear === "round") return '<circle cx="66" cy="40" r="9" ' + f + '/><circle cx="66" cy="40" r="4" fill="' + h.dark + '"/><circle cx="98" cy="36" r="9" ' + f + '/><circle cx="98" cy="36" r="4" fill="' + h.dark + '"/>';
  if (h.ear === "pointy") return '<path d="M62 54 L62 20 L82 42 Z" ' + f + ' stroke-linejoin="round"/><path d="M90 40 L106 12 L108 50 Z" ' + f + ' stroke-linejoin="round"/>';
  if (h.ear === "long") return '<ellipse cx="72" cy="20" rx="6" ry="22" transform="rotate(-12 72 20)" ' + f + '/><ellipse cx="94" cy="16" rx="6" ry="22" transform="rotate(16 94 16)" ' + f + '/>';
  if (h.ear === "panda") return '<circle cx="66" cy="40" r="9" fill="' + h.dark + '"/><circle cx="98" cy="36" r="9" fill="' + h.dark + '"/>';
  if (h.ear === "frog") return '<circle cx="72" cy="40" r="9" ' + f + '/><circle cx="96" cy="38" r="9" ' + f + '/><circle cx="96" cy="38" r="4" fill="' + h.acc + '"/>';
  return "";
}
function heroHead(h) {   // 머리 중심이 (0,0)
  var E = FIG.EDGE, st = 'stroke="' + E + '" stroke-width="2.5" stroke-linejoin="round"';
  var stripes = h.stripes ? '<path d="M74 44 l4 8 M84 42 l2 9 M94 44 l-2 8" stroke="' + h.dark + '" stroke-width="3" stroke-linecap="round"/>' : "";
  var patch = h.ear === "panda" ? '<path d="M84 52 L110 50 L110 66 L84 68 Z" fill="' + h.dark + '"/>' : "";
  return '<g transform="translate(-84 -60)">' + heroEars(h) +
    '<circle cx="84" cy="60" r="24" fill="' + h.fur + '" ' + st + '/>' + stripes + patch +
    '<ellipse cx="102" cy="70" rx="11" ry="8" fill="' + (h.ear === "panda" ? "#fff" : "rgba(255,255,255,.55)") + '"/>' +
    '<ellipse cx="111" cy="66" rx="3.5" ry="3" fill="' + E + '"/>' +
    '<path d="M80 54 L112 50 L112 61 L80 65 Z" fill="' + h.acc + '" style="filter:drop-shadow(0 0 4px ' + h.acc + ')"/>' +
    '<path d="M82 57 L110 54" stroke="#fff" stroke-width="1.5" opacity=".8"/>' +
    '<path d="M62 50 Q84 30 108 46 L108 50 Q84 38 62 56 Z" fill="' + FIG.ARM + '" ' + st + '/></g>';
}

// ---------- 자세 ----------
// 팔·다리 각도: '바로 아래'가 0, 앞(상대 쪽)으로 +. 몸통: '바로 위'가 0, 앞으로 숙이면 +.
// fa1·ba1 = 위팔(몸통 기준), fa2·ba2 = 팔꿈치 / fl1·bl1 = 허벅지, fl2·bl2 = 무릎
var FIG_R = Math.PI / 180, FIG_GROUND = 284;
var FIG_IDLE = { x: 0, air: 0, rot: 0, torso: 8, head: -4, fa1: 40, fa2: 100, ba1: 25, ba2: 112, fl1: 22, fl2: -28, bl1: -22, bl2: -6 };
function figPose(o) { var p = {}, k; for (k in FIG_IDLE) p[k] = FIG_IDLE[k]; for (k in o) p[k] = o[k]; return p; }
function figWithX(p, x) { var q = figPose(p); q.x = x; return q; }
var POSES = {
  punchWind: figPose({ x: -10, torso: 0, fa1: 26, fa2: 130, ba1: 32, ba2: 108, fl1: 18, fl2: -34 }),
  punchHit:  figPose({ torso: 20, head: -8, fa1: 70, fa2: 0, ba1: -15, ba2: 125, fl1: 40, fl2: -32, bl1: -40, bl2: -2 }),
  crouch:    figPose({ torso: 2, fa1: 35, fa2: 115, fl1: 34, fl2: -60, bl1: -14, bl2: -48 }),
  chamber:   figPose({ torso: -12, head: -6, fa1: 18, fa2: 126, ba1: -25, ba2: 105, fl1: 88, fl2: -124, bl1: -6, bl2: -12 }),
  kickHit:   figPose({ torso: -32, head: -12, fa1: -35, fa2: 60, ba1: -52, ba2: 40, fl1: 100, fl2: -4, bl1: 2, bl2: -4 }),
  kickBack:  figPose({ torso: -12, fa1: 15, fa2: 115, fl1: 62, fl2: -110, bl1: -8, bl2: -10 }),
  hurt:      figPose({ x: -22, torso: -24, head: -22, fa1: 5, fa2: 70, ba1: -12, ba2: 60, fl1: 12, fl2: -22, bl1: -32, bl2: -14 }),
  hurtBig:   figPose({ x: -50, air: 16, torso: -38, head: -28, fa1: -20, fa2: 40, ba1: -35, ba2: 30, fl1: 30, fl2: -40, bl1: -20, bl2: -30 }),
  land:      figPose({ x: -56, torso: -16, head: -12, fa1: 12, fa2: 85, fl1: 30, fl2: -58, bl1: -25, bl2: -42 }),
  down:      figPose({ x: -10, rot: -84, torso: -4, head: -22, fa1: -60, fa2: 20, ba1: -80, ba2: 10, fl1: 12, fl2: -12, bl1: -4, bl2: -6 }),
  win:       figPose({ torso: 0, head: 4, fa1: 162, fa2: 14, ba1: 20, ba2: 110, fl1: 16, fl2: -14, bl1: -16, bl2: -4 }),
  winUp:     figPose({ air: 18, torso: -2, head: 6, fa1: 172, fa2: 6, ba1: 30, ba2: 100, fl1: 30, fl2: -60, bl1: -10, bl2: -50 })
};
var EASE = {
  lin: function (k) { return k; },
  inOutSine: function (k) { return -(Math.cos(Math.PI * k) - 1) / 2; },
  outQuart: function (k) { return 1 - Math.pow(1 - k, 4); },
  outCubic: function (k) { return 1 - Math.pow(1 - k, 3); },
  inOutCubic: function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
  inQuad: function (k) { return k * k; },
  outBack: function (k) { var c = 1.4; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
};
function figLerp(a, b, e) { var p = {}; for (var k in FIG_IDLE) p[k] = a[k] + (b[k] - a[k]) * e; return p; }

// 자세 → 관절 위치. br = 숨쉬기(-1~1). 아래쪽 발이 땅에 닿도록 맞춤
function figSolve(p, br) {
  br = br || 0;
  var R = FIG_R;
  function up(o, len, a) { return [o[0] + len * Math.sin(a * R), o[1] - len * Math.cos(a * R)]; }
  function dn(o, len, a) { return [o[0] + len * Math.sin(a * R), o[1] + len * Math.cos(a * R)]; }
  var t = p.torso + br * 1.5, hip = [0, 0];
  var neck = up(hip, 50, t), sh = up(hip, 42, t), chest = up(hip, 26, t);
  var shF = [sh[0] + 3, sh[1]], shB = [sh[0] - 4, sh[1] + 1];
  var faU = t + p.fa1, faL = faU + p.fa2 + br * 5, baU = t + p.ba1, baL = baU + p.ba2 + br * 5;
  var eF = dn(shF, 30, faU), hF = dn(eF, 30, faL), eB = dn(shB, 28, baU), hB = dn(eB, 28, baL);
  var flU = p.fl1 + br * 3, flL = flU + p.fl2 - br * 6, blU = p.bl1 - br * 2, blL = blU + p.bl2 - br * 5;
  var kF = dn([5, 0], 40, flU), fF = dn(kF, 40, flL), kB = dn([-6, 0], 40, blU), fB = dn(kB, 40, blL);
  var pts = { hip: hip, neck: neck, chest: chest, shF: shF, shB: shB, eF: eF, hF: hF, eB: eB, hB: hB, kF: kF, fF: fF, kB: kB, fB: fB,
              head: up(neck, 20, t + p.head * .5), hipF: [5, 0], hipB: [-6, 0] };
  var dy = FIG_GROUND - 8 - Math.max(fF[1], fB[1]) - p.air;
  for (var k in pts) pts[k] = [pts[k][0], pts[k][1] + dy];
  pts.headA = t + p.head; pts.shinF = flL; pts.shinB = blL;
  return pts;
}

// ---------- 영웅 한 명 ----------
var FIG_NS = "http://www.w3.org/2000/svg";
function figEl(tag, attrs, parent) { var e = document.createElementNS(FIG_NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; }

function Fighter(parent, heroKey, base, dir, team) {
  var h = HEROES[heroKey] || HEROES["🐯"], E = FIG.EDGE;
  this.hero = h; this.base = base; this.dir = dir; this.team = team;
  this.cur = figPose({}); this.queue = []; this.seg = null; this.loop = null;
  this.flash = 0; this.breathe = true; this.trail = []; this.trailPart = null; this.phase = Math.random() * 6;
  var g = this.g = figEl("g", {}, parent), L = this.parts = {};
  function limb(name, w, fill) {
    L[name + "O"] = figEl("path", { fill: "none", stroke: E, "stroke-width": w + 6, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
    L[name] = figEl("path", { fill: "none", stroke: fill, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
  }
  L.trail = figEl("path", { fill: "none", stroke: h.acc, "stroke-width": 12, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: .35 }, g);
  limb("legB", 14, FIG.ARM); L.bootB = figEl("ellipse", { rx: 13, ry: 7, fill: FIG.ARM, stroke: E, "stroke-width": 2.5 }, g);
  limb("armB", 11, FIG.ARM); L.fistB = figEl("circle", { r: 8.5, fill: FIG.ARM, stroke: E, "stroke-width": 2.5 }, g);
  limb("torso", 32, "#323c55");
  L.core = figEl("circle", { r: 5.5, fill: h.acc, style: "filter:drop-shadow(0 0 4px " + h.acc + ")" }, g);
  L.belt = figEl("circle", { r: 4, fill: h.acc, opacity: .8 }, g);
  limb("legF", 14, FIG.ARM2); L.bootF = figEl("ellipse", { rx: 13, ry: 7, fill: FIG.ARM2, stroke: E, "stroke-width": 2.5 }, g);
  L.stripeF = figEl("ellipse", { rx: 8, ry: 2, fill: h.acc }, g);
  L.head = figEl("g", {}, g); L.head.innerHTML = heroHead(h);
  L.pad = figEl("circle", { r: 10, fill: FIG.ARM2, stroke: E, "stroke-width": 2.5 }, g);
  limb("armF", 11, FIG.ARM2);
  L.fistF = figEl("circle", { r: 10, fill: FIG.ARM2, stroke: E, "stroke-width": 2.5 }, g);
  L.fistAcc = figEl("circle", { r: 3.5, fill: h.acc, style: "filter:drop-shadow(0 0 3px " + h.acc + ")" }, g);
}
Fighter.prototype.play = function (list, now) { this.queue = list.slice(); this.loop = null; this.next(now); };
Fighter.prototype.next = function (now) {
  var s = this.queue.shift();
  if (!s && this.loop) { this.queue = this.loop.slice(); s = this.queue.shift(); }
  if (!s) { this.seg = null; return; }
  s = Object.assign({}, s);
  s.from = this.cur;
  if (s.hold) { s.to = this.cur; s.dur = s.hold; }
  s.start = now; this.seg = s;
};
Fighter.prototype.update = function (now) {
  var s = this.seg;
  if (s) {
    var k = Math.min(1, (now - s.start) / s.dur);
    this.cur = figLerp(s.from, s.to, (EASE[s.ease] || EASE.lin)(k));
    this.trailPart = s.trail || null;
    if (k >= 1) { var done = s.done; this.next(s.start + s.dur); if (done) done(now); }
  } else this.trailPart = null;
  this.flash *= 0.86;
};
Fighter.prototype.render = function (now) {
  var br = this.breathe ? Math.sin(now / 1400 * 2 * Math.PI + this.phase) : 0;
  var p = this.cur, P = this.last = figSolve(p, br), L = this.parts;
  function line(list) { return list.map(function (q, i) { return (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join(" "); }
  function setD(name, d) { L[name].setAttribute("d", d); L[name + "O"].setAttribute("d", d); }
  function at(e, q) { e.setAttribute("cx", q[0].toFixed(1)); e.setAttribute("cy", q[1].toFixed(1)); }
  setD("legB", line([P.hipB, P.kB, P.fB])); setD("legF", line([P.hipF, P.kF, P.fF]));
  setD("armB", line([P.shB, P.eB, P.hB])); setD("armF", line([P.shF, P.eF, P.hF]));
  setD("torso", line([P.hip, [P.hip[0] + (P.neck[0] - P.hip[0]) * .78, P.hip[1] + (P.neck[1] - P.hip[1]) * .78]]));
  at(L.fistF, P.hF); at(L.fistAcc, P.hF); at(L.fistB, P.hB); at(L.pad, P.shF);
  at(L.belt, [P.hip[0] + 10, P.hip[1] - 4]); at(L.core, [P.chest[0] + 8, P.chest[1]]);
  [["bootF", P.fF, P.shinF, 0], ["bootB", P.fB, P.shinB, 0], ["stripeF", P.fF, P.shinF, -3]].forEach(function (b) {
    var e = L[b[0]], f = b[1];
    e.setAttribute("cx", (f[0] + 5).toFixed(1)); e.setAttribute("cy", (f[1] + b[3]).toFixed(1));
    e.setAttribute("transform", "rotate(" + (-b[2]).toFixed(1) + " " + f[0].toFixed(1) + " " + f[1].toFixed(1) + ")");
  });
  L.head.setAttribute("transform", "translate(" + P.head[0].toFixed(1) + " " + P.head[1].toFixed(1) + ") rotate(" + P.headA.toFixed(1) + ")");
  // 잔상: 공격하는 주먹/발이 지나간 길
  if (this.trailPart) this.trail.push(this.trailPart === "hand" ? P.hF : P.fF);
  else if (this.trail.length) this.trail.shift();
  if (this.trail.length > 6) this.trail.shift();
  L.trail.setAttribute("d", this.trail.length > 1 ? line(this.trail) : "");
  this.g.setAttribute("transform", "translate(" + (this.base + p.x * this.dir).toFixed(1) + " " + (-Math.abs(p.rot) / 84 * 16).toFixed(1) +
    ") scale(" + this.dir + " 1) rotate(" + p.rot.toFixed(1) + " 0 " + FIG_GROUND + ")");
  this.g.style.filter = "drop-shadow(0 0 5px " + this.team + ")" + (this.flash > .05 ? " brightness(" + (1 + this.flash * 2.2).toFixed(2) + ")" : "");
};
Fighter.prototype.world = function (q) { return [this.base + (this.cur.x + q[0]) * this.dir, q[1]]; };

// 멈춰 있는 영웅 그림 (영웅 고르기 카드·결과 화면)
function heroPortrait(svg, heroKey, team) {
  svg.setAttribute("viewBox", "-78 86 156 212");
  svg.innerHTML = "";
  var f = new Fighter(svg, heroKey, 0, 1, team || FIG.TEAM[0]);
  f.breathe = false; f.render(0);
  return f;
}

// ---------- 대결 화면 ----------
//  Arena.mount({svg, banner, bannerB, bannerS, flash, ko, koText}) 한 번
//  Arena.setup(내 영웅, 상대 영웅) 판마다 / Arena.attack(0=나 1=상대, 궁극기?, 피해, K.O.?)
var Arena = {
  els: null, world: null, fxLayer: null, F: [], fx: [], shake: 0, clock: 0, last: 0, raf: null,

  mount: function (els) {
    this.els = els;
    var self = this;
    window.addEventListener("resize", function () { self.fit(); });
  },

  fit: function () {
    var w = this.els.svg.clientWidth || this.els.svg.parentNode.clientWidth;
    this.els.svg.setAttribute("viewBox", w && w < 640 ? "170 30 460 270" : "0 0 800 300");
  },

  setup: function (meKey, oppKey) {
    var svg = this.els.svg;
    svg.innerHTML = "";
    this.world = figEl("g", {}, svg);
    this.F = [new Fighter(this.world, meKey, 320, 1, FIG.TEAM[0]), new Fighter(this.world, oppKey, 480, -1, FIG.TEAM[1])];
    this.fxLayer = figEl("g", {}, this.world);
    this.fx = []; this.shake = 0;
    this.els.ko.classList.remove("on");
    this.fit();
    this.start();
  },

  start: function () {
    if (this.raf) return;
    var self = this;
    this.last = performance.now();
    function frame(real) {
      self.clock += Math.min(50, real - self.last); self.last = real;
      self.step();
      self.raf = requestAnimationFrame(frame);
    }
    this.raf = requestAnimationFrame(frame);
  },
  stop: function () { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; },

  step: function () {
    var now = this.clock;
    this.F.forEach(function (f) { f.update(now); });
    this.F.forEach(function (f) { f.render(now); });
    this.renderFx();
    this.shake *= 0.86;
    if (this.world) this.world.setAttribute("transform", this.shake > .3
      ? "translate(" + ((Math.random() - .5) * this.shake).toFixed(1) + " " + ((Math.random() - .5) * this.shake * .6).toFixed(1) + ")" : "");
  },

  replay: function (el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); },

  attack: function (a, ult, dmg, ko) {
    if (this.F.length < 2) return;
    var self = this, A = this.F[a], D = this.F[1 - a], color = FIG.TEAM[a], now = this.clock;
    var reach = ult ? figSolve(POSES.kickHit).fF[0] : figSolve(POSES.punchHit).hF[0];
    var step = Math.abs(D.base - A.base) - reach - (ult ? 26 : 40);   // 주먹/발이 상대 몸에 닿는 거리

    function impact(t) {
      var hit = A.world(ult ? A.last.fF : A.last.hF);
      self.addFx({ type: "ring", x: hit[0], y: hit[1], c: color, size: ult ? 90 : 55, life: 380 });
      self.addFx({ type: "spark", x: hit[0], y: hit[1], c: color, size: ult ? 70 : 45, n: ult ? 12 : 8, a0: Math.random(), life: 300 });
      self.addFx({ type: "text", x: D.base, y: 70, c: color, txt: "−" + dmg, crit: ult, life: 1000 });
      self.shake = ult ? 16 : 7;
      D.flash = 1;
      if (ult) self.replay(self.els.flash, "on");
      var stop = ult ? 160 : 110;   // 맞는 순간 멈칫(타격감)
      var react = ult
        ? [{ hold: stop }, { to: POSES.hurtBig, dur: 170, ease: "outCubic" }, { to: POSES.land, dur: 150, ease: "inQuad" }]
        : [{ hold: stop }, { to: POSES.hurt, dur: 130, ease: "outCubic" }];
      if (ko) react.push({ to: POSES.down, dur: 520, ease: "outBack", done: function () {
        D.breathe = false;
        self.els.koText.textContent = a === 0 ? "VICTORY · 승리" : "DEFEAT · 패배";
        self.els.ko.classList.add("on");
        A.play([{ to: POSES.win, dur: 300, ease: "inOutSine" }], self.clock);
        A.loop = [{ to: POSES.winUp, dur: 230, ease: "outCubic" }, { to: POSES.win, dur: 230, ease: "inQuad" }, { hold: 120 }];
      } });
      else react.push({ to: FIG_IDLE, dur: 450, ease: "inOutCubic" });
      D.play(react, t);
    }

    if (!ult) {
      A.play([
        { to: POSES.punchWind, dur: 120, ease: "inOutSine" },
        { to: figWithX(POSES.punchHit, step), dur: 85, ease: "outQuart", trail: "hand", done: impact },
        { hold: 110, trail: "hand" },
        { to: FIG_IDLE, dur: 360, ease: "inOutCubic" }
      ], now);
    } else {
      var b = this.els.banner;
      b.className = "banner " + (a === 0 ? "me" : "opp");
      b.style.setProperty("--c", color); b.style.setProperty("--d", a === 0 ? 1 : -1);
      this.els.bannerB.textContent = A.hero.name + " — 궁극기!";
      this.els.bannerS.textContent = "3연속 정답";
      this.replay(b, "go");
      A.play([
        { hold: 450 },
        { to: figWithX(POSES.crouch, step * .3), dur: 150, ease: "inOutSine" },
        { to: figWithX(POSES.chamber, step * .75), dur: 120, ease: "outCubic", trail: "foot" },
        { to: figWithX(POSES.kickHit, step), dur: 85, ease: "outQuart", trail: "foot", done: impact },
        { hold: 160, trail: "foot" },
        { to: figWithX(POSES.kickBack, step * .7), dur: 170, ease: "inOutSine" },
        { to: FIG_IDLE, dur: 340, ease: "inOutCubic" }
      ], now);
    }
  },

  addFx: function (o) { o.t0 = this.clock; this.fx.push(o); },
  renderFx: function () {
    if (!this.fxLayer) return;
    var now = this.clock, s = "";
    this.fx = this.fx.filter(function (f) { return now - f.t0 < f.life; });
    this.fx.forEach(function (f) {
      var k = (now - f.t0) / f.life, x = f.x, y = f.y;
      if (f.type === "ring") s += '<circle cx="' + x + '" cy="' + y + '" r="' + (6 + f.size * k) + '" fill="none" stroke="' + f.c + '" stroke-width="' + (1 + 5 * (1 - k)) + '" opacity="' + (1 - k) + '"/>';
      if (f.type === "spark") for (var i = 0; i < f.n; i++) {
        var an = f.a0 + i / f.n * Math.PI * 2, r1 = 10 + f.size * .6 * k, r2 = 22 + f.size * k;
        s += '<line x1="' + (x + Math.cos(an) * r1) + '" y1="' + (y + Math.sin(an) * r1) + '" x2="' + (x + Math.cos(an) * r2) + '" y2="' + (y + Math.sin(an) * r2) +
             '" stroke="' + (i % 2 ? "#fff" : f.c) + '" stroke-width="3" stroke-linecap="round" opacity="' + (1 - k) + '"/>';
      }
      if (f.type === "text") {
        var sc = k < .12 ? .6 + k / .12 * .7 : 1.3 - Math.min(.3, (k - .12) * 1.5);
        s += '<g transform="translate(' + x + ' ' + (y - 60 * EASE.outCubic(k)) + ') scale(' + sc.toFixed(2) + ')" opacity="' + (k > .7 ? (1 - k) / .3 : 1).toFixed(2) + '">' +
          (f.crit ? '<text y="-30" text-anchor="middle" font-size="14" font-weight="900" letter-spacing="3" fill="#ffe066" stroke="#000" stroke-width="3" paint-order="stroke">CRITICAL</text>' : "") +
          '<text text-anchor="middle" font-size="' + (f.crit ? 44 : 32) + '" font-weight="900" font-style="italic" fill="' + (f.crit ? "#ffe066" : "#fff") +
          '" stroke="' + f.c + '" stroke-width="4" paint-order="stroke">' + f.txt + '</text></g>';
      }
    });
    this.fxLayer.innerHTML = s;
  }
};
