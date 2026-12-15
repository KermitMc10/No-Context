const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { randomInt, randomUUID } = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, 'public');
app.get('/', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.use(express.static(publicDir));
app.get('/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

const rooms = new Map();
const { PROMPTS, ANSWERS } = require('./cards');

function shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function code() { const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join(''); } while (rooms.has(c)); return c; }
function cleanName(n) { return String(n || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18); }
function player(room, id) { return room?.players.find(p => p.id === id); }
function publicRoom(room) {
  const live = room.players.filter(p => p.connected);
  const submissions = room.submissions.length;
  return {
    code: room.code, hostId: room.hostId, phase: room.phase, settings: room.settings,
    players: live.map(p => ({ id: p.id, name: p.name, ready: p.ready, score: p.score, connected: p.connected })),
    judgeId: room.phase === 'lobby' ? null : room.players[room.judgeIndex]?.id,
    prompt: room.phase === 'lobby' ? null : room.prompt,
    round: room.round, totalRounds: room.settings.rounds,
    submitted: room.phase === 'answering' ? submissions : 0,
    eligible: room.phase === 'answering' ? Math.max(0, live.length - 1) : 0,
    answers: room.phase === 'judging' ? room.submissions.map(s => ({ id: s.id, text: s.text })) : [],
    winnerId: room.winnerId || null,
    winningAnswer: room.winningAnswer || null,
    winnerName: room.winnerId && room.phase === 'roundResult' ? player(room, room.winnerId)?.name : null,
    scores: [...room.players].filter(p => p.connected).sort((a,b) => b.score-a.score).map(p => ({ id: p.id, name: p.name, score: p.score })),
    readyCount: live.filter(p => p.ready).length,
    connectedCount: live.length
  };
}
function send(room) { io.to(room.code).emit('state', publicRoom(room)); }
function tell(socket, message) { socket.emit('notice', message); }
function findRoom(value) { return rooms.get(String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)); }
function privateState(room, id) {
  const p = player(room, id);
  return { playerId: id, hand: p?.hand || [], isJudge: room.phase !== 'lobby' && room.players[room.judgeIndex]?.id === id, submitted: room.submissions.some(s => s.playerId === id) };
}
function sync(room) {
  send(room);
  for (const p of room.players) if (p.socketId) io.to(p.socketId).emit('private', privateState(room, p.id));
}
function startRound(room, idx) {
  if (room.players.filter(p => p.connected).length < 3) { room.phase = 'lobby'; room.round = 0; sync(room); return; }
  const n = room.players.length; room.judgeIndex = ((idx % n) + n) % n;
  let tries = 0; while (!room.players[room.judgeIndex]?.connected && tries++ < n) room.judgeIndex = (room.judgeIndex + 1) % n;
  room.round++; room.phase = 'answering'; room.submissions = []; room.winnerId = null; room.winningAnswer = null;
  room.prompt = room.promptDeck.pop() || PROMPTS[randomInt(PROMPTS.length)];
  for (const p of room.players) if (p.connected && p.id !== room.players[room.judgeIndex].id && p.hand.length < 7) {
    while (p.hand.length < 7) p.hand.push(room.answerDeck.pop() || ANSWERS[randomInt(ANSWERS.length)]);
  }
  sync(room);
}
function allSubmitted(room) {
  const judge = room.players[room.judgeIndex];
  const eligible = room.players.filter(p => p.connected && p.id !== judge?.id);
  if (eligible.length && eligible.every(p => room.submissions.some(s => s.playerId === p.id))) { room.phase = 'judging'; sync(room); }
  else if (!eligible.length) { room.phase = 'judging'; sync(room); }
}
function advanceAfterResult(room) {
  if (room.round >= room.settings.rounds) { room.phase = 'finished'; sync(room); return; }
  let next = (room.judgeIndex + 1) % room.players.length, attempts = 0;
  while (!room.players[next]?.connected && attempts++ < room.players.length) next = (next + 1) % room.players.length;
  startRound(room, next);
}

