/* Little Lions: the practice server. Only ever loaded on localhost (see js/net.js).
 * Runs the real worker.js in the page, so the shared parts can be tried before there is a server.
 * Tabs of one browser share it: the first tab holds the Hall, the others reach it over a BroadcastChannel. */
import { Hall } from "./worker.js";

const LIMITS = Hall.LIMITS;
// How long the lists of looks are in the game today (LIMITS leaves room for more, and the game does not draw what
// it does not have). js/net.js hands start() the real lengths; these are for when nobody does.
const SHOWN = { animals: 13, coats: 12, necks: 13, hats: 8, eyes: 8 };

const STORE = "tibbies.practice.v2", ORIGIN = "http://localhost:4000";

export function makeCtx(store) {
  const map = new Map(store ? Object.entries(JSON.parse(localStorage.getItem(store) || "{}")) : []), socks = [], copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const save = () => { if (store) { try { localStorage.setItem(store, JSON.stringify(Object.fromEntries(map))); } catch (e) {} } };
  return {
    socks, map,
    blockConcurrencyWhile(fn) { this.ready = fn(); return this.ready; },
    storage: {
      async get(k) { return copy(map.get(k)); },
      async put(k, v) { map.set(k, copy(v)); save(); },
      async delete(k) { const had = map.delete(k); save(); return had; },
      async list(o) { return new Map([...map].filter((e) => e[0].startsWith((o && o.prefix) || "")).map((e) => [e[0], copy(e[1])])); },
    },
    acceptWebSocket(ws) { socks.push(ws); },
    getWebSockets() { return socks.filter((w) => w.open); },
  };
}
// the server's end of a pretend socket. out(text or null): what goes to the player (null: closed)
export function makeSock(out) {
  let att = null;
  return {
    open: true,
    send(s) { if (!this.open) throw new Error("closed"); out(s); },
    close(code) { if (this.open) { this.open = false; this.code = code; out(null, code); } },
    serializeAttachment(v) { att = JSON.stringify(v); },
    deserializeAttachment() { return att === null ? null : JSON.parse(att); },
  };
}

export async function start(shown) {
  Object.assign(SHOWN, shown);
  const bc = new BroadcastChannel("tibbies.hall"), me = Math.random().toString(36).slice(2), waits = {}, mine = {}, theirs = {};
  let hall = null, n = 0, line = Promise.resolve();

  const ask = async (path, body, who) => {
    await hall.ctx.ready;
    const res = await hall.fetch(new Request(ORIGIN + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, headers: { "X-From": who } }));
    return res.json();
  };
  const connect = async (who, out) => {
    await hall.ctx.ready;
    const ws = makeSock(out);
    if (!hall.seat(ws, who)) { ws.send('["full"]'); ws.close(4003); }
    return { ws, say: (t) => (line = line.then(() => ws.open && hall.webSocketMessage(ws, t))), bye: () => { if (ws.open) { ws.open = false; hall.webSocketClose(ws); } } };
  };

  bc.onmessage = async (e) => {
    const m = e.data;
    if (m.to && m.to !== me) return;
    if (m.k === "re" && waits[m.n]) { waits[m.n](m.v); delete waits[m.n]; }
    else if (m.k === "down" && mine[m.s]) mine[m.s](m.t, m.code);
    else if (hall && m.k === "ask") bc.postMessage({ k: "re", to: m.from, n: m.n, v: await ask(m.path, m.body, m.from) });
    else if (hall && m.k === "open") { theirs[m.s] = connect(m.from, (t, code) => bc.postMessage({ k: "down", to: m.from, s: m.s, t, code })); }
    else if (hall && m.k === "up" && theirs[m.s]) (await theirs[m.s]).say(m.t);
    else if (hall && m.k === "bye" && theirs[m.s]) { (await theirs[m.s]).bye(); delete theirs[m.s]; }
  };

  const host = async () => { hall = new Hall(makeCtx(STORE), {}); await hall.ctx.ready; await pretend(ask, connect); };
  if (navigator.locks) {
    await new Promise((done) => {
      navigator.locks.request("tibbies.hall", { ifAvailable: true }, (lock) => {
        if (lock) { host().then(done); return new Promise(() => {}); }
        // somebody else has it; take over when that tab goes
        navigator.locks.request("tibbies.hall", () => { host(); return new Promise(() => {}); });
        done();
      });
    });
  } else await host();

  return {
    hall: () => hall,
    call(path, body) {
      if (hall) return ask(path, body, me);
      return new Promise((done, no) => { const k = me + ++n; waits[k] = done; bc.postMessage({ k: "ask", from: me, n: k, path, body }); setTimeout(() => no(new Error("no answer")), 3000); });
    },
    // looks like a WebSocket to net.js
    socket() {
      const s = me + ++n, w = { readyState: 0, onopen: null, onmessage: null, onclose: null };
      const down = (t, code) => setTimeout(() => {
        if (t === null) { if (w.readyState !== 3) { w.readyState = 3; if (w.onclose) w.onclose({ code: code || 1000 }); } } else if (w.onmessage && w.readyState === 1) w.onmessage({ data: t });
      }, 20);
      let c = null;
      if (hall) c = connect(me, down); else { mine[s] = down; bc.postMessage({ k: "open", from: me, s }); }
      setTimeout(() => { if (w.readyState === 0) { w.readyState = 1; if (w.onopen) w.onopen(); } }, 10);
      w.send = (t) => { if (t === "ping") return; if (c) c.then((x) => x.say(t)); else bc.postMessage({ k: "up", s, t }); };
      w.close = () => { if (w.readyState === 3) return; w.readyState = 3; if (c) c.then((x) => x.bye()); else bc.postMessage({ k: "bye", s }); if (w.onclose) w.onclose({ code: 1000 }); };
      return w;
    },
  };
}

