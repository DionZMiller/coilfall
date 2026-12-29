/* DUSKCOIL multiplayer client: renders an Arena snapshot (from the server or a local Bot Practice arena)
   with camera, minimap, leaderboard, crown arrow, timer and respawn. Loaded last. */
(function () {
  const $ = id => document.getElementById(id);
  const VIEW = 25, TS = 16, TICK_MS = Arena.TICK_MS, W = Arena.W, H = Arena.H;
  const mc = $('mc'), g = mc.getContext('2d'); mc.width = mc.height = VIEW * TS; g.imageSmoothingEnabled = false;
  const mm = $('mm'), mg = mm.getContext('2d'); mm.width = mm.height = W * 2; mg.imageSmoothingEnabled = false;
  let S = null, guestName = 'Guest' + (1000 + Math.floor(Math.random() * 9000));

  // ---------- tiles ----------
  function mkTile(light, v) {
    const c = document.createElement('canvas'); c.width = c.height = 16; const t = c.getContext('2d');
    const P = light ? { r: ['#5a47a3', '#51409a', '#463888'], hi: '#6d5ab6', lo: '#3a2d78', tuft: '#7a66c4', tuft2: '#ffcf8a' } : { r: ['#4d3c95', '#463788', '#3c2f7a'], hi: '#5f4da9', lo: '#32286a', tuft: '#6e5bb8', tuft2: '#f2b27a' };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let col;
      if (y === 0 || x === 0) col = P.hi; else if (y === 15 || x === 15) col = P.lo;
      else { const tt = (x + y) / 30, pos = tt * 2, lo = Math.floor(pos), b = (BAY[y & 3][x & 3] + .5) / 16; col = P.r[Math.min(2, lo + ((pos - lo) > b ? 1 : 0))]; }
      px(t, x, y, col);
    }
    if (v === 1) { dots(t, [[5, 10], [4, 9], [6, 9], [5, 8]], P.tuft); px(t, 6, 8, P.tuft2); }
    if (v === 2) { px(t, 11, 5, P.tuft2); px(t, 12, 5, P.tuft); px(t, 3, 12, P.tuft2); }
    return c;
  }
  const TILES = [[0, 1, 2].map(v => mkTile(true, v)), [0, 1, 2].map(v => mkTile(false, v))];
  const WALLT = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 16; const t = c.getContext('2d'), R = (x, y, w, h, col) => { t.fillStyle = col; t.fillRect(x, y, w, h); };
    R(0, 0, 16, 16, '#150f33'); R(1, 1, 14, 14, '#2d2160'); R(1, 1, 14, 1, '#e8806f'); R(1, 1, 1, 14, '#c96a8a'); R(1, 14, 14, 1, '#1b1342'); R(14, 1, 1, 14, '#1b1342');
    R(1, 7, 14, 1, '#1b1342'); R(5, 1, 1, 6, '#1b1342'); R(11, 8, 1, 6, '#1b1342'); R(2, 3, 2, 1, '#4a3a8c'); R(8, 10, 2, 1, '#4a3a8c'); R(12, 4, 1, 1, '#ffcf8a'); return c;
  })();
  const WATERT = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 16; const t = c.getContext('2d');
    const P = ['#3a2a8c', '#8a3f9e', '#e8806f'];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const w = Math.sin((x + y * 2) * .7) * .5 + .5, b = (BAY[y & 3][x & 3] + .5) / 16; px(t, x, y, P[Math.min(2, (w * 1.6 + (w > b ? .3 : 0)) | 0)]); }
    dots(t, [[3, 4], [4, 4], [11, 10], [12, 10], [7, 13], [8, 13]], '#ffd9a0'); return c;
  })();
  const HEDGET = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 16; const t = c.getContext('2d'), R = (x, y, w, h, col) => { t.fillStyle = col; t.fillRect(x, y, w, h); };
    R(0, 0, 16, 16, '#0b1f30'); R(1, 1, 14, 14, '#14504f');
    for (let i = 0; i < 26; i++) { const x = (i * 7) % 14 + 1, y = (i * 5) % 13 + 1; R(x, y, 2, 2, i % 3 ? '#1f7a6a' : '#3fc0a0'); }
    R(1, 1, 14, 1, '#e8806f'); R(1, 14, 14, 1, '#0b1f30'); R(3, 6, 2, 1, '#9ae8cf'); R(10, 11, 2, 1, '#8bd48f'); R(8, 3, 1, 1, '#ff7aa8'); R(4, 11, 1, 1, '#ffd60a'); return c;
  })();
  function buildBg() {
    const m = S.map, wall = new Map(m.walls.map(([x, y, tp]) => [y * W + x, tp || 1]));
    const c = document.createElement('canvas'); c.width = W * TS; c.height = H * TS; const t = c.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) t.drawImage(wall.has(y * W + x) ? [null, WALLT, WATERT, HEDGET][wall.get(y * W + x)] : TILES[(x + y) & 1][(x * 7 + y * 13) % 3], x * TS, y * TS);
    S.bg = c; S.wall = wall;
    const mb = document.createElement('canvas'); mb.width = mb.height = W * 2; const q = mb.getContext('2d');
    q.fillStyle = '#2d2760'; q.fillRect(0, 0, W * 2, H * 2); m.walls.forEach(([x, y, tp]) => { q.fillStyle = tp === 2 ? '#e8806f' : tp === 3 ? '#2fa08a' : '#b48cff'; q.fillRect(x * 2, y * 2, 2, 2); });
    S.mmBg = mb; $('mpMapName').textContent = m.name;
  }

  // ---------- session ----------
  const myInfo = () => ({
    name: Account.user() || guestName, skin: skinId, outfit: { hat: hatId, eyes: acc.worn.eyes, neck: acc.worn.neck, tail: acc.worn.tail },
    nameColor: Profile.color(), title: Profile.title(), prism: Object.assign({}, prism, { custom }),
  });
  function flash(msg, ms) { if (S) { S.flash = msg; S.flashUntil = performance.now() + (ms || 2500); if (!S.snap) $('mpMsg').textContent = msg; } }
  // pause is offline-only (Bot Practice): the local simulation just stops ticking
  function togglePause(on) {
    if (!S || !S.arena) return;
    S.paused = on === undefined ? !S.paused : !!on;
    if (S.paused) sendBoost(false);
    const b = $('mpPause'); if (b) b.textContent = S.paused ? 'Resume' : 'Pause';
  }
  function stopMP() {
    if (!S) return;
    clearInterval(S.timer); if (S.ws) { try { S.ws.close(); } catch (e) { } }
    S = null;
  }
  window.startMP = function (kind) {
    stopMP(); state = 'ready'; boosting = false;
    S = { parts: [], redFlash: 0, kind, myId: null, map: null, snap: null, prev: null, snapT: 0, popups: [], flash: '', flashUntil: 0, deadBy: '', lastLb: 0, mapVer: -1, lastMyLen: 0, cam: { x: W / 2, y: H / 2 }, shake: 0 };
    showScreen('mp'); $('mpMsg').textContent = kind === 'bots' ? '' : 'Connecting…';
    $('mpPause').hidden = kind !== 'bots'; $('mpPause').textContent = 'Pause';
    chatReset(kind === 'online');
    if (kind === 'bots') {
      const A = S.arena = new Arena({ mode: 'bots', roundSeconds: window.roundSecs || 180, roundChoices: window.roundSecs ? null : [60, 180, 300, 600], botLevel: window.botLevel || 'medium' });
      S.myId = 'me'; A.addPlayer('me', myInfo()); A.setGod('me', godMode); A.fillBots(10);
      S.map = A.mapInfo(); S.mapVer = A.mapVer; buildBg();
      S.timer = setInterval(() => { if (S.paused) return; A.tick(); onSnap(A.snapshot()); A.drainEvents().forEach(onEvent); }, TICK_MS);
      onSnap(A.snapshot());
    } else if (kind === 'online' && window.SB && SB.ready) {
      joinRealtime();
      const joining = S; setTimeout(() => { if (S === joining && !S.snap) flash('Online play is unavailable right now. Try Bot Practice.', 60000); }, 12000);
    } else {
      const ws = S.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      S.chatSend = text => { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'chat', text })); };
      ws.onopen = () => ws.send(JSON.stringify(Object.assign({ t: 'join', mode: kind, botLevel: window.botLevel, token: Account.token() || undefined }, myInfo())));
      ws.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (!S) return;
        if (m.t === 'welcome') { S.myId = m.id; S.map = m.map; S.mapVer = m.mapVer; buildBg(); flash('Joined ' + m.room + ' · ' + m.mode, 2500); }
        else if (m.t === 'map') { S.map = m.map; S.mapVer = m.mapVer; buildBg(); }
        else if (m.t === 'snap') { if (S.bg) onSnap(m); }
        else if (m.t === 'event') onEvent(m.ev);
        else if (m.t === 'chat') chatShow(m.name, m.color, m.text, m.id === S.myId);
        else if (m.t === 'error') flash(m.error || 'Error', 4000);
      };
      ws.onclose = () => { if (S && S.ws === ws) { flash('Disconnected from the server', 6000); S.closed = true; } };
      ws.onerror = () => flash('Could not reach the game server', 6000);
    }
  };

  // ---------- Supabase Realtime: the longest-present player hosts the Arena and broadcasts snapshots ----------
  function joinRealtime() {
    const sb = SB.client, MAXP = 10, myId = Math.random().toString(16).slice(2, 10), joinedAt = Date.now(), info = myInfo();
    const me = S; let ch = null, room = 0, settled = false, A = null, lastMap = 0, closed = false;
    S.myId = myId;
    S.chatSend = text => { chatShow(info.name, info.nameColor, text, true); send('chat', { name: info.name, color: info.nameColor, text }); };
    const send = (event, payload) => { try { ch && ch.send({ type: 'broadcast', event, payload }); } catch (e) { } };
    S.ws = { readyState: 1, send: str => { if (!A) { try { send('in', Object.assign({ id: myId }, JSON.parse(str))); } catch (e) { } } }, close() { closed = true; document.removeEventListener('visibilitychange', trackMe); stopHosting(); if (ch) sb.removeChannel(ch); ch = null; } };
    function stopHosting() { if (A) { clearInterval(me.timer); A = null; delete me.arena; } }
    function reconcile(members) {
      const ids = new Set(members.map(m => m.id)); let changed = false;
      members.forEach(m => { if (!A.players.has(m.id)) { A.addPlayer(m.id, m.info, false); changed = true; } });
      [...A.players.values()].forEach(p => { if (!p.isBot && !ids.has(p.id)) { A.removePlayer(p.id); changed = true; } });
      if (changed) A.fillBots(0);
    }
    function sendMap() { lastMap = performance.now(); send('map', { map: A.mapInfo(), mapVer: A.mapVer }); }
    function hostTick() {
      try { hostTick2(); } catch (e) { console.error('hostTick', e && e.stack || e); }
    }
    function hostTick2() {
      A.tick();
      const snap = A.snapshot(), evs = A.drainEvents() || [];
      if (me.mapVer !== snap.mapVer) { me.map = A.mapInfo(); me.mapVer = snap.mapVer; buildBg(); sendMap(); }
      onSnap(snap); evs.forEach(onEvent);
      send('snap', snap); if (evs.length) send('ev', { evs });
      if (performance.now() - lastMap > 3000) sendMap();
    }
    function becomeHost(members) {
      if (!A) {
        A = me.arena = new Arena({ maxPlayers: MAXP, roundSeconds: 180, roundChoices: [60, 180, 300, 600], mode: 'online' });
        me.map = A.mapInfo(); me.mapVer = A.mapVer; buildBg();
        me.timer = setInterval(hostTick, TICK_MS);
      }
      reconcile(members);
    }
    const trackMe = () => { if (ch && !closed) ch.track({ joinedAt, info, vis: !document.hidden }); };
    document.addEventListener('visibilitychange', trackMe);
    function connect() {
      room++;
      ch = sb.channel('coilfall:online-' + room, { config: { broadcast: { self: false }, presence: { key: myId } } });
      ch.on('broadcast', { event: 'in' }, ({ payload: m }) => {
        if (!A || !m || typeof m.id !== 'string') return;
        if (m.t === 'dir') { const dx = Number(m.dx), dy = Number(m.dy); if (Number.isFinite(dx) && Number.isFinite(dy)) A.setDir(m.id, Math.sign(dx), Math.sign(dy)); }
        else if (m.t === 'boost') A.setBoost(m.id, !!m.on);
        else if (m.t === 'use' && typeof m.kind === 'string' && m.kind.length <= 32) A.usePower(m.id, m.kind);
        else if (m.t === 'hello') sendMap();
      });
      ch.on('broadcast', { event: 'chat' }, ({ payload: m }) => { if (S === me && m && typeof m.text === 'string') chatShow(String(m.name || 'Snake').slice(0, 16), m.color, m.text.slice(0, 120), false); });
      ch.on('broadcast', { event: 'snap' }, ({ payload }) => { if (!A && S === me && me.bg) onSnap(payload); });
      ch.on('broadcast', { event: 'ev' }, ({ payload }) => { if (!A && S === me && payload && payload.evs) payload.evs.forEach(onEvent); });
      ch.on('broadcast', { event: 'map' }, ({ payload }) => { if (!A && S === me && payload && payload.map && payload.mapVer !== me.mapVer) { me.map = payload.map; me.mapVer = payload.mapVer; buildBg(); } });
      ch.on('presence', { event: 'sync' }, () => {
        if (closed || S !== me) return;
        const members = Object.entries(ch.presenceState()).map(([id, v]) => Object.assign({ id }, v[0])).filter(m => m.info);
        if (!members.some(m => m.id === myId)) return;
        if (!settled) {
          if (members.length > MAXP && room < 20) { const old = ch; ch = null; sb.removeChannel(old).then(connect); return; }
          settled = true; flash('Joined online-' + room, 2500);
        }
        // visible tabs host first (a hidden tab's timers are throttled by the browser), then the longest-present player
        members.sort((a, b) => (b.vis === true) - (a.vis === true) || a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
        if (members[0].id === myId) becomeHost(members);
        else { const was = !!A; stopHosting(); if (was || !me.bg) send('in', { id: myId, t: 'hello' }); }
      });
      ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'admin_events' }, ({ new: e }) => {
        if (S !== me || !e) return;
        if (e.kind === 'announce' && e.text) onEvent({ t: 'announce', text: e.text });
        else if (e.kind === 'skip' && A) A.skipRound();
      });
      ch.subscribe(status => {
        if (closed || S !== me) return;
        if (status === 'SUBSCRIBED') { trackMe(); setTimeout(() => { if (!A && !me.bg) send('in', { id: myId, t: 'hello' }); }, 800); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') flash('Could not reach the realtime server', 6000);
        else if (status === 'CLOSED') { flash('Disconnected from the server', 6000); me.closed = true; }
      });
    }
    connect();
  }
  // ---------- chat (online rooms only) ----------
  function chatReset(on) {
    const box = $('chat'); box.hidden = !on; $('chatLog').textContent = '';
    if (on) chatShow('', '', 'Say hi! Press Enter to chat, Esc to get back to the game.', false, true);
  }
  function chatShow(name, color, text, mine, sys) {
    const log = $('chatLog'), row = document.createElement('div');
    row.className = 'm' + (mine ? ' me' : '') + (sys ? ' sys' : '');
    if (name) { const b = document.createElement('b'); b.textContent = name + ':'; b.style.color = /^#[0-9a-fA-F]{3,8}$/.test(color || '') ? color : '#ffd60a'; row.appendChild(b); }
    row.appendChild(document.createTextNode(text));
    log.appendChild(row);
    while (log.children.length > 40) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  }
  function chatSend() {
    const inp = $('chatIn'), text = inp.value.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!text || !S || S.kind !== 'online') return;
    const now = performance.now(); if (now - (S.lastChat || 0) < 700) return; S.lastChat = now;
    inp.value = '';
    if (S.chatSend) S.chatSend(text);
  }
  $('chatSend').onclick = () => { chatSend(); $('chatIn').focus(); };
  $('chatIn').addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); chatSend(); }
    else if (e.key === 'Escape') { e.preventDefault(); $('chatIn').blur(); }
  });
  addEventListener('keydown', e => { if (e.key === 'Enter' && screenMode === 'mp' && S && S.kind === 'online' && !(e.target && e.target.tagName === 'INPUT')) { e.preventDefault(); $('chatIn').focus(); } });
  window.mpAdmin = kind => !!(S && S.kind === 'bots' && S.arena && S.arena.adminTool(S.myId, kind));
  window.mpInBots = () => !!(S && S.kind === 'bots' && S.arena);
  window.mpPause = () => togglePause(true);
  window.mpSetGod = on => { if (S && S.kind === 'bots' && S.arena) S.arena.setGod(S.myId, on); }; // Bot Practice only, never an online room
  $('mpPause').onclick = () => { togglePause(); $('mpPause').blur(); };
  $('mpExit').onclick = () => { stopMP(); showScreen('menu'); };

  function onSnap(snap) {
    S.prev = S.snap; S.snap = snap; S.snapT = performance.now();
    S.byId = new Map(snap.players.map(p => [p.id, p]));
    S.prevById = S.prev ? new Map(S.prev.players.map(p => [p.id, p])) : new Map();
    const me = S.byId.get(S.myId);
    if (me && me.alive) { Stats.max('maxLen', me.cells.length); S.lastMyLen = me.cells.length; }
    if (S.mapVer !== snap.mapVer && S.arena) { S.map = S.arena.mapInfo(); S.mapVer = snap.mapVer; buildBg(); }
  }

  // ---------- events ----------
  function burstAt(id, big) { // explode a snake into coloured pixels (uses the last snapshot where it was alive)
    const pv = S.prevById && S.prevById.get(id); if (!pv || !pv.cells.length) return;
    const sk = SKINS[pv.skin] || SKINS.classic, now0 = performance.now();
    pv.cells.forEach((c, i) => { const col = skinC(sk, i, now0).b; for (let k = 0; k < (big ? 6 : 4); k++) S.parts.push({ x: c[0] * TS + 8, y: c[1] * TS + 8, vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5 - .5, l: 28 + Math.random() * 26 | 0, c: Math.random() < .2 ? '#ffffff' : col }); });
  }
  function onEvent(ev) {
    if (!S) return;
    if (ev.t === 'announce') { flash('📣 ' + ev.text, 7000); sfx('hat'); return; }
    if (ev.t === 'kill' || ev.t === 'die') { const vid = ev.t === 'kill' ? ev.victim : ev.id; burstAt(vid, vid === S.myId); if (vid !== S.myId) sfx('crash'); if (vid === S.myId) { S.shake = 14; S.redFlash = 1; const mcEl = $('mc'); mcEl.classList.remove('shake'); void mcEl.offsetWidth; mcEl.classList.add('shake'); } }
    const me = ev.id === S.myId;
    if (ev.t === 'eat' && me) {
      const s = SPR[ev.kind] || {};
      if (s.pu) sfx('pu'); else if (ev.kind === 'gold') sfx('gold'); else if (s.pts < 0) sfx('poison'); else sfx('eat' + Math.min(s.pts || 1, 4));
      const txt = s.pu ? s.name.toUpperCase() + '!' : s.pts < 0 ? 'SHRINK' : '+' + ev.pts;
      S.popups.push({ x: ev.x, y: ev.y, t: performance.now(), txt, col: s.col || '#fff' });
      hooks.eat && hooks.eat('mp', ev.kind, s, S.lastMyLen);
    } else if (ev.t === 'kill') {
      if (ev.killer === S.myId) { flash('You crashed ' + ev.vn + '! +100', 2500); sfx('gold'); Stats.add('kills'); S.popups.push({ x: S.byId.get(S.myId).cells[0][0], y: S.byId.get(S.myId).cells[0][1], t: performance.now(), txt: 'KILL +100', col: '#ff7a85' }); }
      else if (ev.victim === S.myId) { S.deadBy = ev.kn; sfx('death'); Stats.add('deaths'); }
      else flash(ev.kn + ' crashed ' + ev.vn, 2200);
    } else if (ev.t === 'die' && me) { S.deadBy = 'the wall'; sfx('death'); Stats.add('deaths'); }
    else if (ev.t === 'spawn' && me) { sfx('start'); S.deadBy = ''; flash('Shield on for 3 seconds', 2500); }
    else if (ev.t === 'use' && me) sfx('pu');
    else if (ev.t === 'roundStart') { flash('Round ' + ev.round + ' · ' + ev.map, 3500); }
    else if (ev.t === 'roundEnd') {
      const rank = ev.ranking.findIndex(r => r.id === S.myId);
      if (rank >= 0) {
        const mine = ev.ranking[rank]; Stats.add('games'); if (rank === 0 && mine.score > 0) Stats.add('wins'); Stats.max('bestScore', mine.score);
        const earn = Math.round((Math.round(mine.score / 100) + (rank === 0 ? 20 : rank < 3 ? 8 : 2) + mine.kills * 2) * (window.upMul ? upMul('coin') : 1));
        coins += earn; save(); $('coins').textContent = fmtN(coins); S.earned = earn;
        sfx(rank === 0 ? 'hat' : 'buy');
      }
    }
  }

  // ---------- input ----------
  function sendDir(dx, dy) {
    if (!S) return;
    if (S.arena) S.arena.setDir(S.myId, dx, dy); else if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify({ t: 'dir', dx, dy }));
  }
  let boosting = false;
  function sendBoost(on) {
    if (!S || boosting === on) return; boosting = on;
    if (S.arena) S.arena.setBoost(S.myId, on); else if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify({ t: 'boost', on }));
  }
  addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Shift') sendBoost(false); });
  addEventListener('blur', () => sendBoost(false));
  function usePower(kind) {
    if (!S || !kind) return;
    if (S.arena) S.arena.usePower(S.myId, kind); else if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify({ t: 'use', kind }));
  }
  addEventListener('keydown', e => {
    if (screenMode !== 'mp' || !S) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    const m = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
    if (m) { e.preventDefault(); sendDir(m[0], m[1]); }
    else if (/^[1-9]$/.test(k)) usePower(INV_KINDS[+k - 1]);
    else if (k === 'p') togglePause();
    else if (k === 'escape' && !shopOpen) { stopMP(); showScreen('menu'); }
    else if (k === ' ' || k === 'shift') { e.preventDefault(); sendBoost(true); }
  });
  // swipe anywhere to steer; hold the boost button (a second finger can swipe meanwhile)
  let tx0, ty0, finger = null;
  addEventListener('touchstart', e => {
    const f = e.changedTouches[0];
    if (screenMode !== 'mp' || e.target.closest('button,input,.modal')) return;
    finger = f.identifier; tx0 = f.clientX; ty0 = f.clientY;
  }, { passive: true });
  addEventListener('touchmove', e => {
    const f = [...e.changedTouches].find(c => c.identifier === finger);
    if (!f || screenMode !== 'mp') return;
    const dx = f.clientX - tx0, dy = f.clientY - ty0;
    if (Math.hypot(dx, dy) < 18) return;
    Math.abs(dx) > Math.abs(dy) ? sendDir(Math.sign(dx), 0) : sendDir(0, Math.sign(dy));
    tx0 = f.clientX; ty0 = f.clientY;
  }, { passive: true });
  const boostBtn = $('boostBtn');
  boostBtn.addEventListener('pointerdown', e => { e.preventDefault(); sendBoost(true); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => boostBtn.addEventListener(n, () => sendBoost(false)));
  boostBtn.addEventListener('contextmenu', e => e.preventDefault());
  // stored power-up buttons
  const invBox = $('mpInv');
  INV_KINDS.forEach((k, i) => {
    const b = document.createElement('button'); b.className = 'ib'; b.dataset.k = k; b.title = SPR[k].name + ' (' + (i + 1) + ')';
    const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(sprite(k), 0, 0);
    const n = document.createElement('span'); n.className = 'n'; const kk = document.createElement('span'); kk.className = 'k'; kk.textContent = i + 1;
    b.append(c, n, kk); b.onclick = () => { usePower(k); b.blur(); }; invBox.appendChild(b);
  });

  // ---------- drawing ----------
  const clampv = (v, a, b) => Math.max(a, Math.min(b, v));
  function cellsPx(p, f) { // interpolated pixel positions of a snake's cells (world pixels)
    const pv = S.prevById.get(p.id), out = [];
    for (let i = 0; i < p.cells.length; i++) {
      const c = p.cells[i]; let x = c[0], y = c[1];
      if (pv && pv.alive && p.alive) { const o = pv.cells[i] || pv.cells[pv.cells.length - 1]; if (o && Math.abs(o[0] - x) + Math.abs(o[1] - y) <= 2) { x = o[0] + (x - o[0]) * f; y = o[1] + (y - o[1]) * f; } }
      out.push({ x: x * TS, y: y * TS });
    }
    return out;
  }
  function drawText(txt, x, y, col, size, align) {
    g.font = 'bold ' + size + 'px "Courier New",monospace'; g.textAlign = align || 'center';
    g.fillStyle = '#120d2e'; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => g.fillText(txt, x + a, y + b));
    g.fillStyle = col; g.fillText(txt, x, y);
  }
  function drawCrown(x, y) { // x,y = top-left of an 11x7 crown
    const R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
    R(-1, 3, 13, 5, '#5a3a00'); R(-1, 0, 4, 4, '#5a3a00'); R(4, -1, 3, 5, '#5a3a00'); R(8, 0, 4, 4, '#5a3a00');
    R(0, 4, 11, 3, '#ffd60a'); R(0, 1, 2, 3, '#ffd60a'); R(4, 0, 3, 4, '#ffd60a'); R(9, 1, 2, 3, '#ffd60a'); R(0, 4, 11, 1, '#fff3a0'); R(5, 5, 1, 1, '#e63946');
  }
  function drawArrow(x, y, ang) {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = '#120d2e'; g.beginPath(); g.moveTo(11, 0); g.lineTo(-6, -9); g.lineTo(-2, 0); g.lineTo(-6, 9); g.closePath(); g.fill();
    g.fillStyle = '#ffd60a'; g.beginPath(); g.moveTo(8, 0); g.lineTo(-4, -6); g.lineTo(-1, 0); g.lineTo(-4, 6); g.closePath(); g.fill();
    g.restore();
  }
  function draw(t) {
    S.parts = S.parts || [];
    const snap = S.snap, f = Math.min(1, (performance.now() - S.snapT) / TICK_MS), me = S.byId.get(S.myId);
    // camera on my head
    if (me && me.alive && me.cells.length) { const h = cellsPx(me, f)[0]; S.cam.x = h.x / TS; S.cam.y = h.y / TS; }
    const vx = clampv(S.cam.x + .5 - VIEW / 2, 0, W - VIEW), vy = clampv(S.cam.y + .5 - VIEW / 2, 0, H - VIEW);
    const ox = Math.round(vx * TS), oy = Math.round(vy * TS);
    g.drawImage(S.bg, ox, oy, VIEW * TS, VIEW * TS, 0, 0, VIEW * TS, VIEW * TS);
    // items
    for (const it of snap.items) {
      const sx = it[0] * TS - ox, sy = it[1] * TS - oy; if (sx < -16 || sy < -16 || sx > VIEW * TS || sy > VIEW * TS) continue;
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(sx + 3, sy + 14, 10, 2);
      try { g.drawImage(sprite(it[2]), sx, sy - 1 + Math.round(Math.sin(t / 200 + it[0])), 16, 16); } catch (e) { if (!S.itemErr) { S.itemErr = 1; console.error('item draw', it, e.message); } }
    }
    // snakes (others first, me last)
    const order = snap.players.filter(p => p.alive && p.id !== S.myId).concat(me && me.alive ? [me] : []);
    let leader = null;
    snap.players.forEach(p => { if (p.alive && p.cells.length && (!leader || p.cells.length > leader.cells.length)) leader = p; });
    const heads = {};
    const sp = prism, sc = custom;
    for (const p of order) {
      const pts = cellsPx(p, f).map(c => ({ x: c.x - ox, y: c.y - oy })); if (!pts.length) continue;
      heads[p.id] = pts[0];
      if (pts.every(c => c.x < -40 || c.y < -40 || c.x > VIEW * TS + 40 || c.y > VIEW * TS + 40)) continue;
      const sk = SKINS[p.skin] || SKINS.classic;
      if (p.prism) { prism = Object.assign({}, sp, p.prism); if (p.prism.custom) custom = p.prism.custom; }
      g.globalAlpha = p.fx.ghost > 0 ? .5 : 1;
      if (p.skin === 'creator' && (!p.prism || p.prism.aura !== false)) pts.forEach((c, i) => { g.globalAlpha = .2; g.fillStyle = hsl(prismHue(t, i), 95, 60); g.fillRect(c.x - 3, c.y - 3, 22, 22); g.globalAlpha = p.fx.ghost > 0 ? .5 : 1; });
      if (p.id === S.myId) { // highlight that hugs the snake's own cut-corner shape: gold glow + white outline
        const blob = (c, d) => { const x = Math.round(c.x), y = Math.round(c.y), n = 16 + 2 * d; g.fillRect(x - d + 2, y - d, n - 4, n); g.fillRect(x - d, y - d + 2, n, n - 4); g.fillRect(x - d + 1, y - d + 1, n - 2, n - 2); };
        g.globalAlpha = .35 + .2 * Math.sin(t / 180); g.fillStyle = '#ffd60a'; pts.forEach(c => blob(c, 4));
        g.globalAlpha = .95; g.fillStyle = '#ffffff'; pts.forEach(c => blob(c, 1));
        g.globalAlpha = p.fx.ghost > 0 ? .5 : 1;
      }
      for (let i = pts.length - 1; i >= 0; i--) drawSeg(g, Math.round(pts[i].x), Math.round(pts[i].y), i === 0, skinC(sk, i, t), p.dir[0], p.dir[1]);
      dress(g, pts.map(c => ({ x: Math.round(c.x), y: Math.round(c.y) })), p.dir[0], p.dir[1], t, p.outfit);
      g.globalAlpha = 1; prism = sp; custom = sc;
      if (p.boost) { const h0 = pts[0]; g.fillStyle = '#ffffff'; for (let k = 1; k <= 3; k++) g.fillRect(Math.round(h0.x + 7 - p.dir[0] * (8 + k * 5)), Math.round(h0.y + 7 - p.dir[1] * (8 + k * 5)), p.dir[0] ? 4 : 1, p.dir[1] ? 4 : 1); }
      if (p.shield > 0) { const h = pts[0], a = (t / 120 | 0) % 2; g.fillStyle = a ? '#9fd0ff' : '#ffffff'; g.fillRect(h.x - 2, h.y - 2, 20, 1); g.fillRect(h.x - 2, h.y + 17, 20, 1); g.fillRect(h.x - 2, h.y - 2, 1, 20); g.fillRect(h.x + 17, h.y - 2, 1, 20); }
      if (p.fx.magnet > 0) { const h = pts[0]; g.fillStyle = '#ff7a7a'; for (let k = 0; k < 4; k++) { const a = t / 180 + k * Math.PI / 2; g.fillRect(h.x + 7 + Math.cos(a) * 14 | 0, h.y + 7 + Math.sin(a) * 14 | 0, 2, 2); } }
      // name tag
      const h = pts[0], hasHat = p.outfit && p.outfit.hat;
      if (p.id === S.myId) { const by = h.y - (hasHat ? 19 : 8) - 11 + Math.round(Math.sin(t / 160)); drawText('▼ YOU', h.x + 8, by - (p.title ? 9 : 0), '#ffd60a', 9); }
      drawText(p.name, h.x + 8, h.y - (hasHat ? 19 : 8), p.id === S.myId ? '#ffffff' : (p.nameColor || '#ffeaf2'), 9);
      if (p.title) drawText(p.title, h.x + 8, h.y - (hasHat ? 28 : 16), '#c9b8ff', 7);
    }
    // crown arrow on the biggest snake
    if (leader && heads[leader.id]) {
      const h = heads[leader.id], cx = h.x + 8, cy = h.y + 8;
      if (cx > 6 && cy > 6 && cx < VIEW * TS - 6 && cy < VIEW * TS - 6) { const bob = Math.round(Math.sin(t / 160) * 2); drawArrow(cx, h.y - 33 + bob, Math.PI / 2); drawCrown(cx - 5, h.y - 52 + bob); }
      else { const ang = Math.atan2(cy - VIEW * TS / 2, cx - VIEW * TS / 2), r = VIEW * TS / 2 - 22; const ax = VIEW * TS / 2 + Math.cos(ang) * r, ay = VIEW * TS / 2 + Math.sin(ang) * r; drawArrow(ax, ay, ang); drawCrown(ax - 5, ay - 20); }
    } else if (leader && me && leader.id === S.myId) { /* drawn above */ }
    // popups
    S.popups = S.popups.filter(p => t - p.t < 1100);
    for (const p of S.popups) {
      const age = t - p.t, k = Math.min(1, age / 450), sc2 = k < 1 ? 1 - Math.exp(-6 * k) * Math.cos(k * Math.PI * 4) : 1;
      const x = p.x * TS - ox + 8, y = p.y * TS - oy - 6 - age * .02 - Math.max(0, 1 - age / 400) * Math.abs(Math.sin(age / 75)) * 8;
      g.save(); g.globalAlpha = age > 750 ? Math.max(0, 1 - (age - 750) / 350) : 1; g.translate(x | 0, y | 0); g.scale(sc2, sc2); drawText(p.txt, 0, 0, p.col, 13); g.restore();
    }
    // death debris + red flash
    S.parts = S.parts.filter(q => q.l > 0);
    for (const q of S.parts) { q.x += q.vx; q.y += q.vy; q.vy += .08; q.l--; g.globalAlpha = Math.min(1, q.l / 14); g.fillStyle = q.c; g.fillRect(Math.round(q.x - ox), Math.round(q.y - oy), 3, 3); }
    g.globalAlpha = 1;
    if (S.redFlash > 0.02) { g.fillStyle = 'rgba(255,40,60,' + (S.redFlash * .35).toFixed(3) + ')'; g.fillRect(0, 0, VIEW * TS, VIEW * TS); S.redFlash *= .92; }
    // overlays
    if (me && !me.alive && snap.phase === 'play') {
      g.fillStyle = 'rgba(15,8,40,.55)'; g.fillRect(0, 0, VIEW * TS, VIEW * TS);
      drawText(S.deadBy ? 'Crashed by ' + S.deadBy : 'You crashed', VIEW * TS / 2, 170, '#ff7a85', 16);
      drawText('Respawning in ' + Math.max(1, me.respawnIn) + '…', VIEW * TS / 2, 200, '#ffeaf2', 14);
      drawText('You will have a shield for 3 seconds', VIEW * TS / 2, 222, '#9fd0ff', 9);
    }
    if (snap.phase === 'results') drawResults(snap);
    if (S.paused) { g.fillStyle = 'rgba(15,8,40,.6)'; g.fillRect(0, 0, 400, 400); drawText('PAUSED', 200, 190, '#ffd60a', 22); drawText('Press P or Resume to continue', 200, 218, '#ffeaf2', 11); }
    if (S.closed) { g.fillStyle = 'rgba(15,8,40,.7)'; g.fillRect(0, 0, 400, 400); drawText('Disconnected', 200, 190, '#ff7a85', 18); drawText('Press Leave and try again', 200, 214, '#ffeaf2', 11); }
    drawMinimap(snap, vx, vy, leader, t);
  }
  function drawResults(snap) {
    g.fillStyle = 'rgba(15,8,40,.82)'; g.fillRect(0, 0, 400, 400);
    drawText('ROUND OVER', 200, 40, '#ffd60a', 20);
    const rows = (snap.results || []).slice(0, 10);
    rows.forEach((r, i) => {
      const y = 76 + i * 22, mine = r.id === S.myId;
      if (mine) { g.fillStyle = 'rgba(255,214,10,.2)'; g.fillRect(30, y - 14, 340, 20); }
      drawText((i + 1) + '.', 46, y, i === 0 ? '#ffd60a' : '#ffeaf2', 12, 'left');
      drawText((r.title ? r.title + ' ' : '') + r.name, 76, y, r.nameColor || '#ffeaf2', 12, 'left');
      drawText(r.score + ' pts · ' + r.kills + ' kills', 360, y, '#c9b8ff', 11, 'right');
    });
    drawText('Next round in ' + snap.resultsIn + 's' + (S.earned ? ' · you earned ' + S.earned + ' coins' : ''), 200, 360, '#ffeaf2', 12);
  }
  function drawMinimap(snap, vx, vy, leader, t) {
    mg.drawImage(S.mmBg, 0, 0);
    snap.players.forEach(p => {
      if (!p.alive || !p.cells.length) return;
      const h = p.cells[0], sk = SKINS[p.skin] || SKINS.classic, col = skinC(sk, 1, t).b;
      mg.fillStyle = col; mg.fillRect(h[0] * 2 - 1, h[1] * 2 - 1, 4, 4);
      if (leader && p.id === leader.id) { mg.strokeStyle = '#ffd60a'; mg.lineWidth = 1; mg.strokeRect(h[0] * 2 - 2.5, h[1] * 2 - 2.5, 7, 7); }
    });
    const me = S.byId.get(S.myId);
    if (me && me.alive && me.cells.length) { const h = me.cells[0]; mg.fillStyle = '#ffffff'; mg.fillRect(h[0] * 2 - 3, h[1] * 2 - 3, 8, 8); mg.fillStyle = (t / 250 | 0) % 2 ? '#ff2a2a' : '#c40000'; mg.fillRect(h[0] * 2 - 2, h[1] * 2 - 2, 6, 6); }
    mg.strokeStyle = 'rgba(255,255,255,.6)'; mg.lineWidth = 1; mg.strokeRect(vx * 2 + .5, vy * 2 + .5, VIEW * 2 - 1, VIEW * 2 - 1);
  }

  // ---------- DOM hud ----------
  function updateHud() {
    if (!S || !S.snap) return;
    const snap = S.snap, me = S.byId.get(S.myId);
    const tl = snap.phase === 'play' ? snap.timeLeft : 0, tm = $('mpTimer');
    tm.textContent = snap.phase === 'results' ? 'RESULTS' : Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0'); tm.classList.toggle('low', snap.phase === 'play' && tl <= 20);
    $('mpScore').textContent = 'Score ' + (me ? me.score : 0); $('mpLen').textContent = 'Length ' + (me && me.alive ? me.cells.length : 0);
    const rows = snap.players.slice().sort((a, b) => b.score - a.score).slice(0, 10);
    let big = null; snap.players.forEach(p => { if (p.alive && (!big || p.cells.length > big.cells.length)) big = p; });
    $('lb').innerHTML = '<h3>Leaderboard</h3>' + rows.map((p, i) => '<div class="r' + (p.id === S.myId ? ' me' : '') + '"><span>' + (i + 1) + '. <span style="color:' + (p.nameColor || '#ffeaf2') + '">' + esc(p.name) + '</span>' + (big && p.id === big.id ? ' 👑' : '') + '</span><span>' + p.score + '</span></div>').join('') +
      (big ? '<div style="opacity:.7;margin-top:4px">Biggest: ' + esc(big.name) + ' (' + big.cells.length + ')</div>' : '') + '<div style="opacity:.6">Players: ' + snap.players.filter(p => !p.bot).length + ' humans · ' + snap.players.filter(p => p.bot).length + ' bots</div>';
    // stored power-ups
    invBox.querySelectorAll('.ib').forEach(b => { const v = me ? (me.inv[b.dataset.k] || 0) : 0; b.querySelector('.n').textContent = v; b.disabled = v <= 0; });
    // effects / flash line
    const now = performance.now(); let line = '';
    if (S.flash && now < S.flashUntil) line = S.flash;
    else if (me && me.alive) { const fx = []; if (me.shield > 0) fx.push('SHIELD ' + me.shield.toFixed(1) + 's'); if (me.fx.surge > 0) fx.push('SURGE x2 ' + Math.ceil(me.fx.surge) + 's'); if (me.fx.magnet > 0) fx.push('MAGNET ' + Math.ceil(me.fx.magnet) + 's'); if (me.fx.ghost > 0) fx.push('GHOST ' + Math.ceil(me.fx.ghost) + 's'); line = fx.join('  ·  '); }
    if (!line && S.kind !== 'bots' && snap.players.filter(p => !p.bot).length < 2) line = 'Waiting for more players to join… (hold SPACE to boost)';
    else if (!line && me && me.alive && me.boost) line = 'BOOST';
    $('mpMsg').textContent = line;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  setInterval(updateHud, 200);

  function frame(t) { requestAnimationFrame(frame); if (screenMode === 'mp' && S && S.snap && S.bg) draw(t); }
  requestAnimationFrame(frame);
})();
