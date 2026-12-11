/* SLITHERDUSK arena: authoritative multiplayer snake simulation + bots.
   Shared by server.js (require) and the browser (Bot Practice runs this locally). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Arena = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const W = 64, H = 64;
  const TICKS_PER_SEC = 8, RESPAWN_TICKS = 3 * TICKS_PER_SEC, RESPAWN_SHIELD_TICKS = 3 * TICKS_PER_SEC;
  const RESULTS_TICKS = 10 * TICKS_PER_SEC;
  const BOOST_MIN = 3; // a boosting snake never shrinks below this

  // ---- shared tables (the browser game reads these too) ----
  const FRUITS = { apple: { len: 1, w: 30 }, strawberry: { len: 1, w: 16 }, orange: { len: 2, w: 18 }, pear: { len: 2, w: 14 }, grape: { len: 3, w: 10 }, banana: { len: 4, w: 7 }, watermelon: { len: 5, w: 4 } };
  const VEGGIES = { carrot: { len: -1, w: 10 }, broccoli: { len: -2, w: 6 }, eggplant: { len: -3, w: 4 } };
  const PUS = ['shield', 'surge', 'magnet', 'ghost', 'feast']; // shield applies at once; the rest go to the inventory
  const BOT_SKINS = ['classic', 'lava', 'violet', 'candy', 'shadow', 'gold', 'ghost', 'rainbow', 'ocean', 'slime', 'ice', 'zebra', 'cane', 'bee', 'fire', 'galaxy'];
  const BOT_NAMES = ['Slinky', 'Nagini', 'Viper Vic', 'Basilisk', 'Noodle', 'Mamba Jamba', 'Cobra Kai', 'Sir Hiss', 'Python Pete', 'Anaconda', 'Rattles', 'Hisstory', 'Ouroboros', 'Sidewinder', 'Danger Noodle', 'Kaa', 'Medusa', 'Slytherin', 'Jörmungandr', 'Wiggles'];
  const BOT_OUTFITS = [
    {}, {}, { hat: 'party' }, { hat: 'cowboy' }, { eyes: 'shades' }, { eyes: 'nerd' }, { neck: 'bow' }, { neck: 'scarf' }, { tail: 'bell' }, { tail: 'ribbon' }, { hat: 'tophat', eyes: 'monocle' }, { neck: 'chain', eyes: 'shades' }
  ];
  const NAME_COLORS = ['#ffeaf2', '#ffd60a', '#6fe07a', '#4aa3ff', '#ff7a85', '#c07bff'];

  // bot skill levels: how often a bot thinks, how often it blunders, how far it looks ahead, whether it hunts / dodges head-ons
  const LEVELS = {
    easy: { think: .45, blunder: .12, flood: 10, hunt: 0, headon: false, noise: 14, use: 0 },
    medium: { think: .85, blunder: .03, flood: 22, hunt: .1, headon: true, noise: 6, use: .35 },
    hard: { think: 1, blunder: 0, flood: 36, hunt: .35, headon: true, noise: 3, use: 1 },
  };
  const DIRS = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  const key = (x, y) => y * W + x;
  const rnd = n => Math.floor(Math.random() * n);

  // ---- maps (grid values: 0 floor, 1 stone, 2 water, 3 hedge; all three are deadly) ----
  function newGrid() { return new Uint8Array(W * H); }
  const inb = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
  const put = (g, x, y, v) => { x = Math.round(x); y = Math.round(y); if (inb(x, y)) g[key(x, y)] = v; };
  function border(g) { for (let i = 0; i < W; i++) { g[key(i, 0)] = 1; g[key(i, H - 1)] = 1; g[key(0, i)] = 1; g[key(W - 1, i)] = 1; } }
  function hline(g, y, x0, x1, gaps, v) { for (let x = x0; x <= x1; x++) if (!(gaps || []).some(([a, b]) => x >= a && x <= b)) put(g, x, y, v || 1); }
  function vline(g, x, y0, y1, gaps, v) { for (let y = y0; y <= y1; y++) if (!(gaps || []).some(([a, b]) => y >= a && y <= b)) put(g, x, y, v || 1); }
  function block(g, x0, y0, w, h, v) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(g, x, y, v || 1); }
  function disc(g, cx, cy, r, v) { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if (Math.hypot(x - cx, y - cy) <= r) put(g, x, y, v); }
  function ringv(g, cx, cy, r0, r1, v) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, y - cy); if (d >= r0 && d <= r1) put(g, x, y, v); } }
  function thickLine(g, x0, y0, x1, y1, w, v) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2; for (let i = 0; i <= n; i++) disc(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w / 2, v); }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const MAPS = [
    { id: 'halls', name: 'The Halls', build(g) { // rooms joined by doorways, a fountain in some rooms, hedge planters in the corners
        border(g);
        for (const p of [16, 32, 48]) for (let s = 0; s < 4; s++) {
          const a = s * 16 + 1, b = s * 16 + 15, door = [a + 5 + ((p + s * 3) % 5), a + 9 + ((p + s * 3) % 5)];
          vline(g, p, a, Math.min(b, H - 2), [door]); hline(g, p, a, Math.min(b, W - 2), [[door[0] + ((s + 1) % 3), door[1] + ((s + 1) % 3)]]);
        }
        for (const [cx, cy] of [[8, 8], [40, 8], [24, 40], [56, 56], [8, 56]]) disc(g, cx, cy, 2.4, 2);
        for (const [x, y] of [[3, 3], [13, 3], [3, 13], [19, 19], [29, 29], [35, 35], [51, 51], [61, 45], [45, 61]]) block(g, x, y, 2, 2, 3);
      } },
    { id: 'pillars', name: 'Pillar Plains', build(g) { // open field with pillars, ponds and hedge rows
        border(g);
        for (let y = 8; y < H - 8; y += 12) for (let x = 8 + ((y / 12 | 0) % 2) * 6; x < W - 8; x += 12) block(g, x, y, 3, 3);
        for (const [cx, cy] of [[16, 16], [48, 48], [16, 48], [48, 16]]) disc(g, cx, cy, 4.2, 2);
        hline(g, 31, 22, 42, [[30, 33]], 3); hline(g, 33, 22, 42, [[30, 33]], 3);
        block(g, 30, 30, 4, 4);
      } },
    { id: 'rings', name: 'Twin Rings', build(g) { // concentric walls with doorways, a pond in the middle, hedge groves outside
        border(g);
        for (const inset of [10, 22]) { const lo = inset, hi = W - 1 - inset, gap = [[30, 34]]; hline(g, lo, lo, hi, gap); hline(g, hi, lo, hi, gap); vline(g, lo, lo, hi, gap); vline(g, hi, lo, hi, gap); }
        disc(g, 31.5, 31.5, 4.5, 2); block(g, 30, 30, 4, 4, 1);
        for (const [x, y] of [[4, 4], [57, 4], [4, 57], [57, 57], [4, 30], [58, 30], [30, 4], [30, 58]]) block(g, x, y, 3, 3, 3);
      } },
    { id: 'cross', name: 'Crossroads', build(g) { // four plazas, a stream through the middle
        border(g);
        hline(g, 32, 1, 62, [[10, 14], [28, 36], [50, 54]]); vline(g, 32, 1, 62, [[10, 14], [28, 36], [50, 54]]);
        block(g, 14, 14, 6, 2); block(g, 44, 14, 6, 2); block(g, 14, 48, 6, 2); block(g, 44, 48, 6, 2);
        block(g, 14, 20, 2, 5); block(g, 48, 20, 2, 5); block(g, 14, 40, 2, 5); block(g, 48, 40, 2, 5);
        for (const [cx, cy] of [[8, 8], [56, 8], [8, 56], [56, 56]]) disc(g, cx, cy, 3.2, 2);
        for (const [x, y] of [[22, 22], [40, 22], [22, 40], [40, 40]]) block(g, x, y, 2, 2, 3);
      } },
    { id: 'maze', name: 'Hedge Maze', build(g) { // a real maze of hedges with a few shortcuts
        border(g);
        const L = 31, lg = Array.from({ length: L }, () => new Uint8Array(L).fill(1));
        const carve = (x, y) => { lg[y][x] = 0; for (const [dx, dy] of shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]])) { const nx = x + dx, ny = y + dy; if (nx > 0 && ny > 0 && nx < L - 1 && ny < L - 1 && lg[ny][nx] === 1) { lg[y + dy / 2][x + dx / 2] = 0; carve(nx, ny); } } };
        carve(1, 1);
        for (let k = 0; k < 70; k++) { const x = 1 + rnd(L - 2), y = 1 + rnd(L - 2); if (lg[y][x] === 1 && ((x % 2 === 0) !== (y % 2 === 0))) lg[y][x] = 0; }
        for (let ly = 0; ly < L; ly++) for (let lx = 0; lx < L; lx++) if (lg[ly][lx]) block(g, 1 + lx * 2, 1 + ly * 2, 2, 2, 3);
      } },
    { id: 'islands', name: 'Island Hop', build(g) { // water everywhere, seven islands joined by bridges
        border(g);
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) g[key(x, y)] = 2;
        const C = [[14, 14], [49, 14], [14, 49], [49, 49], [31.5, 31.5], [31.5, 10], [31.5, 53]];
        C.forEach(([cx, cy]) => disc(g, cx, cy, 8.5, 0));
        [[0, 5], [5, 1], [1, 4], [4, 6], [6, 2], [2, 4], [4, 3], [3, 5], [0, 2], [1, 3]].forEach(([a, b]) => thickLine(g, C[a][0], C[a][1], C[b][0], C[b][1], 4.4, 0));
        for (const [cx, cy] of C) { block(g, Math.round(cx) - 1, Math.round(cy) - 1, 2, 2, 1); }
        for (const [cx, cy] of [[11, 11], [52, 17], [17, 52], [46, 46]]) block(g, cx, cy, 2, 2, 3);
      } },
    { id: 'spiral', name: 'The Spiral', build(g) { // one long spiral wall to fight around, ponds in the corners
        border(g);
        [[8, 8, 55, 8], [55, 8, 55, 55], [55, 55, 16, 55], [16, 55, 16, 16], [16, 16, 47, 16], [47, 16, 47, 47], [47, 47, 24, 47], [24, 47, 24, 24], [24, 24, 39, 24], [39, 24, 39, 39], [39, 39, 32, 39], [32, 39, 32, 32]]
          .forEach(([x0, y0, x1, y1]) => { if (y0 === y1) hline(g, y0, Math.min(x0, x1), Math.max(x0, x1)); else vline(g, x0, Math.min(y0, y1), Math.max(y0, y1)); });
        for (const [cx, cy] of [[4, 4], [59, 4], [4, 59], [59, 59]]) disc(g, cx, cy, 2.6, 2);
        for (const [x, y] of [[36, 4], [4, 36], [58, 36], [36, 58]]) block(g, x, y, 2, 2, 3);
      } },
    { id: 'colosseum', name: 'Colosseum', build(g) { // a round arena: stone outside, a water moat with four bridges, pillars
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 31.5, y - 31.5) > 30) g[key(x, y)] = 1;
        border(g);
        ringv(g, 31.5, 31.5, 12.5, 15.5, 2);
        [[31.5, 0], [31.5, 63], [0, 31.5], [63, 31.5]].forEach(([bx, by]) => { for (let i = 0; i < 40; i++) { const t = i / 39; const x = 31.5 + (bx - 31.5) * t * .45, y = 31.5 + (by - 31.5) * t * .45; disc(g, x, y, 2.4, 0); } });
        disc(g, 31.5, 31.5, 3, 0);
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, x = 31.5 + Math.cos(a) * 23, y = 31.5 + Math.sin(a) * 23; block(g, Math.round(x) - 1, Math.round(y) - 1, 2, 2, k % 2 ? 1 : 3); }
        for (const [x, y] of [[30, 30], [32, 30], [30, 32], [32, 32]]) put(g, x, y, 1);
      } },
  ];

  class Arena {
    constructor(opts) {
      opts = opts || {};
      this.max = opts.maxPlayers || 10;
      this.roundTicks = (opts.roundSeconds || 180) * TICKS_PER_SEC;
      this.mode = opts.mode || 'online';
      this.botLevel = LEVELS[opts.botLevel] ? opts.botLevel : 'medium';
      this.players = new Map();
      this.events = [];
      this.mapVer = 0; this.roundNo = 0; this.tickNo = 0;
      this.mapIndex = opts.mapIndex !== undefined ? opts.mapIndex : rnd(MAPS.length);
      this.items = [];
      this.itemMap = new Map();
      this.newRound(true);
    }

    // ---- map / round ----
    newRound(first) {
      if (!first) this.mapIndex = (this.mapIndex + 1) % MAPS.length;
      const m = MAPS[this.mapIndex];
      this.grid = newGrid(); m.build(this.grid);
      this.map = { id: m.id, name: m.name, w: W, h: H, walls: [] };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (this.grid[key(x, y)]) this.map.walls.push([x, y, this.grid[key(x, y)]]);
      this.mapVer++; this.roundNo++;
      this.phase = 'play'; this.phaseLeft = 0; this.timeLeftTicks = this.roundTicks;
      this.items = []; this.itemMap = new Map();
      this.players.forEach(p => { p.score = 0; p.kills = 0; p.deaths = 0; p.cells = []; p.alive = false; p.respawnAt = this.tickNo; });
      this.players.forEach(p => this.spawn(p));
      this.refillItems(true);
      this.events.push({ t: 'roundStart', round: this.roundNo, map: m.name });
    }
    mapInfo() { return this.map; }
    skipRound() { if (this.phase === 'play') this.timeLeftTicks = 1; }
    isWall(x, y) { return x < 0 || y < 0 || x >= W || y >= H || this.grid[key(x, y)] !== 0; }

    // ---- players ----
    humanCount() { let n = 0; this.players.forEach(p => { if (!p.isBot) n++; }); return n; }
    addPlayer(id, info, isBot) {
      if (this.players.has(id)) return false;
      if (this.players.size >= this.max) { // a human takes a bot's slot
        if (isBot) return false;
        const bots = [...this.players.values()].filter(q => q.isBot).sort((x, y) => (x.alive ? 1 : 0) - (y.alive ? 1 : 0));
        if (!bots.length) return false;
        this.removePlayer(bots[0].id);
      }
      info = info || {};
      const p = {
        id, isBot: !!isBot, name: String(info.name || 'Snake').slice(0, 16), skin: info.skin || 'classic', outfit: info.outfit || {},
        nameColor: info.nameColor || '#ffeaf2', title: info.title || '', prism: info.prism || null,
        cells: [], dir: { x: 1, y: 0 }, next: { x: 1, y: 0 }, boost: false, boostTick: 0, alive: false, respawnAt: 0, shieldUntil: 0, grow: 0, shrink: 0,
        score: 0, kills: 0, deaths: 0, inv: { surge: 0, magnet: 0, ghost: 0, feast: 0 }, fx: { surge: 0, magnet: 0, ghost: 0 }, target: null,
      };
      this.players.set(id, p);
      this.spawn(p);
      return true;
    }
    removePlayer(id) {
      const p = this.players.get(id);
      if (p && p.alive) this.dropBody(p);
      this.players.delete(id);
    }
    setDir(id, dx, dy) {
      const p = this.players.get(id);
      if (!p || !p.alive) return;
      dx = Math.sign(dx | 0); dy = Math.sign(dy | 0);
      if (!!dx === !!dy) return; // exactly one axis
      if (p.cells.length > 1 && dx === -p.dir.x && dy === -p.dir.y) return; // no U-turns
      p.next = { x: dx, y: dy };
    }
    setBoost(id, on) { const p = this.players.get(id); if (p) p.boost = !!on; }
    usePower(id, kind) {
      const p = this.players.get(id);
      if (!p || !p.alive || this.phase !== 'play' || !(p.inv[kind] > 0)) return;
      p.inv[kind]--;
      if (kind === 'surge') p.fx.surge = 8 * TICKS_PER_SEC;
      else if (kind === 'magnet') p.fx.magnet = 8 * TICKS_PER_SEC;
      else if (kind === 'ghost') p.fx.ghost = 6 * TICKS_PER_SEC;
      else if (kind === 'feast') { const h = p.cells[0]; for (let i = 0; i < 6; i++) this.spawnItem(this.pickFruit(), h.x + rnd(11) - 5, h.y + rnd(11) - 5); }
      this.events.push({ t: 'use', id, kind });
    }
    fillBots(total) {
      total = total === undefined ? this.max : Math.min(total, this.max);
      const humans = this.humanCount();
      const bots = [...this.players.values()].filter(p => p.isBot);
      let want = Math.max(0, total - humans);
      while (bots.length > want) { // drop dead bots first
        bots.sort((a, b) => (a.alive ? 1 : 0) - (b.alive ? 1 : 0));
        const b = bots.shift(); this.removePlayer(b.id);
      }
      while (bots.length < want && this.players.size < this.max) {
        const used = new Set([...this.players.values()].map(p => p.name));
        const free = BOT_NAMES.filter(n => !used.has(n));
        const name = free.length ? free[rnd(free.length)] : 'Bot' + rnd(900);
        const id = 'bot' + Math.random().toString(36).slice(2, 8);
        const info = { name, skin: BOT_SKINS[rnd(BOT_SKINS.length)], outfit: BOT_OUTFITS[rnd(BOT_OUTFITS.length)], nameColor: NAME_COLORS[rnd(NAME_COLORS.length)] };
        if (this.addPlayer(id, info, true)) bots.push(this.players.get(id)); else break;
      }
    }

    // ---- spawning ----
    cellFree(x, y) {
      if (this.isWall(x, y)) return false;
      if (this.itemMap.has(key(x, y))) return false;
      for (const p of this.players.values()) if (p.alive && p.cells.some(c => c.x === x && c.y === y)) return false;
      return true;
    }
    spawn(p) {
      for (let tries = 0; tries < 400; tries++) {
        const x = 6 + rnd(W - 12), y = 6 + rnd(H - 12), d = DIRS[rnd(4)];
        let ok = true;
        for (let i = -4; i <= 6 && ok; i++) { const cx = x + d.x * i, cy = y + d.y * i; if (!this.cellFree(cx, cy)) ok = false; }
        if (!ok) continue;
        let near = false;
        this.players.forEach(o => { if (o !== p && o.alive && Math.abs(o.cells[0].x - x) + Math.abs(o.cells[0].y - y) < 9) near = true; });
        if (near && tries < 300) continue;
        p.cells = [{ x, y }, { x: x - d.x, y: y - d.y }, { x: x - 2 * d.x, y: y - 2 * d.y }, { x: x - 3 * d.x, y: y - 3 * d.y }];
        p.dir = { x: d.x, y: d.y }; p.next = { x: d.x, y: d.y };
        p.alive = true; p.boost = false; p.grow = 0; p.shrink = 0; p.shieldUntil = this.tickNo + RESPAWN_SHIELD_TICKS;
        p.inv = { surge: 0, magnet: 0, ghost: 0, feast: 0 }; p.fx = { surge: 0, magnet: 0, ghost: 0 };
        this.events.push({ t: 'spawn', id: p.id });
        return true;
      }
      p.alive = false; p.respawnAt = this.tickNo + 8; return false;
    }

    // ---- items ----
    pickFruit() {
      let tot = 0; for (const k in FRUITS) tot += FRUITS[k].w;
      let r = Math.random() * tot; for (const k in FRUITS) { r -= FRUITS[k].w; if (r <= 0) return k; }
      return 'apple';
    }
    pickVeggie() {
      let tot = 0; for (const k in VEGGIES) tot += VEGGIES[k].w;
      let r = Math.random() * tot; for (const k in VEGGIES) { r -= VEGGIES[k].w; if (r <= 0) return k; }
      return 'carrot';
    }
    spawnItem(k, x, y, life) {
      if (x === undefined) { for (let i = 0; i < 80; i++) { x = 2 + rnd(W - 4); y = 2 + rnd(H - 4); if (this.cellFree(x, y)) break; x = undefined; } if (x === undefined) return false; }
      if (!this.cellFree(x, y)) return false;
      const it = { x, y, k, life: life || 0 };
      this.items.push(it); this.itemMap.set(key(x, y), it); return true;
    }
    removeItem(it) { const i = this.items.indexOf(it); if (i >= 0) this.items.splice(i, 1); this.itemMap.delete(key(it.x, it.y)); }
    refillItems(initial) {
      let f = 0, v = 0, pu = 0, gold = 0;
      for (const it of this.items) { if (FRUITS[it.k]) f++; else if (VEGGIES[it.k]) v++; else if (it.k === 'gold') gold++; else if (PUS.includes(it.k)) pu++; }
      const want = initial ? 1 : 3;
      for (let i = 0; i < want && f < 70; i++, f++) this.spawnItem(this.pickFruit());
      for (let i = 0; i < want && v < 12; i++, v++) this.spawnItem(this.pickVeggie());
      if (pu < 6 && Math.random() < (initial ? 1 : .08)) this.spawnItem(PUS[rnd(PUS.length)], undefined, undefined, 0);
      if (gold < 1 && Math.random() < .004) this.spawnItem('gold', undefined, undefined, 160);
    }

    // ---- death ----
    dropBody(p) {
      for (let i = 1; i < p.cells.length && this.items.length < 260; i += 2) { const c = p.cells[i]; if (!this.isWall(c.x, c.y) && !this.itemMap.has(key(c.x, c.y))) this.spawnItem(i % 4 === 1 ? 'orange' : 'apple', c.x, c.y); }
    }
    die(p, killer) {
      if (!p.alive) return;
      this.dropBody(p);
      p.alive = false; p.cells = []; p.respawnAt = this.tickNo + RESPAWN_TICKS; p.deaths++;
      p.inv = { surge: 0, magnet: 0, ghost: 0, feast: 0 }; p.fx = { surge: 0, magnet: 0, ghost: 0 };
      if (killer && killer !== p) { killer.kills++; killer.score += 100; this.events.push({ t: 'kill', killer: killer.id, victim: p.id, kn: killer.name, vn: p.name }); }
      else this.events.push({ t: 'die', id: p.id, name: p.name });
    }

    // ---- bots ----
    setBotLevel(l) { if (LEVELS[l]) this.botLevel = l; }
    think(p) {
      const head = p.cells[0], len = p.cells.length, L = LEVELS[this.botLevel] || LEVELS.medium;
      const occ = this._occ;
      { // lazy bots mostly keep going straight when it is safe
        const sx = head.x + p.dir.x, sy = head.y + p.dir.y;
        if (Math.random() > L.think && !this.isWall(sx, sy) && !occ.has(key(sx, sy))) { p.next = { x: p.dir.x, y: p.dir.y }; return; }
      }
      // choose a target: nearest fruit (or a hunting point near a smaller snake)
      if (!p.target || this.tickNo % 6 === 0 || !this.itemMap.get(key(p.target.x, p.target.y)) && !p.target.hunt) {
        let best = null, bd = 1e9;
        for (const it of this.items) {
          if (VEGGIES[it.k]) continue;
          if (it.k === 'shield' && Math.random() < .5) continue;
          const d = Math.abs(it.x - head.x) + Math.abs(it.y - head.y) + (it.k === 'feast' ? 6 : 0);
          if (d < bd) { bd = d; best = it; }
        }
        p.target = best ? { x: best.x, y: best.y } : null;
        if (len >= 8 && Math.random() < L.hunt) {
          this.players.forEach(o => {
            if (o === p || !o.alive || o.cells.length >= len) return;
            const oh = o.cells[0], d = Math.abs(oh.x - head.x) + Math.abs(oh.y - head.y);
            if (d < 10) { const tx = oh.x + o.dir.x * 3, ty = oh.y + o.dir.y * 3; if (!this.isWall(tx, ty)) p.target = { x: tx, y: ty, hunt: true }; }
          });
        }
      }
      const shielded = this.tickNo < p.shieldUntil || p.fx.ghost > 0;
      let bestD = p.dir, bestS = -1e9;
      for (const d of DIRS) {
        if (len > 1 && d.x === -p.dir.x && d.y === -p.dir.y) continue;
        const nx = head.x + d.x, ny = head.y + d.y;
        let s = Math.random() * L.noise;
        if (this.isWall(nx, ny)) s -= 2000;
        else {
          const o = occ.get(key(nx, ny));
          if (o && !shielded) s -= 1500;
          // open space (limited flood fill)
          let seen = new Set([key(nx, ny)]), q = [[nx, ny]], cnt = 0;
          while (q.length && cnt < L.flood) {
            const [cx, cy] = q.shift(); cnt++;
            for (const e of DIRS) { const ax = cx + e.x, ay = cy + e.y, k2 = key(ax, ay); if (seen.has(k2) || this.isWall(ax, ay) || occ.has(k2)) continue; seen.add(k2); q.push([ax, ay]); }
          }
          s += cnt * 3; if (cnt < Math.min(len + 2, L.flood * .55)) s -= 250;
          // avoid head-on with bigger snakes
          this.players.forEach(e => {
            if (e === p || !e.alive) return;
            const eh = e.cells[0];
            if (L.headon && Math.abs(eh.x + e.dir.x - nx) + Math.abs(eh.y + e.dir.y - ny) <= 1) s += e.cells.length >= len ? -500 : 40;
          });
          const it = this.itemMap.get(key(nx, ny)); if (it && VEGGIES[it.k]) s -= 25;
          if (p.target) s += (Math.abs(p.target.x - head.x) + Math.abs(p.target.y - head.y) - Math.abs(p.target.x - nx) - Math.abs(p.target.y - ny)) * 14;
          if (d.x === p.dir.x && d.y === p.dir.y) s += 3;
        }
        if (s > bestS) { bestS = s; bestD = d; }
      }
      if (Math.random() < L.blunder) { const opts = DIRS.filter(d => !(len > 1 && d.x === -p.dir.x && d.y === -p.dir.y)); bestD = opts[rnd(opts.length)]; }
      p.next = { x: bestD.x, y: bestD.y };
      if (Math.random() >= L.use) return;
      // bots use their stock now and then
      if (p.inv.surge > 0 && p.fx.surge <= 0 && Math.random() < .02) this.usePower(p.id, 'surge');
      if (p.inv.magnet > 0 && p.fx.magnet <= 0 && Math.random() < .02) this.usePower(p.id, 'magnet');
      if (p.inv.feast > 0 && Math.random() < .03) this.usePower(p.id, 'feast');
      if (p.inv.ghost > 0 && p.fx.ghost <= 0 && bestS < -400) this.usePower(p.id, 'ghost');
    }

    // ---- the tick ----
    tick() {
      this.tickNo++;
      if (this.phase === 'results') { if (--this.phaseLeft <= 0) this.newRound(); return; }
      if (--this.timeLeftTicks <= 0) {
        const ranking = [...this.players.values()].sort((a, b) => b.score - a.score).map(p => ({ id: p.id, name: p.name, score: p.score, kills: p.kills, len: p.cells.length, isBot: p.isBot, nameColor: p.nameColor, title: p.title }));
        this.events.push({ t: 'roundEnd', ranking, round: this.roundNo });
        this.phase = 'results'; this.phaseLeft = RESULTS_TICKS; this.results = ranking;
        return;
      }
      const alive = [];
      this.players.forEach(p => { if (!p.alive && this.tickNo >= p.respawnAt) this.spawn(p); if (p.alive) alive.push(p); });
      this.movePass(alive, true);
      // boosting snakes take a second step this tick (and burn a little length)
      const boosters = alive.filter(p => p.alive && p.boost && p.cells.length > BOOST_MIN);
      if (boosters.length) {
        this.movePass(boosters, false);
        boosters.forEach(p => {
          if (!p.alive) return;
          if (++p.boostTick % 3 === 0 && p.cells.length > BOOST_MIN) { const t = p.cells.pop(); if (!this.isWall(t.x, t.y) && !this.itemMap.has(key(t.x, t.y))) this.spawnItem('apple', t.x, t.y); }
        });
      }
      alive.forEach(p => { for (const k in p.fx) if (p.fx[k] > 0) p.fx[k]--; });
      for (const it of this.items.slice()) if (it.life > 0 && --it.life <= 0) this.removeItem(it);
      this.refillItems(false);
    }

    movePass(alive, think) {
      // occupancy of every snake cell (tails that will move away are free)
      const occ = new Map();
      this.players.forEach(p => { if (p.alive) p.cells.forEach((c, i) => { if (i === p.cells.length - 1 && p.grow <= 0 && p.cells.length > 1) return; occ.set(key(c.x, c.y), p); }); });
      this._occ = occ;
      if (think) alive.forEach(p => { if (p.isBot) this.think(p); });
      // plan moves
      const plans = [];
      for (const p of alive) {
        if (!(p.cells.length > 1 && p.next.x === -p.dir.x && p.next.y === -p.dir.y)) p.dir = p.next;
        const h = p.cells[0], nx = h.x + p.dir.x, ny = h.y + p.dir.y;
        const shielded = this.tickNo < p.shieldUntil, ghost = p.fx.ghost > 0;
        const plan = { p, nx, ny, die: false, killer: null, hold: false };
        if (this.isWall(nx, ny)) { if (shielded) plan.hold = true; else plan.die = true; }
        else {
          const q = occ.get(key(nx, ny));
          if (q && !shielded && !ghost && !(q !== p && q.fx.ghost > 0)) { plan.die = true; plan.killer = q; }
        }
        plans.push(plan);
      }
      // head-on collisions between movers
      const targets = new Map();
      plans.forEach(pl => { if (pl.die || pl.hold) return; const k2 = key(pl.nx, pl.ny); (targets.get(k2) || targets.set(k2, []).get(k2)).push(pl); });
      targets.forEach(list => {
        const real = list.filter(pl => !(this.tickNo < pl.p.shieldUntil) && !(pl.p.fx.ghost > 0));
        if (real.length < 2) return;
        real.sort((a, b) => b.p.cells.length - a.p.cells.length);
        const top = real[0];
        const winner = top.p.cells.length > real[1].p.cells.length ? top : null;
        real.forEach(pl => { if (pl !== winner) { pl.die = true; pl.killer = winner ? winner.p : null; } });
      });
      // apply
      for (const pl of plans) {
        const p = pl.p;
        if (pl.die) { this.die(p, pl.killer); continue; }
        if (pl.hold) continue;
        p.cells.unshift({ x: pl.nx, y: pl.ny });
        // magnet pulls nearby fruit toward the new head
        if (p.fx.magnet > 0) {
          const h = p.cells[0];
          for (const it of this.items) {
            if (VEGGIES[it.k]) continue;
            const dx = h.x - it.x, dy = h.y - it.y;
            if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > 4) continue;
            const hx = Math.abs(dx) >= Math.abs(dy), tx = hx ? it.x + Math.sign(dx) : it.x, ty = hx ? it.y : it.y + Math.sign(dy);
            if ((tx === h.x && ty === h.y) || (!this.isWall(tx, ty) && !this.itemMap.has(key(tx, ty)))) { this.itemMap.delete(key(it.x, it.y)); it.x = tx; it.y = ty; if (!(tx === h.x && ty === h.y)) this.itemMap.set(key(tx, ty), it); else this.itemMap.set(key(tx, ty), it); }
          }
        }
        const it = this.itemMap.get(key(pl.nx, pl.ny));
        if (it) this.eat(p, it);
        if (p.grow > 0) p.grow--; else p.cells.pop();
        while (p.shrink > 0 && p.cells.length > 3) { p.cells.pop(); p.shrink--; }
        p.shrink = 0;
      }
    }

    eat(p, it) {
      this.removeItem(it);
      const mult = p.fx.surge > 0 ? 2 : 1;
      let pts = 0;
      if (FRUITS[it.k]) { p.grow += FRUITS[it.k].len; pts = FRUITS[it.k].len * 10 * mult; }
      else if (it.k === 'gold') { p.grow += 6; pts = 100 * mult; }
      else if (VEGGIES[it.k]) { p.shrink += -VEGGIES[it.k].len; pts = 0; }
      else if (it.k === 'shield') { p.shieldUntil = Math.min(Math.max(p.shieldUntil, this.tickNo) + 5 * TICKS_PER_SEC, this.tickNo + 15 * TICKS_PER_SEC); pts = 20; }
      else if (PUS.includes(it.k)) { p.inv[it.k] = Math.min(9, (p.inv[it.k] || 0) + 1); pts = 20; }
      p.score += pts;
      this.events.push({ t: 'eat', id: p.id, kind: it.k, pts, x: it.x, y: it.y });
    }

    // ---- network views ----
    drainEvents() { const e = this.events; this.events = []; return e; }
    snapshot() {
      const t = this.tickNo, players = [];
      this.players.forEach(p => players.push({
        id: p.id, name: p.name, skin: p.skin, outfit: p.outfit, nameColor: p.nameColor, title: p.title, prism: p.prism, bot: p.isBot ? 1 : 0,
        cells: p.cells.map(c => [c.x, c.y]), dir: [p.dir.x, p.dir.y], alive: p.alive ? 1 : 0,
        respawnIn: p.alive ? 0 : Math.max(0, Math.ceil((p.respawnAt - t) / TICKS_PER_SEC)),
        shield: Math.max(0, Math.ceil((p.shieldUntil - t) / TICKS_PER_SEC * 10) / 10),
        boost: p.boost ? 1 : 0, score: p.score, kills: p.kills, fx: { surge: p.fx.surge / TICKS_PER_SEC, magnet: p.fx.magnet / TICKS_PER_SEC, ghost: p.fx.ghost / TICKS_PER_SEC }, inv: p.inv,
      }));
      return {
        tick: t, mapVer: this.mapVer, round: this.roundNo, phase: this.phase, timeLeft: this.phase === 'play' ? Math.ceil(this.timeLeftTicks / TICKS_PER_SEC) : 0,
        resultsIn: this.phase === 'results' ? Math.ceil(this.phaseLeft / TICKS_PER_SEC) : 0, results: this.phase === 'results' ? this.results : null,
        players, items: this.items.map(i => [i.x, i.y, i.k]),
      };
    }
  }

  Arena.LEVELS = Object.keys(LEVELS); Arena.W = W; Arena.H = H; Arena.TICK_MS = 1000 / TICKS_PER_SEC; Arena.FRUITS = FRUITS; Arena.VEGGIES = VEGGIES; Arena.PUS = PUS; Arena.MAPS = MAPS.map(m => ({ id: m.id, name: m.name }));
  return Arena;
});