// a few pretend visitors: two who walk about, some who are asleep, and something on the boards
async function pretend(ask, connect) {
  const R = (n) => Math.floor(Math.random() * n), key = (i) => ("" + i).padStart(32, "a");
  const look = (i) => (i % 5 === 4 ? [1 + (i % (SHOWN.animals - 1)), 0, 0, 0, 0] : [0, (i * 3) % SHOWN.coats, (i * 5) % 16, (i * 2) % SHOWN.necks, i % SHOWN.hats].concat(i % 3 === 1 ? [1 + (i % (SHOWN.eyes - 1))] : []));   // (one in three has sunglasses on)
  for (let c = 0; c < LIMITS.causes; c++) await ask("/give", { key: key(20), name: [1, 1], look: look(1), to: c, n: 900 - 250 * c }, "c" + c);
  for (let i = 0; i < 14; i++) {
    const who = { key: key(i), name: [(i * 7 + 3) % LIMITS.names, (i * 5) % LIMITS.titles], look: look(i) };
    await ask("/score", { ...who, floor: 4 + ((i * 11) % 33), pong: (i * 5) % 19, given: (i * 370) % 2900 }, "p" + i);
    await ask("/book", { ...who, note: i % 3 ? (i * 3) % LIMITS.notes : ["For Maple, the best girl. She would have loved the wall.", "hi!!", "My daughter named her tibbie after our old dog and we both cried. Thank you \u2665", "WOOF", "floor 30 or bust"][i / 3] }, "p" + i);
    if (i < 9) {
      const c = await connect("p" + i, () => {});
      await c.say(JSON.stringify(["hi", who.key, who.name, who.look]));
      let x = 60 + ((i * 97) % 360), y = 170 + ((i * 41) % 120);
      await c.say(JSON.stringify(["m", x, y, 0, 0]));
      if (i > 1) { c.bye(); continue; }
      let tx = x, ty = y, still = 0;
      setInterval(() => {
        if (still > 0) { still--; return; }
        const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy);
        if (d < 8) {
          tx = 60 + R(360); ty = 190 + R(100); still = 8 + R(20);
          const r = R(6);
          c.say(JSON.stringify(["m", Math.round(x), Math.round(y), 0, r === 1 ? 3 : r === 2 ? 5 : 0]));
          if (r === 3) c.say(JSON.stringify(["say", R(LIMITS.says)]));
          if (r === 4) c.say('["bark"]');
          if (r === 5) c.say('["pet",0]');
          return;
        }
        x += (dx / d) * 8; y += (dy / d) * 8;
        c.say(JSON.stringify(["m", Math.round(x), Math.round(y), Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0, 1]));
      }, 200);
    }
  }
}
