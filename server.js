'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const Arena = require(process.env.ARENA_PATH || './arena.js');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const USERS_F = path.join(DATA_DIR, 'users.json');
const SESS_F = path.join(DATA_DIR, 'sessions.json');
const TOKEN_TTL = 30 * 24 * 3600 * 1000;
const MAX_PER_ROOM = 10;

// ---------- persistence ----------
fs.mkdirSync(DATA_DIR, { recursive: true });
function load(f) { try { const o = JSON.parse(fs.readFileSync(f, 'utf8')); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
const ADMIN_ENV = new Set((process.env.ADMIN_USERS || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean)); // extra admins; the first account ever registered is admin too
const isAdmin = (l, u) => !!(u && u.admin) || ADMIN_ENV.has(l);
let users = load(USERS_F);     // lowercase username -> {username, salt, hash, data}
let sessions = load(SESS_F);   // token -> {u: lowercase username, exp}
const timers = {};
function save(f, obj, key) {
  if (timers[key]) return;
  timers[key] = setTimeout(() => {
    timers[key] = null;
    const tmp = f + '.' + process.pid + '.tmp';
    fs.writeFile(tmp, JSON.stringify(obj), (err) => {
      if (err) return console.error('save failed', err.message);
      fs.rename(tmp, f, (e) => e && console.error('rename failed', e.message));
    });
  }, 300);
}
const saveUsers = () => save(USERS_F, users, 'u');
const saveSessions = () => save(SESS_F, sessions, 's');
function flushSync() {
  for (const [f, o] of [[USERS_F, users], [SESS_F, sessions]]) {
    try { fs.writeFileSync(f + '.tmp', JSON.stringify(o)); fs.renameSync(f + '.tmp', f); } catch (e) {}
  }
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { flushSync(); process.exit(0); });

// ---------- helpers ----------
function scrypt(pw, salt) {
  return new Promise((res, rej) => crypto.scrypt(pw, salt, 64, (e, k) => e ? rej(e) : res(k)));
}
class HttpErr extends Error { constructor(s, m) { super(m); this.status = s; } }
function sendJson(res, status, obj) {
  const b = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(b) });
  res.end(b);
}
function readBody(req, limit = 100 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpErr(413, 'Body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { const o = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(o && typeof o === 'object' && !Array.isArray(o) ? o : {}); }
      catch (e) { reject(new HttpErr(400, 'Invalid JSON')); }
    });
    req.on('error', reject);
  });
}
function validData(d) {
  if (d === undefined) return {};
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new HttpErr(400, 'data must be an object');
  if (Buffer.byteLength(JSON.stringify(d)) > 64 * 1024) throw new HttpErr(400, 'data too large (max 64KB)');
  return d;
}
const hits = new Map();
function rateLimit(req) {
  const ip = req.socket.remoteAddress || '?';
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= 10) { hits.set(ip, arr); throw new HttpErr(429, 'Too many attempts, try again in a minute'); }
  arr.push(now); hits.set(ip, arr);
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, a] of hits) if (!a.some((t) => now - t < 60000)) hits.delete(ip);
  let ch = false;
  for (const t in sessions) if (sessions[t].exp < now) { delete sessions[t]; ch = true; }
  if (ch) saveSessions();
}, 60000).unref();

function newSession(lname) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions[token] = { u: lname, exp: Date.now() + TOKEN_TTL };
  saveSessions();
  return token;
}
function userFromToken(token) {
  if (typeof token !== 'string') return null;
  const s = Object.prototype.hasOwnProperty.call(sessions, token) ? sessions[token] : null;
  if (!s) return null;
  if (s.exp < Date.now()) { delete sessions[token]; saveSessions(); return null; }
  const u = users[s.u];
  return u || null;
}
function bearer(req) {
  const m = /^Bearer\s+([0-9a-f]{64})$/i.exec(req.headers.authorization || '');
  return m ? m[1].toLowerCase() : null;
}
function authed(req) {
  const u = userFromToken(bearer(req));
  if (!u) throw new HttpErr(401, 'Not signed in');
  return u;
}

// ---------- rooms ----------
const rooms = new Map(); // id -> room
let roomSeq = 0;
function genId() { return crypto.randomBytes(5).toString('hex'); }
function findOrCreateRoom(mode, level) {
  for (const r of rooms.values()) {
    if (r.mode === mode && r.level === level && r.arena.humanCount() < MAX_PER_ROOM) {
      if (r.destroyTimer) { clearTimeout(r.destroyTimer); r.destroyTimer = null; }
      return r;
    }
  }
  const id = mode + '-' + (++roomSeq);
  const arena = new Arena({ maxPlayers: MAX_PER_ROOM, roundSeconds: 180, roundChoices: [60, 180, 300, 600], mode, botLevel: level });
  const r = { id, mode, level, arena, clients: new Map(), destroyTimer: null };
  rooms.set(id, r);
  return r;
}

