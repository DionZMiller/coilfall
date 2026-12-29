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

  // ---------- one-off purchases ----------
  const CRATE = 5000, PACK = 2000;
  const packs = () => +localStorage.getItem('snakePacks') || 0;
  window.takePack = () => { const n = packs(); if (n > 0) { localStorage.setItem('snakePacks', String(n - 1)); return 2; } return 0; }; // 2 of each power-up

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
  const planFlat = price => { const n = Math.min(CAP, qty === 'max' ? Math.floor(coins / price) : Math.min(qty, Math.floor(coins / price))); return { n, total: price * n }; };
  function buyUp(id) {
    const p = planUp(id);
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    ups[id] = lv(id) + p.n; saveUps(); sfx('buy'); toast(UPS.find(u => u.id === id).name + ' +' + p.n + ' level' + (p.n > 1 ? 's' : '') + ' → ' + lv(id)); render();
  }
  function buyCrate() {
    const p = planFlat(CRATE);
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    const ids = Object.keys(HATS), tot = ids.reduce((n, h) => n + RAR[HATS[h].rarity].p, 0);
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
    const p = planFlat(PACK);
    if (!p.n || !spend(p.total)) { toast('Not enough coins'); sfx('poison'); return; }
    localStorage.setItem('snakePacks', String(packs() + p.n)); sfx('buy'); toast(p.n + ' starter pack' + (p.n > 1 ? 's' : '') + ' ready'); render();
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
  function render() {
    const body = $('boostBody'); body.textContent = '';
    const bar = document.createElement('div'); bar.className = 'qtybar';
    const lab = document.createElement('span'); lab.textContent = 'Buy:'; bar.appendChild(lab);
    [1, 10, 100, 'max'].forEach(q => { const b = document.createElement('button'); b.className = 'btn' + (qty === q ? ' on' : ''); b.textContent = q === 'max' ? 'Max' : 'x' + q; b.title = q === 'max' ? 'As many as you can afford' : 'Buy ' + q + ' at a time'; b.onclick = () => { qty = q; render(); b.blur(); }; bar.appendChild(b); });
    body.appendChild(bar);
    const h1 = document.createElement('h3'); h1.textContent = 'Permanent upgrades'; body.appendChild(h1);
    UPS.forEach(u => { const p = planUp(u.id); body.appendChild(row(u.icon, u.name + ' · Lv ' + lv(u.id) + '/' + MAXLV, u.desc, { n: p.n, total: p.total || cost(u.id), one: cost(u.id) }, () => buyUp(u.id), lv(u.id) >= MAXLV ? 'MAX' : '')); });
    const h2 = document.createElement('h3'); h2.textContent = 'Treats'; body.appendChild(h2);
    { const p = planFlat(CRATE); body.appendChild(row('📦', 'Hat Crate', 'A random hat, any rarity. Duplicates pay coins back.', { n: p.n, total: p.total || CRATE, one: CRATE }, buyCrate)); }
    { const p = planFlat(PACK); body.appendChild(row('🎁', 'Starter Pack', 'A solo game starts with 2 of every power-up, one pack per game. You hold ' + packs() + '.', { n: p.n, total: p.total || PACK, one: PACK }, buyPack)); }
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
