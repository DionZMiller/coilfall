'use strict';
// Boots a copy of the server in a temp dir (so data/ stays clean) and exercises the HTTP API.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const SRC = path.join(__dirname, '..');
let proc, base, dir;

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coilfall-'));
  for (const f of ['server.js', 'arena.js', 'mp.js', 'index.html']) fs.copyFileSync(path.join(SRC, f), path.join(dir, f));
  fs.symlinkSync(path.join(SRC, 'node_modules'), path.join(dir, 'node_modules'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  base = 'http://127.0.0.1:' + port;
  proc = spawn(process.execPath, ['server.js'], { cwd: dir, env: Object.assign({}, process.env, { PORT: String(port) }), stdio: 'pipe' });
  await new Promise((res, rej) => {
    proc.stdout.on('data', d => { if (String(d).includes('listening')) res(); });
    proc.on('exit', c => rej(new Error('server exited ' + c)));
    setTimeout(() => rej(new Error('server start timeout')), 8000);
  });
});
after(async () => {
  if (proc) { const done = new Promise(r => proc.once('exit', r)); proc.kill(); await done; }
  if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

const call = async (method, p, body, token) => {
  const r = await fetch(base + p, {
    method, headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let j = null; try { j = await r.json(); } catch (e) { /* not json */ }
  return { status: r.status, body: j };
};

test('serves the game page', async () => {
  const r = await fetch(base + '/');
  assert.strictEqual(r.status, 200);
  assert.match(await r.text(), /<html/i);
});

test('unknown path is 404', async () => {
  assert.strictEqual((await fetch(base + '/nope-nope')).status, 404);
});

test('register, read and save data, log out', async () => {
  const reg = await call('POST', '/api/register', { username: 'tester', password: 'correct horse 1', data: { coins: 5 } });
  assert.strictEqual(reg.status, 200, JSON.stringify(reg.body));
  const token = reg.body.token;
  assert.ok(token);
  const got = await call('GET', '/api/data', undefined, token);
  assert.strictEqual(got.status, 200);
  const put = await call('PUT', '/api/data', { data: { coins: 9 } }, token);
  assert.strictEqual(put.status, 200);
  assert.strictEqual((await call('POST', '/api/logout', {}, token)).status, 200);
  assert.strictEqual((await call('GET', '/api/data', undefined, token)).status, 401);
});

test('login works with the right password and fails with the wrong one', async () => {
  await call('POST', '/api/register', { username: 'loginer', password: 'correct horse 1' });
  const ok = await call('POST', '/api/login', { username: 'loginer', password: 'correct horse 1' });
  assert.strictEqual(ok.status, 200);
  const bad = await call('POST', '/api/login', { username: 'loginer', password: 'wrong password' });
  assert.ok(bad.status === 401 || bad.status === 403, 'got ' + bad.status);
});

test('duplicate usernames are rejected', async () => {
  await call('POST', '/api/register', { username: 'dupe', password: 'correct horse 1' });
  const again = await call('POST', '/api/register', { username: 'dupe', password: 'correct horse 1' });
  assert.ok(again.status >= 400 && again.status < 500);
});

test('data endpoint requires auth; admin endpoints reject non-admins', async () => {
  assert.strictEqual((await call('GET', '/api/data')).status, 401);
  const reg = await call('POST', '/api/register', { username: 'plainuser', password: 'correct horse 1' });
  const r = await call('GET', '/api/admin/users', undefined, reg.body.token);
  assert.ok(r.status === 401 || r.status === 403, 'got ' + r.status);
});

test('oversized data is refused', async () => {
  const reg = await call('POST', '/api/register', { username: 'bigdata', password: 'correct horse 1' });
  const r = await call('PUT', '/api/data', { data: { blob: 'x'.repeat(70 * 1024) } }, reg.body.token);
  assert.strictEqual(r.status, 400);
});

test('chat messages are relayed to everyone in the room, trimmed and rate limited', async () => {
  const WebSocket = require('ws');
  const open = (name) => new Promise((res, rej) => {
    const ws = new WebSocket(base.replace('http', 'ws') + '/ws'); const got = [];
    ws.on('message', d => { try { got.push(JSON.parse(String(d))); } catch (e) { } });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'join', mode: 'online', name })));
    ws.on('error', rej);
    const t0 = Date.now();
    (function wait() { if (got.some(m => m.t === 'welcome')) return res({ ws, got }); if (Date.now() - t0 > 4000) return rej(new Error('no welcome')); setTimeout(wait, 20); })();
  });
  const a = await open('Alice'), b = await open('Bob');
  a.ws.send(JSON.stringify({ t: 'chat', text: '  hello   there  ' }));
  a.ws.send(JSON.stringify({ t: 'chat', text: 'spam right away' })); // inside the 700 ms window
  a.ws.send(JSON.stringify({ t: 'chat', text: '   ' })); // empty
  await new Promise(r => setTimeout(r, 400));
  const heard = b.got.filter(m => m.t === 'chat');
  assert.strictEqual(heard.length, 1, JSON.stringify(heard));
  assert.strictEqual(heard[0].text, 'hello   there');
  assert.strictEqual(heard[0].name, 'Alice');
  assert.ok(a.got.some(m => m.t === 'chat'), 'sender sees own message');
  a.ws.close(); b.ws.close();
});
