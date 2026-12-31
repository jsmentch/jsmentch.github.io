/* Little Lions: the shared part. Score board, guest book and the Far Meadow.
 *
 * In the meadow nobody can send words: every message is a few whole numbers that point into lists the game
 * already has. The guest book is the one place to type (okNote): one short line each, shown as it was written.
 * Nothing is approved or filtered; the owner can take a line out (admin: unsign). No accounts are kept: a player is known
 * by the SHA-256 of a random key made in their own browser. An address is only ever kept as a hash with a salt
 * that is thrown away every day, to stop one place from using up everybody's share.
 *
 * It closes itself for the rest of the day (UTC) when it has done a day's work (BUDGET, well inside Cloudflare's
 * free limits). Everything is in one Durable Object, the Hall, which sleeps when nobody is about and forgets
 * whatever is not in storage: so its storage is five values (day, scores, book, visits, causes), five rows to wake up. */

// At least as long as each list in the game (js/net.js, js/look.js), with room for what is still to come: the game
// checks what it draws against its own lists (net.good). A test checks that none is too short. Never lower one.
const LIMITS = { animals: 16, coats: 12, marks: 16, necks: 16, hats: 16, eyes: 16, names: 64, titles: 24, says: 24, notes: 20, note: 80, floor: 120, pong: 2000, given: 999999, gift: 10000, causes: 3, who: 64, gear: 24, kinds: 3, letter: 300 };
// a day's work for all; and for one address: calls, meadow messages, and people never seen before
const BUDGET = { calls: 40000, talk: 600000, rows: 40000, fresh: 300, noise: 1000000 };   // noise: every message that arrives, listened to or not
const EACH = { minute: 40, calls: 2000, talk: 60000, fresh: 8, letters: 6 };
const KEEP = { scores: 1500, book: 1000, visits: 60, addresses: 3000, letters: 150, lettersADay: 60 };
const ROOM = { people: 24, perAddress: 4, w: 480, h: 320, tick: 200, hello: 10000, idle: 330000, longest: 6 * 3600000, perSecond: 12 };
const ORIGINS = ["https://jeffmentch.com", "https://www.jeffmentch.com", "http://localhost:4000", "http://127.0.0.1:4000"];
const DAY = 86400000, BODY = 1024, SAVE = 10000;

const whole = (v, max) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < max;
// a name is the player's own tibbie's name, as typed in their game: up to 12 Latin letters, digits, spaces, - and '
// (or, from a copy of the game loaded before that, a pair of numbers into the old lists)
const okName = (n) => typeof n === "string" ? n.length >= 1 && n.length <= 12 && n === n.trim() && /^[\w \-'\u2019\u00c0-\u00ff]+$/.test(n)
  : Array.isArray(n) && n.length === 2 && whole(n[0], LIMITS.names) && whole(n[1], LIMITS.titles);
// a line in the guest book: up to 80 of the characters the game can draw, or the number of an old set phrase
const okText = (w, most) => typeof w === "string" && w.length >= 1 && w.length <= most && w === w.trim() &&
  /^[ -~\u00a1-\u00ff\u0152\u0153\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u2190-\u2193\u2605\u2665\u266a]+$/.test(w);
const okNote = (w) => whole(w, LIMITS.notes) || okText(w, LIMITS.note);
// [animal, coat, marks, neck, hat], and what is worn on the eyes if there is anything (older games never say)
const okLook = (l) => Array.isArray(l) && (l.length === 5 || (l.length === 6 && whole(l[5], LIMITS.eyes))) && whole(l[0], LIMITS.animals) && whole(l[1], LIMITS.coats) && whole(l[2], LIMITS.marks) && whole(l[3], LIMITS.necks) && whole(l[4], LIMITS.hats);
// what went down on somebody's deepest trip: who they went as (a), the team (t), each [who, level of their move,
// steps past Master]; cave gear (g: carried, its level, worn, its level; c: charm, its level, collar, its level); the general cards taken (u). Numbers only.
const okMove = (m) => Array.isArray(m) && m.length === 3 && whole(m[0], LIMITS.who) && whole(m[1], 6) && whole(m[2], 500);
function okRun(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return null;
  if (!Array.isArray(r.t) || r.t.length > 8 || !r.t.every(okMove)) return null;
  if (r.a !== undefined && r.a !== null && !okMove(r.a)) return null;
  if (!Array.isArray(r.g) || r.g.length !== 4 || !whole(r.g[0], LIMITS.gear) || !whole(r.g[1], 100) || !whole(r.g[2], LIMITS.gear) || !whole(r.g[3], 100)) return null;
  if (r.c !== undefined && (!Array.isArray(r.c) || r.c.length !== 4 || !whole(r.c[0], LIMITS.gear) || !whole(r.c[1], 100) || !whole(r.c[2], LIMITS.gear) || !whole(r.c[3], 100))) return null;
  if (!Array.isArray(r.u) || r.u.length > 16 || !r.u.every((v) => whole(v, 10))) return null;
  const out = { t: r.t, g: r.g, u: r.u };
  if (r.a) out.a = r.a;
  if (r.c) out.c = r.c;
  return out;
}
const okKey = (k) => typeof k === "string" && /^[0-9a-f]{32}$/.test(k);

async function hash(text, bytes) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  let s = "";
  for (let i = 0; i < bytes; i++) s += d[i].toString(16).padStart(2, "0");
  return s;
}
const idOf = (key) => hash("little-lions:" + key, 12);