// ---------- API ----------
async function handleApi(req, res, pathname) {
  const method = req.method;
  if (pathname === '/api/info' && method === 'GET') {
    const lanUrls = [];
    const ifs = os.networkInterfaces();
    for (const name in ifs) for (const a of ifs[name] || []) {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal) lanUrls.push('http://' + a.address + ':' + PORT);
    }
    const list = [];
    for (const r of rooms.values()) {
      let total = null;
      try { const s = r.arena.snapshot(); if (s && Array.isArray(s.players)) total = s.players.length; } catch (e) {}
      const humans = r.arena.humanCount();
      list.push({ id: r.id, mode: r.mode, humans, total: total == null ? Math.max(humans, MAX_PER_ROOM) : total, max: MAX_PER_ROOM });
    }
    return sendJson(res, 200, { lanUrls, rooms: list });
  }
  if (pathname === '/api/register' && method === 'POST') {
    rateLimit(req);
    const b = await readBody(req);
    const { username, password } = b;
    if (typeof username !== 'string' || !/^[A-Za-z0-9_]{3,16}$/.test(username)) throw new HttpErr(400, 'Username must be 3-16 characters: letters, numbers, underscore');
    if (typeof password !== 'string' || password.length < 6 || password.length > 200) throw new HttpErr(400, 'Password must be at least 6 characters');
    const data = validData(b.data);
    const l = username.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(users, l)) throw new HttpErr(409, 'Username already taken');
    const salt = crypto.randomBytes(16);
    const hash = await scrypt(password, salt);
    if (Object.prototype.hasOwnProperty.call(users, l)) throw new HttpErr(409, 'Username already taken');
    const first = Object.keys(users).length === 0;
    users[l] = { username, salt: salt.toString('hex'), hash: hash.toString('hex'), data, admin: first };
    saveUsers();
    return sendJson(res, 200, { token: newSession(l), username, data, admin: isAdmin(l, users[l]) });
  }
  if (pathname === '/api/login' && method === 'POST') {
    rateLimit(req);
    const b = await readBody(req);
    const bad = new HttpErr(401, 'Wrong username or password');
    if (typeof b.username !== 'string' || typeof b.password !== 'string') throw bad;
    const l = b.username.toLowerCase();
    const u = Object.prototype.hasOwnProperty.call(users, l) ? users[l] : null;
    const salt = u ? Buffer.from(u.salt, 'hex') : Buffer.alloc(16);
    const hash = await scrypt(b.password, salt);
    if (!u || !crypto.timingSafeEqual(hash, Buffer.from(u.hash, 'hex'))) throw bad;
    return sendJson(res, 200, { token: newSession(l), username: u.username, data: u.data || {}, admin: isAdmin(l, u) });
  }
  if (pathname === '/api/data' && method === 'GET') {
    const u = authed(req);
    return sendJson(res, 200, { username: u.username, data: u.data || {}, admin: isAdmin(u.username.toLowerCase(), u), gifts: u.gifts || [] });
  }
  if (pathname === '/api/data' && method === 'PUT') {
    const u = authed(req);
    const b = await readBody(req);
    if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data)) throw new HttpErr(400, 'data must be an object');
    u.data = validData(b.data);
    saveUsers();
    return sendJson(res, 200, { ok: true });
  }
  if (pathname === '/api/logout' && method === 'POST') {
    const t = bearer(req);
    if (t && sessions[t]) { delete sessions[t]; saveSessions(); }
    return sendJson(res, 200, { ok: true });
  }
  if (pathname === '/api/gifts/ack' && method === 'POST') {
    const u = authed(req);
    u.gifts = []; saveUsers();
    return sendJson(res, 200, { ok: true });
  }
  // ---- admin only ----
  if (pathname.startsWith('/api/admin/')) {
    const me = authed(req);
    if (!isAdmin(me.username.toLowerCase(), me)) throw new HttpErr(403, 'Admins only');
    if (pathname === '/api/admin/users' && method === 'GET') {
      return sendJson(res, 200, { users: Object.values(users).map(x => x.username).sort((a, b) => a.localeCompare(b)) });
    }
    if (pathname === '/api/admin/gift' && method === 'POST') {
      const b = await readBody(req);
      const l = typeof b.to === 'string' ? b.to.toLowerCase() : '';
      if (!Object.prototype.hasOwnProperty.call(users, l)) throw new HttpErr(404, 'No such user');
      const g = { from: me.username, ts: Date.now() };
      const coins = Math.floor(Number(b.coins) || 0);
      if (coins > 0) g.coins = Math.min(coins, 100000000);
      if (b.item && typeof b.item === 'object' && ['skin', 'hat', 'eyes', 'neck', 'tail'].includes(b.item.type) && typeof b.item.id === 'string' && /^[A-Za-z0-9_]{1,32}$/.test(b.item.id)) g.item = { type: b.item.type, id: b.item.id };
      if (!g.coins && !g.item) throw new HttpErr(400, 'Nothing to gift');
      const t = users[l]; t.gifts = (t.gifts || []).slice(-49); t.gifts.push(g); saveUsers();
      return sendJson(res, 200, { ok: true, to: t.username });
    }
    if (pathname === '/api/admin/announce' && method === 'POST') {
      const b = await readBody(req);
      const text = typeof b.text === 'string' ? b.text.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120) : '';
      if (!text) throw new HttpErr(400, 'Empty message');
      let n = 0;
      for (const r of rooms.values()) for (const ws of r.clients.values()) { wsSend(ws, { t: 'event', ev: { t: 'announce', text } }); n++; }
      return sendJson(res, 200, { ok: true, delivered: n });
    }
    if (pathname === '/api/admin/skipround' && method === 'POST') {
      let n = 0; for (const r of rooms.values()) { try { r.arena.skipRound(); n++; } catch (e) { } }
      return sendJson(res, 200, { ok: true, rooms: n });
    }
  }
  throw new HttpErr(404, 'Not found');
}

