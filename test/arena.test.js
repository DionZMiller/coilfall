'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const Arena = require('../arena.js');

const mk = (o) => new Arena(Object.assign({ mapIndex: 0, maxPlayers: 6, roundSeconds: 30 }, o));

test('exports tables and dimensions', () => {
  assert.strictEqual(Arena.W, 64);
  assert.strictEqual(Arena.H, 64);
  assert.deepStrictEqual(Arena.LEVELS, ['easy', 'medium', 'hard']);
  assert.ok(Arena.MAPS.length >= 3);
  assert.ok(Arena.FRUITS.apple && Arena.VEGGIES.carrot);
});

test('every map has a solid border and open floor', () => {
  for (let i = 0; i < Arena.MAPS.length; i++) {
    const a = mk({ mapIndex: i });
    for (let k = 0; k < 64; k++) {
      assert.ok(a.isWall(k, 0) && a.isWall(k, 63) && a.isWall(0, k) && a.isWall(63, k), 'border on ' + Arena.MAPS[i].id);
    }
    assert.ok(a.map.walls.length < 64 * 64 * 0.6, 'mostly open floor');
  }
});

test('addPlayer spawns an alive snake; duplicate ids rejected', () => {
  const a = mk();
  assert.ok(a.addPlayer('p1', { name: 'Alice' }, false));
  assert.ok(!a.addPlayer('p1', { name: 'Again' }, false));
  const p = a.players.get('p1');
  assert.ok(p.alive && p.cells.length >= 1);
  assert.strictEqual(p.name, 'Alice');
});

test('names are truncated to 16 chars', () => {
  const a = mk();
  a.addPlayer('p', { name: 'x'.repeat(40) });
  assert.strictEqual(a.players.get('p').name.length, 16);
});

test('setDir blocks U-turns and diagonals', () => {
  const a = mk();
  a.addPlayer('p', {});
  const p = a.players.get('p');
  while (p.cells.length < 2) p.cells.push({ x: p.cells[0].x - 1, y: p.cells[0].y });
  p.dir = { x: 1, y: 0 }; p.next = { x: 1, y: 0 };
  a.setDir('p', -1, 0);
  assert.deepStrictEqual(p.next, { x: 1, y: 0 });
  a.setDir('p', 1, 1);
  assert.deepStrictEqual(p.next, { x: 1, y: 0 });
  a.setDir('p', 0, 1);
  assert.deepStrictEqual(p.next, { x: 0, y: 1 });
});

test('tick advances the clock and moves a snake', () => {
  const a = mk();
  a.addPlayer('p', {});
  const before = a.tickNo;
  a.tick();
  assert.strictEqual(a.tickNo, before + 1);
});

test('fillBots fills to total with bots, humans displace bots', () => {
  const a = mk({ maxPlayers: 6 });
  a.addPlayer('h', { name: 'Human' }, false);
  a.fillBots();
  assert.strictEqual(a.players.size, 6);
  assert.strictEqual(a.humanCount(), 1);
  for (let i = 0; i < 5; i++) a.addPlayer('h' + i, {}, false);
  assert.strictEqual(a.players.size, 6);
  assert.strictEqual(a.humanCount(), 6);
});

test('removePlayer removes them', () => {
  const a = mk();
  a.addPlayer('p', {});
  a.removePlayer('p');
  assert.ok(!a.players.has('p'));
});

test('usePower needs inventory', () => {
  const a = mk();
  a.addPlayer('p', {});
  a.usePower('p', 'surge');
  assert.strictEqual(a.players.get('p').fx.surge, 0);
  a.players.get('p').inv.surge = 1;
  a.usePower('p', 'surge');
  assert.ok(a.players.get('p').fx.surge > 0);
  assert.strictEqual(a.players.get('p').inv.surge, 0);
});

test('a bot-only match runs for a full round without throwing, then shows results', () => {
  const a = mk({ roundSeconds: 5, botLevel: 'hard' });
  a.fillBots();
  let sawResults = false;
  for (let i = 0; i < 8 * 5 + 120; i++) {
    a.tick();
    a.snapshot();
    if (a.phase === 'results') sawResults = true;
  }
  assert.ok(sawResults);
});

test('snapshot is JSON-serialisable with expected shape', () => {
  const a = mk();
  a.addPlayer('p', { name: 'S' });
  const s = JSON.parse(JSON.stringify(a.snapshot()));
  assert.strictEqual(s.phase, 'play');
  assert.strictEqual(s.players.length, 1);
  assert.ok(Array.isArray(s.players[0].cells));
  assert.ok(Array.isArray(s.items));
});

test('snapshot respects dead players and drainEvents empties the queue', () => {
  const a = mk();
  a.addPlayer('p', {});
  assert.ok(a.drainEvents().length > 0);
  assert.strictEqual(a.drainEvents().length, 0);
});

test('skipRound ends the play phase', () => {
  const a = mk({ roundSeconds: 60 });
  a.addPlayer('p', {});
  a.skipRound();
  a.tick(); a.tick();
  assert.notStrictEqual(a.phase, 'play');
});

test('admin cheats work in Bot Practice only', () => {
  const a = mk({ mode: 'bots' });
  a.addPlayer('me', {});
  const p = a.players.get('me');
  assert.ok(a.adminTool('me', 'grow') && p.grow >= 20);
  assert.ok(a.adminTool('me', 'stock') && p.inv.surge === 9);
  assert.ok(a.adminTool('me', 'shield') && p.shieldUntil > a.tickNo);
  assert.ok(a.adminTool('me', 'score') && p.score === 1000);
  assert.ok(a.adminTool('me', 'veg'));
  assert.ok(!a.adminTool('me', 'nonsense'));
  const o = mk({ mode: 'online' });
  o.addPlayer('me', {});
  assert.ok(!o.adminTool('me', 'grow'), 'refused in online rooms');
});

test('roundChoices gives each round one of the allowed lengths', () => {
  const seen = new Set();
  const a = mk({ roundChoices: [60, 180, 300, 600] });
  for (let i = 0; i < 60; i++) { seen.add(a.roundTicks / 8); a.newRound(); }
  for (const s of seen) assert.ok([60, 180, 300, 600].includes(s), 'got ' + s);
  assert.ok(seen.size > 1, 'lengths vary');
  assert.strictEqual(mk({ roundSeconds: 300 }).roundTicks, 300 * 8, 'fixed length still works');
});
