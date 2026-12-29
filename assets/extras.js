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
  function buyUp(id) {
    if (lv(id) >= MAXLV) return;
    if (!spend(cost(id))) { toast('Not enough coins'); sfx('poison'); return; }
    ups[id] = lv(id) + 1; saveUps(); sfx('buy'); toast(UPS.find(u => u.id === id).name + ' level ' + lv(id)); render();
  }
  function buyCrate() {
    if (!spend(CRATE)) { toast('Not enough coins'); sfx('poison'); return; }
    const ids = Object.keys(HATS), tot = ids.reduce((n, h) => n + RAR[HATS[h].rarity].p, 0);
    let r = Math.random() * tot, pick = ids[0];
    for (const h of ids) { r -= RAR[HATS[h].rarity].p; if (r <= 0) { pick = h; break; } }
    const had = ownedHats.includes(pick);
    if (had) { coins += HAT_COINS[HATS[pick].rarity] * 4; save(); $('coins').textContent = fmtN(coins); toast('Crate: a duplicate ' + HATS[pick].name + ' · ' + fmtN(HAT_COINS[HATS[pick].rarity] * 4) + ' coins back'); sfx('buy'); }
    else unlockHat(pick);
    render();
  }
  function buyPack() {
    if (!spend(PACK)) { toast('Not enough coins'); sfx('poison'); return; }
    localStorage.setItem('snakePacks', String(packs() + 1)); sfx('buy'); toast('Starter pack ready for your next solo game'); render();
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
    else { btn.innerHTML = '<span class="coin"></span>' + fmtN(price); btn.disabled = coins < price; btn.onclick = () => { onBuy(); btn.blur(); }; }
    d.append(t, btn); return d;
  }
  function render() {
    const body = $('boostBody'); body.textContent = '';
    const h1 = document.createElement('h3'); h1.textContent = 'Permanent upgrades'; body.appendChild(h1);
    UPS.forEach(u => body.appendChild(row(u.icon, u.name + ' · Lv ' + lv(u.id) + '/' + MAXLV, u.desc, cost(u.id), () => buyUp(u.id), lv(u.id) >= MAXLV ? 'MAX' : '')));
    const h2 = document.createElement('h3'); h2.textContent = 'Treats'; body.appendChild(h2);
    body.appendChild(row('📦', 'Hat Crate', 'A random hat, any rarity. Duplicates pay coins back.', CRATE, buyCrate));
    body.appendChild(row('🎁', 'Starter Pack', 'Next solo game starts with 2 of every power-up. You hold ' + packs() + '.', PACK, buyPack));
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