io.on('connection', socket => {
  socket.on('createRoom', ({ name, rounds } = {}) => {
    name = cleanName(name); if (!name) return tell(socket, 'Add a display name first.');
    const c = code(), id = randomUUID();
    const room = { code: c, hostId: id, players: [{ id, name, socketId: socket.id, connected: true, ready: true, score: 0, hand: [] }], phase: 'lobby', settings: { rounds: Math.max(3, Math.min(12, Number(rounds) || 6)) }, round: 0, judgeIndex: 0, submissions: [], prompt: null, promptDeck: shuffle(PROMPTS), answerDeck: shuffle(ANSWERS), winnerId: null, winningAnswer: null };
    rooms.set(c, room); socket.join(c); socket.data.code = c; socket.data.playerId = id; socket.emit('entered', { code: c, playerId: id }); sync(room);
  });
  socket.on('joinRoom', ({ name, code: roomCode } = {}) => {
    name = cleanName(name); const room = findRoom(roomCode);
    if (!name) return tell(socket, 'Add a display name first.');
    if (!room) return tell(socket, 'That room code didn’t work. Check it and try again.');
    if (room.phase !== 'lobby') return tell(socket, 'This game has already started. Ask the host for the next round.');
    if (room.players.filter(p => p.connected).length >= 10) return tell(socket, 'This party is full (10 players).');
    const id = randomUUID(); room.players.push({ id, name, socketId: socket.id, connected: true, ready: false, score: 0, hand: [] });
    socket.join(room.code); socket.data.code = room.code; socket.data.playerId = id; socket.emit('entered', { code: room.code, playerId: id }); sync(room);
  });
  socket.on('reconnectRoom', ({ code: roomCode, playerId } = {}) => {
    const room = findRoom(roomCode), p = player(room, playerId);
    if (!room || !p) return tell(socket, 'That game session has expired. Create or join a party.');
    if (p.socketId) { const previous = io.sockets.sockets.get(p.socketId); previous?.disconnect(true); }
    p.socketId = socket.id; p.connected = true; socket.data.code = room.code; socket.data.playerId = p.id; socket.join(room.code); socket.emit('entered', { code: room.code, playerId: p.id, resumed: true }); sync(room);
    if (room.phase === 'answering' && room.players[room.judgeIndex]?.id === p.id) {
      if (room.submissions.length) {
        const chosen = room.submissions[randomInt(room.submissions.length)]; room.winnerId = chosen.playerId; room.winningAnswer = chosen.text;
        const w = player(room, chosen.playerId); if (w) w.score++;
        room.phase = room.round >= room.settings.rounds ? 'finished' : 'roundResult'; sync(room); return;
      }
      const next = (room.judgeIndex + 1) % room.players.length; room.round--; startRound(room, next); return;
    }
    if (room.phase === 'answering') allSubmitted(room);
  });
  socket.on('ready', () => { const room = findRoom(socket.data.code), p = player(room, socket.data.playerId); if (!room || room.phase !== 'lobby' || !p) return; p.ready = !p.ready; sync(room); });
  socket.on('settings', ({ rounds } = {}) => { const room = findRoom(socket.data.code); if (!room || room.phase !== 'lobby' || room.hostId !== socket.data.playerId) return; room.settings.rounds = Math.max(3, Math.min(12, Number(rounds) || 6)); sync(room); });
  socket.on('startGame', () => {
    const room = findRoom(socket.data.code), id = socket.data.playerId;
    if (!room || room.hostId !== id || room.phase !== 'lobby') return;
    const live = room.players.filter(p => p.connected);
    if (live.length < 3) return tell(socket, 'Invite at least two friends. The judge needs a few suspects.');
    if (live.some(p => !p.ready)) return tell(socket, 'Everyone needs to be ready before the game starts.');
    room.players = live; room.promptDeck = shuffle(PROMPTS); room.answerDeck = shuffle(ANSWERS);
    for (const p of room.players) { p.score = 0; p.hand = []; p.ready = true; }
    room.round = 0; startRound(room, 0);
  });
  socket.on('submit', ({ cardIndex } = {}) => {
    const room = findRoom(socket.data.code), id = socket.data.playerId, p = player(room, id);
    if (!room || room.phase !== 'answering' || !p || !p.connected || room.players[room.judgeIndex]?.id === id) return;
    if (room.submissions.some(s => s.playerId === id)) return;
    const index = Number(cardIndex); if (!Number.isInteger(index) || index < 0 || index >= p.hand.length) return;
    const text = p.hand.splice(index, 1)[0]; room.submissions.push({ id: randomUUID(), playerId: id, text });
    p.hand.push(room.answerDeck.pop() || ANSWERS[randomInt(ANSWERS.length)]); sync(room); allSubmitted(room);
  });
  socket.on('judge', ({ answerId } = {}) => {
    const room = findRoom(socket.data.code), id = socket.data.playerId;
    if (!room || room.phase !== 'judging' || room.players[room.judgeIndex]?.id !== id) return;
    const chosen = room.submissions.find(s => s.id === answerId); if (!chosen) return;
    room.winnerId = chosen.playerId; room.winningAnswer = chosen.text;
    const winner = player(room, chosen.playerId); if (winner) winner.score++;
    room.phase = room.round >= room.settings.rounds ? 'finished' : 'roundResult'; sync(room);
  });
  socket.on('nextRound', () => { const room = findRoom(socket.data.code); if (!room || room.phase !== 'roundResult' || room.players[room.judgeIndex]?.id !== socket.data.playerId) return; advanceAfterResult(room); });
  socket.on('restart', () => {
    const room = findRoom(socket.data.code); if (!room || room.phase !== 'finished' || room.hostId !== socket.data.playerId) return;
    room.round = 0; room.players = room.players.filter(p => p.connected); room.players.forEach(p => { p.score = 0; p.hand = []; p.ready = p.id === room.hostId; });
    room.phase = 'lobby'; room.submissions = []; room.prompt = null; sync(room);
  });
  socket.on('leave', () => socket.disconnect(true));
  socket.on('disconnect', () => {
    const room = findRoom(socket.data.code); if (!room) return;
    const p = player(room, socket.data.playerId); if (!p || p.socketId !== socket.id) return;
    p.connected = false; p.socketId = null;
    if (room.hostId === p.id) { const successor = room.players.find(x => x.connected); if (successor) room.hostId = successor.id; }
    if (room.phase === 'answering') allSubmitted(room);
    else if (room.phase === 'judging' && room.players[room.judgeIndex]?.id === p.id) {
      if (room.submissions.length) { const chosen = room.submissions[randomInt(room.submissions.length)]; room.winnerId = chosen.playerId; room.winningAnswer = chosen.text; const w = player(room, chosen.playerId); if (w) w.score++; room.phase = room.round >= room.settings.rounds ? 'finished' : 'roundResult'; }
      else { advanceAfterResult(room); return; }
    } else if (room.phase === 'roundResult' && room.players[room.judgeIndex]?.id === p.id) { advanceAfterResult(room); return; }
    if (!room.players.some(x => x.connected)) { setTimeout(() => { if (!room.players.some(x => x.connected)) rooms.delete(room.code); }, 120000); }
    else sync(room);
  });
  socket.on('identify', ({ code: roomCode, playerId } = {}) => { socket.data.code = String(roomCode || '').toUpperCase(); socket.data.playerId = playerId; });
});

// Accept identity before all game events, including events sent immediately after connection.
io.use((socket, next) => { socket.onAny((event, data) => { if (event === 'identify') { socket.data.code = String(data?.code || '').toUpperCase(); socket.data.playerId = data?.playerId; } }); next(); });

server.listen(PORT, '0.0.0.0', () => console.log(`No Context is dealing at http://localhost:${PORT}`));