// one household: an IPv4 address, or the first half of an IPv6 one (the rest is theirs to change at will)
function household(ip) {
  if (!ip || !ip.includes(":")) return ip || "?";
  const [a, b] = ip.toLowerCase().split("::"), head = a ? a.split(":") : [], tail = b ? b.split(":") : [];
  while (ip.includes("::") && head.length + tail.length < 8) head.push("0");
  return head.concat(tail).slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}

function answer(body, status, origin) {
  const h = { "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin" };
  if (origin) h["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status: status || 200, headers: h });
}
// a browser cannot read why a socket was refused: so it is let in, told, and shown out
function tell(msg) {
  const pair = new WebSocketPair();
  pair[1].accept(); pair[1].send(JSON.stringify(msg)); pair[1].close(4003, "no");
  return new Response(null, { status: 101, webSocket: pair[0] });
}
// no more than BODY bytes, whatever the length is said to be. null: too long
async function shortText(request) {
  if (+(request.headers.get("Content-Length") || 0) > BODY) return null;
  if (!request.body) return "";
  const reader = request.body.getReader(), dec = new TextDecoder();
  let n = 0, s = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return s + dec.decode();
    n += value.byteLength;
    if (n > BODY) { reader.cancel().catch(() => {}); return null; }
    s += dec.decode(value, { stream: true });
  }
}

// remembered between calls, for as long as Cloudflare keeps this copy: when a closed Hall opens, and the board
let restUntil = 0, shown = null, shownAt = 0;

