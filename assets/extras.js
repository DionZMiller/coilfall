/* Boosts (ways to spend coins), personal records and the global leaderboards. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const sb = window.SB && SB.client;
  const parse = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };

  // ---------- permanent upgrades (an endless coin sink: each level costs 2.2x the last) ----------
  const UPS = [
    { id: 'coin', name: 'Coin Magnet', desc: '+10% coins earned per level', icon: '🪙' },
    { id: 'score', name: 'Score Boost', desc: '+10% score per level', icon: '⭐' },
    { id: 'pu', name: 'Power-up Duration', desc: '+10% power-up time per level', icon: '⚡' },
    { id: 'hatRate', name: 'Hat Hunter', desc: '+10% more hats appearing per level', icon: '🎩' },
  ];
  const MAXLV = 25, BASE = 500, GROW = 2.2;
  let ups = parse('snakeUps', {});
  const lv = id => Math.min(MAXLV, Math.max(0, ups[id] | 0));
  const cost = id => Math.round(BASE * Math.pow(GROW, lv(id)));
  const saveUps = () => localStorage.setItem('snakeUps', JSON.stringify(ups));
  window.upMul = k => 1 + 0.1 * lv(k); // read by the game: mod() and the round payout


  // ---------- pack-exclusive hats and skins (never drop in a game or from a Hat Crate) ----------
  const HX = (g, fn, ramp, ol) => HP(g, fn, ramp, ol);
  const EXHATS = {
    toque: { name: 'Grand Toque', pack: 'vault', rarity: 'uncommon', lift: 16, perk: 'Power-ups last 15% longer', mods: { pu: 1.15 }, draw: g => {
      HX(g, ball(10, 7, 7.5, 5.5), ['#9aa0b0', '#d8dce8', '#f4f6fb', '#ffffff'], '#3a3f50'); HR(g, 5, 10, 10, 5, '#f4f6fb'); HR(g, 5, 14, 10, 1, '#aab0c0'); HR(g, 5, 10, 10, 1, '#d8dce8'); } },
    buccaneer: { name: 'Buccaneer Tricorn', pack: 'vault', rarity: 'rare', lift: 16, perk: '+20% coins', mods: { coin: 1.2 }, draw: g => {
      HX(g, (x, y) => (y >= 4 && y <= 13 && Math.abs(x + .5 - 10) <= 9 - Math.abs(y - 9) * .55) ? clamp(.5 - (y - 8) * .05) : null, ['#080808', '#1c1c24', '#33333f', '#4c4c5c'], '#000');
      HR(g, 8, 7, 4, 3, '#f2f2f2'); HR(g, 7, 6, 1, 1, '#f2f2f2'); HR(g, 12, 6, 1, 1, '#f2f2f2'); HR(g, 9, 8, 1, 1, '#111'); HR(g, 11, 8, 1, 1, '#111'); } },
    jarl: { name: 'Jarl Warhelm', pack: 'vault', rarity: 'epic', lift: 16, perk: '+25% score', mods: { score: 1.25 }, draw: g => {
      HX(g, ball(10, 11, 7.5, 5), ['#3a3a44', '#6a6a78', '#9a9aaa', '#d0d0de'], '#16161c'); HR(g, 9, 6, 2, 8, '#8a8a98');
      HR(g, 2, 3, 2, 6, '#f2e6c0'); HR(g, 3, 8, 2, 2, '#f2e6c0'); HR(g, 16, 3, 2, 6, '#f2e6c0'); HR(g, 15, 8, 2, 2, '#f2e6c0'); HR(g, 2, 3, 1, 1, '#fff'); HR(g, 17, 3, 1, 1, '#fff'); } },
    astronaut: { name: 'Space Helmet', pack: 'vault', rarity: 'epic', lift: 16, perk: 'Power-ups last 30% longer', mods: { pu: 1.3 }, draw: g => {
      HX(g, ball(10, 9, 8, 7.5), ['#8a92a8', '#c4cade', '#eef0fa', '#ffffff'], '#2a3048');
      HX(g, ball(10, 9, 5.6, 4.6), ['#0a1a3a', '#17408a', '#3a7ad8', '#9ad0ff'], '#0a1230'); px(g, 8, 7, '#ffffff'); px(g, 9, 7, '#ffffff'); } },
    pharaoh: { name: 'Pharaoh Crown', pack: 'royal', rarity: 'legendary', lift: 16, perk: '+30% coins, +20% score', mods: { coin: 1.3, score: 1.2 }, draw: g => {
      HX(g, (x, y) => (y >= 2 && y <= 15 && Math.abs(x + .5 - 10) <= 3 + (y - 2) * .45) ? clamp(.55 - (x - 10) * .05) : null, ['#1a3a8a', '#2a5acc', '#ffd60a', '#fff3a0'], '#0a1a50');
      for (let y = 4; y < 15; y += 3) HR(g, 10 - Math.round(3 + (y - 2) * .45), y, 2 * Math.round(3 + (y - 2) * .45), 1, '#ffd60a'); HR(g, 9, 13, 2, 2, '#e63946'); } },
    unicorn: { name: 'Unicorn Horn', pack: 'royal', rarity: 'legendary', lift: 16, perk: '+50% hat spawn rate', mods: { puRate: 1.5, hatRate: 1.5 }, draw: g => {
      HX(g, (x, y) => (y >= 1 && y <= 14 && Math.abs(x + .5 - 10) <= (y - 1) * .3 + .4) ? clamp(.5 + ((x + y) % 4 < 2 ? .15 : -.1)) : null, ['#c04aa0', '#ff7ed0', '#ffd0f0', '#ffffff'], '#6a1a58');
      HR(g, 5, 12, 10, 3, '#ff9ad8'); HR(g, 5, 12, 10, 1, '#ffd0f0'); px(g, 3, 6, '#fff'); px(g, 16, 4, '#fff'); px(g, 14, 9, '#ffe066'); } },
    inferno: { name: 'Inferno Halo', pack: 'royal', rarity: 'mythic', lift: 16, perk: '+50% score, +25% coins', mods: { score: 1.5, coin: 1.25 }, draw: g => {
      HX(g, (x, y) => { const d = Math.hypot((x + .5 - 10) / 8, (y - 8) / 5); return (d > .55 && d < 1 && y >= 3 && y <= 14) ? clamp(1.1 - d) : null; }, ['#5a0a00', '#d8300a', '#ff8a14', '#fff07a'], '#2a0400');
      [[4, 5], [8, 2], [13, 3], [16, 6], [10, 14], [6, 13]].forEach(([x, y]) => { px(g, x, y, '#ffe066'); px(g, x, y - 1, '#ff8a14'); }); } },
  };
  const EXSKINS = {
    borealis: { name: 'Borealis', pack: 'vault', rarity: 'rare', o: '#0a2a2a', anim: (i, t) => `hsl(${150 + 70 * Math.sin(i * .35 - t / 400)} 80% 55%)`, base: '#3affb0', alt: '#2ad0c8', head: '#8affd8' },
    jade: { name: 'Jade', pack: 'vault', rarity: 'uncommon', o: '#0a4a3a', base: '#7affcf', alt: '#4fe3b0', head: '#b6ffe6' },
    magma: { name: 'Magma', pack: 'royal', rarity: 'legendary', o: '#1a0400', anim: (i, t) => `hsl(${10 + 25 * Math.sin(i * .4 - t / 300)} 95% ${45 + 12 * Math.sin(i * .7 + t / 200)}%)`, base: '#e8400a', alt: '#a82000', head: '#ffb030' },
    nebula: { name: 'Nebula', pack: 'royal', rarity: 'mythic', o: '#10062a', anim: (i, t) => `hsl(${260 + 60 * Math.sin(i * .3 - t / 500)} 85% ${50 + 15 * Math.sin(i * .9 + t / 300)}%)`, base: '#7a3aff', alt: '#d83aff', head: '#ffd0ff' },
  };
  Object.entries(EXHATS).forEach(([id, h]) => { HATS[id] = Object.assign({}, h, { packOnly: h.pack }); });
  Object.entries(EXSKINS).forEach(([id, s]) => { SKINS[id] = Object.assign({ price: 0, hidden: true, packOnly: s.pack }, s); });
  // hats owned from a past visit were dropped by the game before these existed: bring them back
  try { JSON.parse(localStorage.getItem('snakeHats') || '[]').forEach(h => { if (HATS[h] && !ownedHats.includes(h)) ownedHats.push(h); }); } catch (e) {}
  window.packExcl = id => !!(HATS[id] && HATS[id].packOnly);

  // ---------- one-off purchases ----------
  const CRATE = 5000, PACK = 2000, MEGA = 8000, VAULT = 50000, ROYAL = 500000;
  const packs = () => +localStorage.getItem('snakePacks') || 0;
  const megas = () => +localStorage.getItem('snakeMega') || 0;
  window.takePack = () => { // mega packs first (5 of each power-up), then starter packs (2 of each)
    const m = megas(); if (m > 0) { localStorage.setItem('snakeMega', String(m - 1)); return 5; }
    const n = packs(); if (n > 0) { localStorage.setItem('snakePacks', String(n - 1)); return 2; } return 0; };

  const spend = n => { if (coins < n) return false; coins -= n; save(); $('coins').textContent = fmtN(coins); return true; };
  // how many to buy at once: 1, 10, 100 or as many as you can afford (crates and packs cap at 1,000 per click)
  let qty = 1;
  const CAP = 1000;
  // plan an upgrade purchase: how many levels and what they cost in total
  function planUp(id) {
    const want = qty === 'max' ? MAXLV : qty; let n = 0, total = 0, l = lv(id), left = coins;
    while (n < want && l < MAXLV) { const c = Math.round(BASE * Math.pow(GROW, l)); if (c > left) break; left -= c; total += c; l++; n++; }
    return { n, total };
  }
  const custom = {}; // the number boxes: an amount typed there beats the x1/x10/x100/Max bar
  const planFlat = (price, key) => {
    const can = Math.floor(coins / price), want = custom[key] > 0 ? custom[key] : (qty === 'max' ? can : qty);
    const n = Math.min(CAP, want, can); return { n, total: price * n };
  };
  function buyUp(id) {
    const p = planUp(id);
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    ups[id] = lv(id) + p.n; saveUps(); sfx('buy'); toast(UPS.find(u => u.id === id).name + ' +' + p.n + ' level' + (p.n > 1 ? 's' : '') + ' → ' + lv(id)); render();
  }
  function buyCrate() {
    const p = planFlat(CRATE, 'crate');
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    const ids = Object.keys(HATS).filter(h => !HATS[h].packOnly && HATS[h].rarity !== 'creator'), tot = ids.reduce((n, h) => n + RAR[HATS[h].rarity].p, 0);
    const fresh = [], counts = {}; let back = 0;
    for (let i = 0; i < p.n; i++) {
      let r = Math.random() * tot, pick = ids[0];
      for (const h of ids) { r -= RAR[HATS[h].rarity].p; if (r <= 0) { pick = h; break; } }
      if (ownedHats.includes(pick)) back += HAT_COINS[HATS[pick].rarity] * 4;
      else { ownedHats.push(pick); fresh.push(pick); counts[pick] = 1; }
    }
    coins += back;
    if (fresh.length) { // wear the rarest new hat if it beats the one you have on
      const best = fresh.reduce((a, h) => RAR[HATS[h].rarity].p < RAR[HATS[a].rarity].p ? h : a), cur = HATS[hatId];
      if (!cur || RAR[HATS[best].rarity].p < RAR[cur.rarity].p) hatId = best;
    }
    saveHats(); save(); $('coins').textContent = fmtN(coins); sfx(fresh.length ? 'hat' : 'buy');
    toast('Opened ' + p.n + ' crate' + (p.n > 1 ? 's' : '') + ': ' + (fresh.length ? fresh.map(h => HATS[h].name).join(', ') + ' (new)' : 'no new hats') + (back ? ' · ' + fmtN(back) + ' coins back' : ''));
    render();
  }
  function buyPack() {
    const p = planFlat(PACK, 'pack');
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    localStorage.setItem('snakePacks', String(packs() + p.n)); sfx('buy'); toast(p.n + ' starter pack' + (p.n > 1 ? 's' : '') + ' ready'); render();
  }

  function buyMega() {
    const p = planFlat(MEGA, 'mega');
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    localStorage.setItem('snakeMega', String(megas() + p.n)); sfx('buy'); toast(p.n + ' mega pack' + (p.n > 1 ? 's' : '') + ' ready'); render();
  }
  // Vault and Royal packs: one exclusive hat or skin each, only found here
  function buyExcl(which, price, key) {
    const p = planFlat(price, key);
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    const pool = [...Object.keys(EXHATS).filter(i => EXHATS[i].pack === which).map(i => ['h', i, HATS[i].rarity]), ...Object.keys(EXSKINS).filter(i => EXSKINS[i].pack === which).map(i => ['s', i, SKINS[i].rarity])];
    const tot = pool.reduce((n, e) => n + RAR[e[2]].p, 0), fresh = []; let back = 0;
    for (let i = 0; i < p.n; i++) {
      let r = Math.random() * tot, pick = pool[0];
      for (const e of pool) { r -= RAR[e[2]].p; if (r <= 0) { pick = e; break; } }
      const have = pick[0] === 'h' ? ownedHats.includes(pick[1]) : owned.includes(pick[1]);
      if (have) back += Math.floor(price / 4);
      else { if (pick[0] === 'h') ownedHats.push(pick[1]); else owned.push(pick[1]); fresh.push(pick); }
    }
    coins += back;
    const nm = e => (e[0] === 'h' ? HATS[e[1]].name : SKINS[e[1]].name);
    if (fresh.some(e => e[0] === 'h')) saveHats();
    localStorage.setItem('snakeOwned', JSON.stringify(owned)); save(); $('coins').textContent = fmtN(coins); sfx(fresh.length ? 'hat' : 'buy');
    toast('Opened ' + p.n + ' ' + (which === 'vault' ? 'Vault' : 'Royal') + ' pack' + (p.n > 1 ? 's' : '') + ': ' + (fresh.length ? fresh.map(nm).join(', ') + ' (new)' : 'nothing new') + (back ? ' · ' + fmtN(back) + ' coins back' : ''));
    render();
  }

  // ---------- playtime and richest-ever tracking ----------
  setInterval(() => {
    const playing = (screenMode === 'single' && state === 'playing') || (screenMode === 'mp' && !document.hidden);
    if (playing && window.Stats) Stats.add('playSec', 1);
    if (window.Stats) Stats.max('coinsMax', coins);
  }, 1000);

  // ---------- Boosts window ----------
  function row(icon, name, desc, price, onBuy, state) {
    const d = document.createElement('div'); d.className = 'boost';
    const t = document.createElement('div'); t.className = 'bt'; const b = document.createElement('b'); b.textContent = icon + ' ' + name;
    const s = document.createElement('small'); s.textContent = desc; t.append(b, s);
    const btn = document.createElement('button'); btn.className = 'btn';
    if (state) { btn.textContent = state; btn.disabled = true; }
    else { btn.innerHTML = (price.n > 1 ? 'x' + price.n + ' · ' : '') + '<span class="coin"></span>' + fmtN(price.total || price.one); btn.disabled = !price.n; btn.onclick = () => { onBuy(); btn.blur(); }; }
    d.append(t, btn); return d;
  }

  // a treat row with a number box: type how many to buy (blank uses the Buy bar above)
  function flatRow(icon, name, desc, price, key, onBuy) {
    const d = document.createElement('div'); d.className = 'boost';
    const t = document.createElement('div'); t.className = 'bt'; const b = document.createElement('b'); b.textContent = icon + ' ' + name;
    const s = document.createElement('small'); s.textContent = desc; t.append(b, s);
    const inp = document.createElement('input'); inp.type = 'number'; inp.min = '1'; inp.max = String(CAP); inp.placeholder = '#'; inp.className = 'amtbox'; inp.title = 'How many to buy (blank = use the Buy bar)'; inp.setAttribute('aria-label', name + ' amount');
    if (custom[key] > 0) inp.value = custom[key];
    const btn = document.createElement('button'); btn.className = 'btn';
    const paint = () => { const p = planFlat(price, key); btn.innerHTML = (p.n > 1 ? 'x' + p.n + ' · ' : '') + '<span class="coin"></span>' + fmtN(p.total || price); btn.disabled = !p.n; };
    inp.oninput = () => { const v = Math.floor(+inp.value); if (v > 0) custom[key] = v; else delete custom[key]; paint(); };
    btn.onclick = () => { onBuy(); btn.blur && btn.blur(); };
    paint(); d.append(t, inp, btn); return d;
  }
  function render() {
    const body = $('boostBody'); body.textContent = '';
    const bar = document.createElement('div'); bar.className = 'qtybar';
    const lab = document.createElement('span'); lab.textContent = 'Buy:'; bar.appendChild(lab);
    [1, 10, 100, 'max'].forEach(q => { const b = document.createElement('button'); b.className = 'btn' + (qty === q ? ' on' : ''); b.textContent = q === 'max' ? 'Max' : 'x' + q; b.title = q === 'max' ? 'As many as you can afford' : 'Buy ' + q + ' at a time'; b.onclick = () => { qty = q; render(); b.blur(); }; bar.appendChild(b); });
    body.appendChild(bar);
    const h1 = document.createElement('h3'); h1.textContent = 'Permanent upgrades'; body.appendChild(h1);
    UPS.forEach(u => { const p = planUp(u.id); body.appendChild(row(u.icon, u.name + ' · Lv ' + lv(u.id) + '/' + MAXLV, u.desc, { n: p.n, total: p.total || cost(u.id), one: cost(u.id) }, () => buyUp(u.id), lv(u.id) >= MAXLV ? 'MAX' : '')); });
    const h2 = document.createElement('h3'); h2.textContent = 'Treats'; body.appendChild(h2);
    body.appendChild(flatRow('📦', 'Hat Crate', 'A random regular hat, any rarity. Duplicates pay coins back.', CRATE, 'crate', buyCrate));
    body.appendChild(flatRow('🎁', 'Starter Pack', 'A solo game starts with 2 of every power-up, one pack per game. You hold ' + packs() + '.', PACK, 'pack', buyPack));
    body.appendChild(flatRow('🚀', 'Mega Power Pack', 'A solo game starts with 5 of every power-up, used before Starter Packs. You hold ' + megas() + '.', MEGA, 'mega', buyMega));
    const h3 = document.createElement('h3'); h3.textContent = 'Exclusive packs · items found nowhere else'; body.appendChild(h3);
    body.appendChild(flatRow('🗝️', 'Vault Pack', 'One exclusive item: Grand Toque, Buccaneer, Jarl Warhelm, Space helmet, Borealis or Jade skin. Repeats pay ' + fmtN(VAULT / 4) + ' back.', VAULT, 'vault', () => buyExcl('vault', VAULT, 'vault')));
    body.appendChild(flatRow('👑', 'Royal Pack', 'One top-tier exclusive: Pharaoh, Unicorn, Inferno halo, Magma or Nebula skin. Repeats pay ' + fmtN(ROYAL / 4) + ' back.', ROYAL, 'royal', () => buyExcl('royal', ROYAL, 'royal')));
    $('boostWallet').innerHTML = '<span class="coin"></span>' + fmtN(coins) + ' coins';
  }
  $('upgBtn').onclick = () => { render(); openModal('boostModal'); };
  $('boostClose').onclick = closeModals;

  // ---------- Leaderboards window ----------
  const BOARDS = [
    { id: 'maxLen', name: 'Longest snake', fmt: v => v + ' segments' },
    { id: 'coinsMax', name: 'Most coins', fmt: v => fmtN(v) },
    { id: 'playSec', name: 'Longest playtime', fmt: v => { const h = Math.floor(v / 3600), m = Math.floor(v % 3600 / 60); return h ? h + 'h ' + m + 'm' : m + 'm ' + (v % 60) + 's'; } },
    { id: 'kills', name: 'Most kills', fmt: v => fmtN(v) },
    { id: 'bestScore', name: 'Best score', fmt: v => fmtN(v) },
    { id: 'wins', name: 'Most round wins', fmt: v => fmtN(v) },
  ];
  let cur = BOARDS[0].id;
  async function renderBoard() {
    const B = BOARDS.find(b => b.id === cur), tabs = $('lbTabs'), body = $('lbBody');
    tabs.textContent = '';
    BOARDS.forEach(b => { const t = document.createElement('button'); t.className = 'btn' + (b.id === cur ? ' on' : ''); t.textContent = b.name; t.onclick = () => { cur = b.id; renderBoard(); t.blur(); }; tabs.appendChild(t); });
    const st = window.Stats ? Stats.get() : {}, mine = st[cur] || 0;
    body.textContent = '';
    const me = document.createElement('div'); me.className = 'lbme'; me.textContent = 'Your record: ' + B.fmt(cur === 'coinsMax' ? Math.max(mine, coins) : mine); body.appendChild(me);
    const list = document.createElement('div'); list.className = 'lbrows'; body.appendChild(list);
    const note = t => { const n = document.createElement('div'); n.className = 'lbnote'; n.textContent = t; list.appendChild(n); };
    if (!sb) return note('Leaderboards need an online account setup.');
    note('Loading…');
    const r = await sb.rpc('leaderboard', { stat: cur });
    list.textContent = '';
    if (r.error) return note('The leaderboard is not switched on yet (the database update has not been applied).');
    if (!r.data || !r.data.length) return note('No scores yet. Log in and play to get on the board!');
    const my = localStorage.getItem('snakeUser');
    r.data.forEach((e, i) => {
      const d = document.createElement('div'); d.className = 'r' + (e.username === my ? ' me' : '') + (i < 3 ? ' top' : '');
      const a = document.createElement('span'); a.textContent = (i + 1) + '. ' + e.username; const v = document.createElement('span'); v.textContent = B.fmt(Number(e.value));
      d.append(a, v); list.appendChild(d);
    });
    if (!my) note('You are not logged in, so you are not on the board. Log in to appear here.');
  }
  $('lbBtn').onclick = () => { renderBoard(); openModal('lbModal'); };
  $('lbClose').onclick = closeModals;
})();