// ---------- static ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8' };
function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return notFound(res);
  let p;
  try { p = decodeURIComponent(pathname); } catch (e) { return notFound(res); }
  if (p.includes('\0') || p.includes('\\')) return notFound(res);
  if (p === '/') p = '/index.html';
  let file = null;
  if (p === '/index.html' || p === '/arena.js' || p === '/mp.js') file = path.join(ROOT, p);
  else if (p.startsWith('/assets/')) {
    const f = path.resolve(ROOT, '.' + p);
    const base = path.join(ROOT, 'assets') + path.sep;
    if (f.startsWith(base)) file = f;
  }
  if (!file) return notFound(res);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(res);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}
function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end('Not found');
}

const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = new URL(req.url, 'http://x').pathname; } catch (e) { return notFound(res); }
  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch((e) => {
      if (res.headersSent) return res.destroy();
      if (e instanceof HttpErr) return sendJson(res, e.status, { error: e.message });
      console.error(e);
      sendJson(res, 500, { error: 'Server error' });
    });
  } else serveStatic(req, res, pathname);
});

// ---------- websocket ----------
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on('upgrade', (req, socket, head) => {
  let pathname = '';
  try { pathname = new URL(req.url, 'http://x').pathname; } catch (e) {}
  if (pathname !== '/ws') { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

function wsSend(ws, obj) {
  if (ws.readyState !== 1) return;
  try { ws.send(JSON.stringify(obj)); } catch (e) {}
}
function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
function cleanName(n) {
  if (typeof n !== 'string') return '';
  return n.replace(/[^\x20-\x7e]/g, '').trim().replace(/\s+/g, ' ').slice(0, 16).trim();
}
function leaveRoom(ws) {
  const c = ws.ctx;
  if (!c || !c.room) return;
  const r = c.room;
  c.room = null;
  r.clients.delete(c.id);
  try { r.arena.removePlayer(c.id); r.arena.fillBots(0); } catch (e) { console.error(e); }
  if (r.arena.humanCount() === 0 && r.clients.size === 0 && !r.destroyTimer) {
    r.destroyTimer = setTimeout(() => {
      if (r.clients.size === 0) rooms.delete(r.id);
    }, 20000);
  }
}
function join(ws, m) {
  if (ws.ctx.room) leaveRoom(ws);
  const mode = m.mode === 'local' ? 'local' : m.mode === 'online' ? 'online' : null;
  if (!mode) return wsSend(ws, { t: 'error', error: 'Invalid mode' });
  let name = '';
  if (m.token) {
    const u = userFromToken(m.token);
    if (u) name = u.username;
  }
  if (!name) name = cleanName(m.name);
  if (!name) name = 'Guest' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  const o = m.outfit && typeof m.outfit === 'object' ? m.outfit : {};
  const info = {
    name,
    skin: m.skin !== undefined && typeof m.skin !== 'object' ? m.skin : str(m.skin, 32),
    outfit: { hat: o.hat, eyes: o.eyes, neck: o.neck, tail: o.tail },
    nameColor: str(m.nameColor, 16),
    title: str(m.title, 32),
  };
  if (m.prism !== undefined && typeof m.prism !== 'object') info.prism = m.prism;
  else if (m.prism && typeof m.prism === 'object') info.prism = m.prism;
  const r = findOrCreateRoom(mode, mode === 'local' && ['easy', 'medium', 'hard'].includes(m.botLevel) ? m.botLevel : 'medium');
  const id = crypto.randomBytes(4).toString('hex');
  let ok = false;
  try {
    ok = r.arena.addPlayer(id, info, false);
    if (ok) r.arena.fillBots(0);
  } catch (e) { console.error(e); }
  if (!ok) return wsSend(ws, { t: 'error', error: 'Could not join room' });
  ws.ctx.id = id; ws.ctx.room = r; ws.ctx.mapVer = null;
  r.clients.set(id, ws);
  const snap = r.arena.snapshot();
  const mapVer = snap && snap.mapVer;
  wsSend(ws, { t: 'welcome', id, room: r.id, mode, map: r.arena.mapInfo(), mapVer });
  ws.ctx.mapVer = mapVer;
}
wss.on('connection', (ws) => {
  ws.ctx = { id: null, room: null, mapVer: null };
  ws.on('message', (raw, isBinary) => {
    if (isBinary) return;
    let m;
    try { m = JSON.parse(raw.toString('utf8')); } catch (e) { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    try {
      const c = ws.ctx;
      if (m.t === 'join') return join(ws, m);
      if (m.t === 'leave') return leaveRoom(ws);
      if (!c.room) return;
      if (m.t === 'dir') {
        const dx = Number(m.dx), dy = Number(m.dy);
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) return wsSend(ws, { t: 'error', error: 'Bad dir' });
        c.room.arena.setDir(c.id, Math.sign(dx), Math.sign(dy));
      } else if (m.t === 'boost') {
        c.room.arena.setBoost(c.id, !!m.on);
      } else if (m.t === 'chat') {
        const text = str(m.text, 120).replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
        const now = Date.now();
        if (!text || now - (c.lastChat || 0) < 700) return;
        c.lastChat = now;
        const pl = c.room.arena.players.get(c.id);
        const out = { t: 'chat', id: c.id, name: pl ? pl.name : 'Snake', color: pl ? pl.nameColor : '', text };
        for (const w of c.room.clients.values()) wsSend(w, out);
      } else if (m.t === 'use') {
        if (typeof m.kind !== 'string' || m.kind.length > 32) return wsSend(ws, { t: 'error', error: 'Bad power' });
        c.room.arena.usePower(c.id, m.kind);
      }
    } catch (e) { console.error('ws msg error', e); }
  });
  ws.on('close', () => { try { leaveRoom(ws); } catch (e) { console.error(e); } });
  ws.on('error', () => {});
});

// ---------- game loop ----------
setInterval(() => {
  for (const r of rooms.values()) {
    try {
      r.arena.tick();
      if (!r.clients.size) continue;
      const snap = r.arena.snapshot();
      const events = r.arena.drainEvents() || [];
      const snapMsg = JSON.stringify(Object.assign({ t: 'snap' }, snap));
      const evMsgs = events.map((ev) => JSON.stringify({ t: 'event', ev }));
      let mapMsg = null;
      for (const ws of r.clients.values()) {
        if (ws.readyState !== 1) continue;
        for (const e of evMsgs) ws.send(e);
        if (ws.bufferedAmount > 200 * 1024) continue;
        if (snap.mapVer !== ws.ctx.mapVer) {
          if (!mapMsg) mapMsg = JSON.stringify({ t: 'map', map: r.arena.mapInfo(), mapVer: snap.mapVer });
          ws.send(mapMsg);
          ws.ctx.mapVer = snap.mapVer;
        }
        ws.send(snapMsg);
      }
    } catch (e) { console.error('tick error', e); }
  }
}, 125);

process.on('uncaughtException', (e) => console.error('uncaught', e));
process.on('unhandledRejection', (e) => console.error('unhandled', e));
server.listen(PORT, '0.0.0.0', () => console.log('DUSKCOIL listening on :' + PORT));