let wrong = 0;   // bad guesses at the owner's secret, since this copy of the Worker woke
export default {
  async fetch(request, env) {
    const url = new URL(request.url), from = request.headers.get("Origin"), origin = ORIGINS.includes(from) ? from : null;
    if (from && !origin) return answer({ ok: false }, 403);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": origin || ORIGINS[0], "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" } });
    }
    const want = request.method + " " + url.pathname, socket = want === "GET /meadow";
    // The owner's own door (tools/tibbies/board_admin.py): there only if a secret called ADMIN is set on the
    // Worker, and it answers "no such page" to anybody who does not know it.
    if (want === "POST /admin") {
      const body = !from && typeof env.ADMIN === "string" && env.ADMIN.length >= 16 && wrong < 30 ? await shortText(request) : null;
      let b = null;
      try { b = JSON.parse(body); } catch (e) {}
      if (!b || typeof b.secret !== "string" || (await hash("a:" + b.secret, 32)) !== (await hash("a:" + env.ADMIN, 32))) { if (body) wrong++; return answer({ ok: false }, 404); }
      const res = await env.HALL.get(env.HALL.idFromName("hall-1")).fetch(new Request(request.url, { method: "POST", headers: { "X-Admin": "1" }, body: JSON.stringify({ do: b.do, id: b.id, name: b.name, cause: b.cause, n: b.n }) }));
      shown = null;
      return answer(await res.json(), res.status);
    }
    if (!["GET /board", "POST /score", "POST /book", "POST /give", "POST /forget", "POST /letter", "GET /meadow"].includes(want)) return answer({ ok: false }, 404, origin);
    // a browser always says where it comes from when it opens a socket or posts
    if (want !== "GET /board" && !origin) return answer({ ok: false }, 403);
    if (socket && (request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return answer({ ok: false }, 426, origin);
    const now = Date.now(), until = env.OPEN === "0" ? now + 3600000 : restUntil;
    if (until > now) return socket ? tell(["resting", until]) : answer({ ok: false, resting: true, until: until }, 200, origin);
    if (want === "GET /board" && shown && now - shownAt < 30000) return answer(shown, 200, origin);
    try {
      const headers = { "X-From": household(request.headers.get("CF-Connecting-IP")) };
      let ask;
      if (socket) { ask = new Request(request); ask.headers.set("X-From", headers["X-From"]); }
      else if (request.method === "POST") {
        const body = await shortText(request);
        if (body === null) return answer({ ok: false }, 400, origin);
        ask = new Request(request.url, { method: "POST", headers, body });
      } else ask = new Request(request.url, { headers });
      const res = await env.HALL.get(env.HALL.idFromName("hall-1")).fetch(ask);
      if (res.status === 101) return res;
      const r = await res.json();
      if (r.resting) restUntil = r.until;
      if (socket) return tell(r.resting ? ["resting", r.until] : [r.full ? "full" : "slow"]);
      if (r.ok && want === "GET /board") { shown = r; shownAt = now; }
      if (r.ok && r.board) { shown = r.board; shownAt = now; }
      if (r.ok && want === "POST /forget") shown = null;
      return answer(r, res.status, origin);
    } catch (e) {
      return socket ? tell(["away"]) : answer({ ok: false }, 503, origin);
    }
  },
};

export class Hall {
  // (here and not exported: Cloudflare takes every export of this file for something it should run)
  static LIMITS = LIMITS;
  static BUDGET = BUDGET;
  static EACH = EACH;
  static household = household;
  static shortText = shortText;

  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.now = () => Date.now();
    this.scores = new Map(); this.book = new Map(); this.visits = new Map();
    this.day = null;              // today: { day, salt, calls, talk, rows, fresh, who: { hashed address: [calls, talk, fresh, shown out] } }
    this.saving = null; this.moved = new Map(); this.timer = null;
    this.rate = new Map();        // hashed address -> [minute, calls]
    this.pace = new Map();        // connection -> [second, messages, strikes]
    if (ctx.setWebSocketAutoResponse && typeof WebSocketRequestResponsePair !== "undefined") {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    }
    ctx.blockConcurrencyWhile(async () => {
      for (const k of ["scores", "book", "visits"]) this[k] = new Map((await ctx.storage.get(k)) || []);
      const c = await ctx.storage.get("causes");   // biscuits given to each of the game's causes, by everybody together
      this.causes = Array.from({ length: LIMITS.causes }, (_, i) => (Array.isArray(c) && c[i]) || 0);
      this.barred = new Set((await ctx.storage.get("barred")) || []);   // players the owner has shown out for good
      this.day = (await ctx.storage.get("day")) || null;
    });
  }

  // ---- a day's work
  today() {
    const day = Math.floor(this.now() / DAY);
    if (!this.day || this.day.day !== day) this.day = { day: day, salt: crypto.randomUUID(), calls: 0, talk: 0, rows: 0, fresh: 0, noise: 0, who: {} };
    return this.day;
  }
  spent() { const d = this.today(); return d.calls >= BUDGET.calls || d.talk >= BUDGET.talk || d.noise >= BUDGET.noise || d.rows >= BUDGET.rows; }
  until() { return (this.today().day + 1) * DAY; }
  // what one address has done today. (More addresses than we care to count: the rest share one)
  who(a) {
    const w = this.today().who;
    if (!w[a] && Object.keys(w).length >= KEEP.addresses) a = "others";
    return w[a] || (w[a] = [0, 0, 0, 0]);
  }
  // counted: false when it is one too many. A refusal is not charged to everybody
  spend(what, a) {
    const mine = this.who(a), i = what === "calls" ? 0 : 1;
    if (mine[i] >= EACH[what] && a !== "?") return false;
    mine[i]++; this.today()[what]++;
    this.later();
    return true;
  }
  // The count is stored a moment later (and a waiting timer keeps the Hall from dozing off before it is)
  later() { if (!this.saving) this.saving = setTimeout(() => this.save(), SAVE); }
  save() { clearTimeout(this.saving); this.saving = null; this.today().rows++; return this.ctx.storage.put("day", this.day); }
  keep(name) { this.today().rows++; this.later(); return this.ctx.storage.put(name, [...this[name]]); }
  // Somebody never seen before: so many a day, or a script with a new key each time would push everybody out
  admit(id, a) {
    if (this.scores.has(id) || this.book.has(id) || this.visits.has(id)) return true;
    const d = this.today(), mine = this.who(a);
    if (d.fresh >= BUDGET.fresh || mine[2] >= EACH.fresh) return false;
    d.fresh++; mine[2]++; this.later();
    return true;
  }
  async rest() {
    if (this.closed !== this.day.day) { this.closed = this.day.day; await this.save(); }
    for (const [ws, p] of this.open()) this.shut(ws, p, 4001, ["resting", this.until()]);
  }

  // ---- calls
  async fetch(request) {
    if (request.headers.get("X-Admin") === "1" && new URL(request.url).pathname === "/admin") return this.admin(await request.json());
    if (this.spent()) { await this.rest(); return answer({ ok: false, resting: true, until: this.until() }); }
    const now = this.now(), a = await hash(this.today().salt + (request.headers.get("X-From") || "?"), 8);
    const minute = Math.floor(now / 60000), r = this.rate.get(a);
    if (this.rate.size > 2000) this.rate.clear();
    if (!r || r[0] !== minute) this.rate.set(a, [minute, 1]);
    else if (++r[1] > EACH.minute) return answer({ ok: false, slow: true }, 429);
    if (!this.spend("calls", a)) return answer({ ok: false, slow: true }, 429);
    const path = new URL(request.url).pathname;
    if (path === "/board") return answer(this.board());
    if (path === "/meadow") return this.join(a);
    let b = null;
    try { b = JSON.parse(await request.text()); } catch (e) {}
    if (path === "/letter") return this.letter(b, a);
    if (!b || typeof b !== "object" || !okKey(b.key)) return answer({ ok: false }, 400);
    const id = await idOf(b.key);
    if (path === "/forget") { await this.forget(id); return answer({ ok: true }); }
    if (this.barred.has(id)) return answer({ ok: false }, 403);
    if (!okName(b.name) || !okLook(b.look)) return answer({ ok: false }, 400);
    // A Story game (story: 1) may visit the meadow and sign the book, and that is all: it has no scores and gives
    // nothing. The game itself does not ask; this is for one that does. Nothing about it is kept.
    if (b.story !== undefined && !whole(b.story, 2)) return answer({ ok: false }, 400);
    if (b.story && path === "/give") return answer({ ok: false, story: true });
    if (b.story && path === "/score") {
      await this.dress(id, b);   // (its line in the book still follows its name and look)
      return answer({ ok: true, rank: this.ranks(id), board: this.board() });
    }
    if (path === "/score") {
      if (!whole(b.floor, LIMITS.floor + 1) || !whole(b.pong, LIMITS.pong + 1)) return answer({ ok: false }, 400);
      const given = b.given === undefined ? 0 : b.given;   // (a game from before the offering bowl says nothing of it)
      if (!whole(given, LIMITS.given + 1)) return answer({ ok: false }, 400);
      if (!this.admit(id, a)) return answer({ ok: false, tomorrow: true });
      const had = this.scores.get(id), was = had || { f: 0, p: 0, ft: now, pt: now }, wasG = was.g || 0;
      if (b.run !== undefined && !okRun(b.run)) return answer({ ok: false }, 400);
      const v = { n: b.name, l: b.look, ...(was.x ? { x: was.x } : {}), f: Math.max(was.f, b.floor), p: Math.max(was.p, b.pong), ft: b.floor > was.f ? now : was.ft, pt: b.pong > was.p ? now : was.pt };
      if (given > wasG) { v.g = given; v.gt = now; } else { if (wasG) v.g = wasG; if (was.gt) v.gt = was.gt; }
      // the trip that made the floor stays with it: a new one only with a floor at least as deep
      const r = b.run && b.floor >= was.f ? okRun(b.run) : b.floor > was.f ? null : was.r;
      if (r) v.r = r;
      if (JSON.stringify(v) !== JSON.stringify(had)) { this.scores.set(id, v); this.trimScores(); await this.keep("scores"); }
      await this.dress(id, b);
      return answer({ ok: true, rank: this.ranks(id), board: this.board() });
    }
    // Biscuits for somebody else: a cause (by number), or a player on the boards (by the first letters of their id).
    // They are added up here, for nobody else could; what a player gives in their own name comes with /score.
    if (path === "/give") {
      if (!whole(b.n, LIMITS.gift + 1) || b.n < 1) return answer({ ok: false }, 400);
      if (whole(b.to, LIMITS.causes)) {
        this.causes[b.to] = Math.min(1e9, this.causes[b.to] + b.n);
        this.today().rows++; this.later(); await this.ctx.storage.put("causes", this.causes);
        return answer({ ok: true, board: this.board() });
      }
      if (typeof b.to !== "string" || !/^[0-9a-f]{8}$/.test(b.to) || id.startsWith(b.to)) return answer({ ok: false }, 400);
      const to = [...this.scores.keys()].find((i) => i.startsWith(b.to));
      if (!to) return answer({ ok: false, gone: true });
      const v = this.scores.get(to);
      v.x = Math.min(LIMITS.given, (v.x || 0) + b.n); v.gt = now;
      await this.keep("scores");
      return answer({ ok: true, board: this.board() });
    }
    if (!okNote(b.note)) return answer({ ok: false }, 400);
    if (!this.admit(id, a)) return answer({ ok: false, tomorrow: true });
    const v = { n: b.name, l: b.look, w: b.note, t: now }, had = this.book.get(id);
    if (!had || JSON.stringify([had.n, had.l, had.w]) !== JSON.stringify([v.n, v.l, v.w])) {
      this.book.set(id, v); this.trim(this.book, KEEP.book); await this.keep("book");
    }
    return answer({ ok: true, board: this.board() });
  }

  // a new name or look shows beside their line in the guest book too
  async dress(id, b) {
    const bk = this.book.get(id);
    if (bk && JSON.stringify([bk.n, bk.l]) !== JSON.stringify([b.name, b.look])) { bk.n = b.name; bk.l = b.look; await this.keep("book"); }
  }

  // A bug or a thought, for the owner alone (admin: letters). No name, key or address is kept with it: only its
  // kind, the words, the version of the game, and whether it was a touch screen. Read from storage when needed, so waking costs no more.
  async letter(b, a) {
    if (!b || typeof b !== "object" || !whole(b.kind, LIMITS.kinds) || !okText(b.text, LIMITS.letter) || typeof b.v !== "string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(b.v) || !whole(b.touch, 2)) return answer({ ok: false }, 400);
    const d = this.today(), mine = this.who(a);
    if ((d.letters || 0) >= KEEP.lettersADay || (mine[4] || 0) >= EACH.letters) return answer({ ok: false, tomorrow: true });
    d.letters = (d.letters || 0) + 1; mine[4] = (mine[4] || 0) + 1; d.rows++; this.later();
    const box = (await this.ctx.storage.get("letters")) || [];
    box.push({ i: (box.length ? box[box.length - 1].i : 0) + 1, k: b.kind, w: b.text, v: b.v, touch: b.touch, t: this.now() });
    await this.ctx.storage.put("letters", box.slice(-KEEP.letters));
    return answer({ ok: true });
  }

  // f: floor, p: ping-pong wins, g: biscuits (g: given in their own name, x: given to them by others)
  worth(v, k) { return k === "g" ? Math.min(LIMITS.given, (v.g || 0) + (v.x || 0)) : v[k]; }
  best(k) { return [...this.scores].filter((e) => this.worth(e[1], k) > 0).sort((a, b) => this.worth(b[1], k) - this.worth(a[1], k) || a[1][k + "t"] - b[1][k + "t"]); }
  rank(k, id) { return this.best(k).findIndex((e) => e[0] === id) + 1; }
  ranks(id) { return { floor: this.rank("f", id), pong: this.rank("p", id), given: this.rank("g", id) }; }
  // nobody's id goes out whole: the first eight letters are enough for the game to mark your own row
  // (eyes: 1 says that a look may have its sixth number)
  board() {
    const top = (k) => this.best(k).slice(0, 20).map((e) => ({ id: e[0].slice(0, 8), n: e[1].n, l: e[1].l, v: this.worth(e[1], k), ...(k === "f" && e[1].r ? { r: e[1].r } : {}) }));
    const book = [...this.book].sort((a, b) => b[1].t - a[1].t).slice(0, 60).map((e) => ({ id: e[0].slice(0, 8), n: e[1].n, l: e[1].l, w: e[1].w }));
    return { ok: true, floors: top("f"), pong: top("p"), given: top("g"), causes: this.causes, book: book, here: this.people().length, eyes: 1 };
  }
  trimScores() {
    if (this.scores.size <= KEEP.scores) return;
    // whoever is furthest from the top of every list goes
    const place = new Map([...this.scores.keys()].map((id) => [id, 1e9]));
    for (const k of ["f", "p", "g"]) this.best(k).forEach((e, i) => place.set(e[0], Math.min(place.get(e[0]), i)));
    let last = null;
    for (const e of place) if (!last || e[1] > last[1]) last = e;
    this.scores.delete(last[0]);
  }
  trim(map, keep) {
    while (map.size > keep) {
      let old = null;
      for (const e of map) if (!old || e[1].t < old[1].t) old = e;
      map.delete(old[0]);
    }
  }
  // The owner's tools, by the first eight letters of a player's id (the board shows them):
  // list (everything, with ids), letters (what people have written to the owner), bin (throw one away), cause (set a cause's total), remove (their rows; they may post again), unsign (only their line in the guest book), rename, bar (remove, and never again), unbar.
  async admin(b) {
    const row = (e) => ({ id: e[0].slice(0, 8), name: e[1].n, floor: e[1].f, pong: e[1].p, given: e[1].g || e[1].x ? this.worth(e[1], "g") : undefined, note: e[1].w });
    if (b.do === "list") {
      return answer({ ok: true, scores: [...this.scores].map(row), book: [...this.book].map(row), meadow: this.people().map((e) => ({ id: e[1].id.slice(0, 8), name: e[1].n })),
        naps: [...this.visits].map(row), barred: [...this.barred].map((i) => i.slice(0, 8)), causes: this.causes });
    }
    if (b.do === "letters") return answer({ ok: true, letters: (await this.ctx.storage.get("letters")) || [] });
    if (b.do === "bin") {   // throw one letter away, by its number (0: all of them)
      if (!whole(b.n, 1e9)) return answer({ ok: false, why: "n" }, 400);
      const box = (await this.ctx.storage.get("letters")) || [], left = b.n ? box.filter((e) => e.i !== b.n) : [];
      if (left.length !== box.length) await this.ctx.storage.put("letters", left);
      return answer({ ok: true, changed: box.length - left.length });
    }
    if (b.do === "cause") {   // put a cause's total right
      if (!whole(b.cause, LIMITS.causes) || !whole(b.n, 1e9)) return answer({ ok: false, why: "cause" }, 400);
      this.causes[b.cause] = b.n; await this.ctx.storage.put("causes", this.causes);
      return answer({ ok: true, changed: 1 });
    }
    if (typeof b.id !== "string" || !/^[0-9a-f]{8}$/.test(b.id)) return answer({ ok: false, why: "id" }, 400);
    const ids = new Set();
    for (const k of ["scores", "book", "visits"]) for (const i of this[k].keys()) if (i.startsWith(b.id)) ids.add(i);
    for (const [, p] of this.people()) if (p.id.startsWith(b.id)) ids.add(p.id);
    if (b.do === "unbar") {
      let n = 0;
      for (const i of [...this.barred]) if (i.startsWith(b.id)) { this.barred.delete(i); n++; }
      if (n) await this.ctx.storage.put("barred", [...this.barred]);
      return answer({ ok: true, changed: n });
    }
    if (b.do === "rename") {
      if (typeof b.name !== "string" || !okName(b.name)) return answer({ ok: false, why: "name" }, 400);
      for (const k of ["scores", "book", "visits"]) {
        let any = false;
        for (const i of ids) { const v = this[k].get(i); if (v) { v.n = b.name; any = true; } }
        if (any) await this.keep(k);
      }
      return answer({ ok: true, changed: ids.size });
    }
    if (b.do === "unsign") {
      let n = 0;
      for (const i of ids) if (this.book.delete(i)) n++;
      if (n) await this.keep("book");
      return answer({ ok: true, changed: n });
    }
    if (b.do !== "remove" && b.do !== "bar") return answer({ ok: false, why: "do" }, 400);
    for (const i of ids) { await this.forget(i); if (b.do === "bar") this.barred.add(i); }
    if (b.do === "bar" && ids.size) await this.ctx.storage.put("barred", [...this.barred]);
    return answer({ ok: true, changed: ids.size });
  }
  async forget(id) {
    for (const [ws, p] of this.people()) if (p.id === id) this.shut(ws, p, 4000, null, true);
    for (const k of ["scores", "book", "visits"]) if (this[k].delete(id)) await this.keep(k);
  }

  // ---- the Far Meadow. What is known of a connection is in its attachment, which outlives the Hall's sleep:
  // { c: connection, a: hashed address, t: last heard, b: since, no, id, n, l, x, y, d, s, out: gone (though it may linger) }
  open() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) { const p = ws.deserializeAttachment(); if (p && !p.out) out.push([ws, p]); }
    return out;
  }
  people(but) { return this.open().filter((e) => e[1].no && e[1].no !== but); }
  // Those who never said hello, and those who have done nothing for longer than the game itself allows.
  // (A ping is no sign of life: a script can send those for ever)
  sweep() {
    const now = this.now();
    for (const [ws, p] of this.open()) if (now - p.t > (p.no ? ROOM.idle : ROOM.hello) || now - p.b > ROOM.longest) this.shut(ws, p, 4002);
  }
  // room for one more? (apart from join, so that the practice server can use it)
  seat(ws, a) {
    this.sweep();
    if (this.who(a)[3] && a !== "?") return false;   // shown out for shouting: not again today
    const all = this.open();
    if (all.length >= ROOM.people || all.filter((e) => e[1].a === a).length >= ROOM.perAddress) return false;
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ c: crypto.randomUUID(), a: a, t: this.now(), b: this.now() });
    return true;
  }
  join(a) {
    const pair = new WebSocketPair();
    if (!this.seat(pair[1], a)) return answer({ ok: false, full: true });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  shout(msg, but) {
    const s = JSON.stringify(msg);
    for (const [ws] of this.people(but)) { try { ws.send(s); } catch (e) {} }
  }
  static card(p) { return { id: p.no, n: p.n, l: p.l, x: p.x, y: p.y, d: p.d, s: p.s }; }

  async webSocketMessage(ws, data) {
    const p = ws.deserializeAttachment(), now = this.now();
    // Cloudflare counts whatever arrives, and nothing makes a rude client hang up when it is shown out: so all of
    // it is counted here too, and whoever was shown out gets no new connection today
    this.today().noise++; this.later();
    if (!p || p.out) return;
    if (typeof data !== "string" || data.length > 256) return this.showOut(ws, p);
    // too many a second: not listened to, and after a while let go
    const sec = Math.floor(now / 1000);
    let r = this.pace.get(p.c);
    if (!r) this.pace.set(p.c, (r = [sec, 0, 0]));
    if (r[0] !== sec) { r[0] = sec; r[1] = 0; }
    if (++r[1] > ROOM.perSecond) { if (++r[2] > 60) this.showOut(ws, p); return; }
    if (this.spent()) return this.rest();
    if (!this.spend("talk", p.a)) return this.showOut(ws, p);
    let m = null;
    try { m = JSON.parse(data); } catch (e) {}
    if (!Array.isArray(m)) return;
    if (m[0] === "hi") {
      if (p.no || p.joining || !okKey(m[1]) || !okName(m[2]) || !okLook(m[3])) return;
      p.joining = 1; ws.serializeAttachment(p);
      const id = await idOf(m[1]), still = ws.deserializeAttachment();
      if (!still || still.out) return;
      if (this.barred.has(id)) { this.shut(ws, still, 4000, null, true); return; }
      // the same player in another tab: that one steps out
      for (const [w2, q] of this.people()) if (q.id === id) this.shut(w2, q, 4005, null, true);
      let no = this.lastNo || 0;
      for (const [, q] of this.people()) no = Math.max(no, q.no);
      const me = { c: p.c, a: p.a, no: no + 1, b: p.b, id: id, n: m[2], l: m[3], x: 200 + Math.floor(Math.random() * 80), y: 236 + Math.floor(Math.random() * 30), d: 0, s: 0, t: now };
      this.lastNo = me.no;
      ws.serializeAttachment(me);
      const here = new Set(this.people().map((q) => q[1].id));
      const nap = [...this.visits].filter((e) => !here.has(e[0])).sort((x, y) => y[1].t - x[1].t).slice(0, 12).map((e) => ({ n: e[1].n, l: e[1].l, x: e[1].x, y: e[1].y }));
      ws.send(JSON.stringify(["welcome", me.no, this.people(me.no).map((q) => Hall.card(q[1])), nap, me.x, me.y]));
      this.shout(["in", Hall.card(me)], me.no);
      return;
    }
    if (!p.no) return;
    if (m[0] === "m") {
      if (!whole(m[1], ROOM.w) || !whole(m[2], ROOM.h) || !whole(m[3], 4) || !whole(m[4], 7)) return;
      p.x = m[1]; p.y = m[2]; p.d = m[3]; p.s = m[4];
      this.moved.set(p.no, [p.no, p.x, p.y, p.d, p.s]);
      if (!this.timer) this.timer = setTimeout(() => { this.timer = null; const at = [...this.moved.values()]; this.moved.clear(); if (at.length) this.shout(["at", at]); }, ROOM.tick);
    } else if (m[0] === "say" && whole(m[1], LIMITS.says)) this.shout(["say", p.no, m[1]], p.no);
    else if (m[0] === "look" && okLook(m[1])) { p.l = m[1]; this.shout(["in", Hall.card(p)], p.no); }   // (dressed as somebody else: the others hear it as they would an arrival)
    else if (m[0] === "bark") this.shout(["bark", p.no], p.no);
    else if (m[0] === "pet" && whole(m[1], 1e9)) this.shout(["pet", p.no, m[1]], p.no);
    else return;
    p.t = now; ws.serializeAttachment(p);
  }

  // Out: told why if there is something to tell, and a nap is left where they last stood
  shut(ws, p, code, msg, quiet) {
    const saved = this.gone(ws, p, quiet);
    try { if (msg) ws.send(JSON.stringify(msg)); } catch (e) {}
    try { ws.close(code, "bye"); } catch (e) {}
    return saved;
  }
  showOut(ws, p) { this.who(p.a)[3]++; return this.shut(ws, p, 4004); }
  gone(ws, p, quiet) {
    if (p.out) return;
    p.out = 1;
    try { ws.serializeAttachment(p); } catch (e) {}
    this.pace.delete(p.c);
    if (!p.no) return;
    this.moved.delete(p.no);
    this.shout(["out", p.no]);
    if (quiet || this.spent() || !this.admit(p.id, p.a)) return;
    this.visits.set(p.id, { n: p.n, l: p.l, x: p.x, y: p.y, t: this.now() });
    this.trim(this.visits, KEEP.visits);
    return this.keep("visits");
  }
  async webSocketClose(ws) { const p = ws.deserializeAttachment(); if (p) await this.gone(ws, p); try { ws.close(); } catch (e) {} }
  async webSocketError(ws) { const p = ws.deserializeAttachment(); if (p) await this.gone(ws, p); }
}
