// Starts a real server with a throwaway database and talks to it. Run: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const net = require('node:net');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { WebSocket } = require('ws');

const PORT = 3999;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'messenger-'));
let server;

before(async () => {
  server = spawn(process.execPath, ['server.js'], {
    cwd: __dirname, env: { ...process.env, PORT, DB_PATH: path.join(dir, 'test.db') },
  });
  await new Promise((resolve) => server.stdout.once('data', resolve)); // it logs once it is up
});
after(async () => {
  server.kill();
  await new Promise((resolve) => server.once('exit', resolve)); // Windows cannot delete an open file
  fs.rmSync(dir, { recursive: true });
});

// Sends one message on a new connection and returns the first reply.
function ask(msg) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${PORT}`);
    ws.on('open', () => ws.send(JSON.stringify(msg)));
    ws.on('message', (data) => { resolve(JSON.parse(data)); ws.close(); });
    ws.on('error', reject);
  });
}

test('a malformed frame does not crash the server', async () => {
  const socket = net.connect(PORT, 'localhost');
  socket.on('error', () => {}); // the server may reset the connection, that is fine
  socket.write('GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n');
  await new Promise((resolve) => socket.once('data', resolve));
  socket.write(Buffer.from([0xff, 0xff, 0xff, 0xff]));
  await new Promise((resolve) => socket.once('close', resolve));
  assert.strictEqual((await ask({ type: 'register', username: 'maya', password: 'right' })).type, 'auth_ok');
});

test('login is blocked after 10 wrong passwords', async () => {
  const login = (password) => ask({ type: 'login', username: 'maya', password });
  for (let i = 0; i < 9; i++) assert.match((await login('wrong')).error, /Invalid/);
  assert.strictEqual((await login('right')).type, 'auth_ok', 'still allowed below the limit');
  assert.match((await login('wrong')).error, /Invalid/); // number 10
  assert.match((await login('right')).error, /Too many/, 'even the right password waits');
});
