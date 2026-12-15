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
const PROMPTS = [
  { kind: 'PUBLIC STATEMENT', text: 'The mayor’s apology would have gone better if it hadn’t mentioned ____.' },
  { kind: 'OFFICE MEMO', text: 'Per my last email, the new team-building exercise is ____.' },
  { kind: 'BREAKING NEWS', text: 'Local man finally achieves his dream of being remembered for ____.' },
  { kind: 'FINE PRINT', text: 'This product is not responsible for ____.' },
  { kind: 'DINNER PARTY', text: 'The vibe changed the second somebody brought up ____.' },
  { kind: 'HISTORIC FIRST', text: 'And that’s how the museum acquired its newest exhibit: ____.' },
  { kind: 'NEW POLICY', text: 'Starting Monday, all meetings will be replaced with ____.' },
  { kind: 'FAMILY LEGACY', text: 'Grandma left everyone an inheritance, except for the cousin who got ____.' },
  { kind: 'SMALL PRINT', text: 'The hotel advertises a complimentary breakfast and, apparently, ____.' },
  { kind: 'PUBLIC SERVICE', text: 'If you see something, say something. Especially if it’s ____.' },
  { kind: 'BAD SIGN', text: 'You know the restaurant is in trouble when the specials board says ____.' },
  { kind: 'THE ANNOUNCEMENT', text: 'We regret to inform you the company retreat has been moved to ____.' },
  { kind: 'NEW TRADITION', text: 'This year, we’re celebrating the holidays with ____.' },
  { kind: 'HEALTH & SAFETY', text: 'For your safety, please keep ____ inside the vehicle at all times.' },
  { kind: 'ARTISTIC VISION', text: 'The director describes the film as “a meditation on ____.”' },
  { kind: 'THE CONTRACT', text: 'By signing, you agree to waive your right to complain about ____.' },
  { kind: 'LATE NIGHT', text: 'The weirdest thing in the host’s desk drawer was ____.' },
  { kind: 'WEDDING VOW', text: 'I promise to love you, honor you, and never again bring ____ to brunch.' },
  { kind: 'LOCAL LEGEND', text: 'The town’s most suspicious landmark is ____.' },
  { kind: 'NEW APP', text: 'Finally, an app that helps you spend less time worrying about ____.' },
  { kind: 'WEATHER ALERT', text: 'Residents are advised to stay indoors until ____ passes.' },
  { kind: 'REBRAND', text: 'The prison has changed its name to “____ & Spa.”' },
  { kind: 'THE DEBATE', text: 'Experts remain divided on the long-term effects of ____.' },
  { kind: 'UNWELCOME GIFT', text: 'Nothing says “I barely know you” like ____.' },
  { kind: 'ON THE RECORD', text: 'The court reporter paused briefly after the witness described ____.' },
  { kind: 'OFFICE CULTURE', text: 'Our values are curiosity, accountability, and ____.' },
  { kind: 'SUNDAY BEST', text: 'The sermon took an unexpected turn when the pastor brought up ____.' },
  { kind: 'EXIT INTERVIEW', text: 'I’m leaving this job to pursue my true passion: ____.' },
  { kind: 'CULTURAL MOMENT', text: 'By next week, everyone will be pretending they understand ____.' },
  { kind: 'THE WELCOME PACK', text: 'New neighbors receive a casserole and a small warning about ____.' },
  { kind: 'MISSING ITEM', text: 'Last seen near the coat check: ____.' },
  { kind: 'GALA AUCTION', text: 'Going once, going twice, finally gone: a deeply haunted ____.' },
  { kind: 'NEW CURRENCY', text: 'The economy has collapsed, and the new standard is ____.' },
  { kind: 'RESTAURANT REVIEW', text: 'Five stars for the food, one star for the table next to ____.' },
  { kind: 'MORNING SHOW', text: 'Today we learn how to make your own ____ at home.' },
  { kind: 'SINCERE APOLOGY', text: 'I’m sorry you felt that way about ____.' },
  { kind: 'THE BIG REVEAL', text: 'After three seasons, the mystery guest was ____ all along.' },
  { kind: 'NEIGHBORHOOD WATCH', text: 'Please report any unusual activity involving ____.' },
  { kind: 'IN MEMORIAM', text: 'They were taken from us too soon by ____.' },
  { kind: 'FINE DINING', text: 'The chef’s tasting menu concludes with a delicate mousse of ____.' }
];
const ANSWERS = [
  'A very confident raccoon with a clipboard', 'The world’s least convincing apology tour', 'A haunted air fryer that only makes toast',
  'Three raccoons in a trench coat, unionized', 'An aggressively normal amount of soup', 'A LinkedIn post about a minor inconvenience',
  'My emotional support spreadsheet', 'A suspiciously specific boat shoe', 'The mayor’s extremely online nephew', 'A tiny ceremonial sword',
  'A dad who just discovered voice notes', 'A pie with unresolved boundary issues', 'The world’s saddest marching band',
  'A papier-mâché horse with legal counsel', 'A deeply unhelpful oracle', 'The phrase “per my last email” in 72-point type',
  'A coupon for one free awkward silence', 'A very damp magician', 'A regional sales manager named Keith', 'The ghost of a fax machine',
  'A motivational poster about consequences', 'Someone clapping when the plane lands', 'An extremely niche grudge',
  'A suspiciously warm coat pocket', 'The world’s slowest getaway car', 'A gallon of artisanal ranch dressing',
  'A TED Talk with no discernible point', 'A ceremonial folding chair', 'An improv troupe that only does tax law',
  'A voicemail that starts with “quick question”', 'A very handsome but unreliable pigeon', 'The emotional baggage carousel',
  'A candle called “Wet Basement”', 'An intern with access to the fog machine', 'A meeting that should have been an email',
  'The phrase “we’re a family here”', 'A lobster wearing reading glasses', 'A briefcase full of unsorted buttons',
  'A luxury bunker with shared bathrooms', 'A haunted Roomba with unfinished business', 'A man who says “actually” before every sentence',
  'A suspiciously elaborate charcuterie board', 'An unlicensed puppet therapist', 'The town’s third-best Elvis impersonator',
  'A tasteful amount of public chaos', 'An apology written by committee', 'The world’s most passive-aggressive fruit basket',
  'A medium-sized personal crisis', 'The ghost of a group chat', 'A tiny hat with enormous consequences',
  'A yacht named “Fiscal Responsibility”', 'A goose with diplomatic immunity', 'The last clean spoon',
  'An escape room designed by your landlord', 'A very expensive bowl of beige', 'A motivational water bottle with secrets',
  'The office printer, finally getting revenge', 'A deeply cursed charcuterie knife', 'The neighborhood’s loudest leaf blower',
  'An aggressively supportive aunt', 'A taxidermy owl with a podcast', 'A minor celebrity’s publicist',
  'A sensible cardigan full of secrets', 'The phrase “for exposure”', 'An unmarked jar labeled “probably fine”',
  'The world’s smallest marching order', 'A horse with an extremely good lawyer', 'An emotional support foghorn',
  'An entire lasagna served in a briefcase', 'A cursed tote bag from a conference', 'The hot new trend of sitting quietly',
  'A slightly threatening charcuterie board', 'A very tired escape goat', 'A secret second lasagna',
  'An HR-approved séance', 'The family group chat, in physical form', 'A gentleman caller with no indoor voice',
  'The last shred of plausible deniability', 'A deeply unserious investigation', 'An emergency backup mustache',
  'A tiny ceremonial gavel', 'A suspicious amount of glitter', 'The world’s most polite mutiny',
  'A magic trick involving several receipts', 'A wheelie bin full of unresolved feelings', 'A karaoke machine set to “lawsuit”',
  'An extremely public private matter', 'A goose wearing a tiny necktie', 'The concept of a tasteful little treat',
  'A haunted bed-and-breakfast with no breakfast', 'A commemorative mug from a preventable disaster',
  'A full orchestra playing elevator music', 'The world’s least mysterious mystery meat', 'A farewell cake with the wrong name',
  'A very judgmental houseplant', 'A confident guess from an unqualified expert', 'A 400-page terms-of-service novella',
  'A pair of binoculars pointed at the wrong house', 'An extremely official-looking sticker', 'The final boss of small talk',
  'A folding table with a mysterious wobble', 'A sandwich that knows too much', 'A low-stakes scandal with excellent snacks',
  'A secret passage that leads to a supply closet', 'A full-size cardboard cutout of the landlord', 'The vibe of a microwave at 2 a.m.',
  'A slightly damp envelope marked “important-ish”', 'A celebrity chef’s emotional support whisk', 'An ill-advised branding exercise',
  'A parade float shaped like a tax audit', 'The soft launch of a hard problem', 'An overly specific scented candle',
  'A suspiciously charismatic substitute teacher', 'A suitcase full of novelty mustaches', 'A public apology with jazz hands',
  'The world’s most niche whistleblower', 'A very small but confident parade', 'A haunted deli counter',
  'A self-help book written by a house cat', 'An empty envelope with great posture', 'The last person who read the instructions',
  'A buffet with a strict no-eye-contact policy', 'An extremely low-stakes cover-up', 'A solemn oath to never use reply-all',
  'A jar of pickles with a compelling backstory', 'A personal brand built around being late', 'A houseplant that knows where the bodies are buried',
  'The world’s politest heckler', 'A suspiciously enthusiastic crossing guard', 'A clown car with excellent credit',
  'An unconvincing disguise made from local produce', 'The emotional support casserole', 'A committee of one very loud person',
  'A ceremonial apology onion', 'A parking ticket from the future', 'A shared calendar invite titled “uh oh”',
  'The forbidden cheese drawer', 'An unsettlingly calm escape plan', 'A perfectly legal amount of nonsense',
  'The secret menu item called “accountability”', 'A haunted open-plan office', 'The local cryptid’s book club',
  'A tote bag full of artisanal gravel', 'An accordion solo during a fire drill', 'A very important sock',
  'The unofficial mascot of poor choices', 'A damp handshake from the past', 'The ghost of customer service',
  'A surprise inspection by the fun police', 'A tasteful amount of ominous fog', 'An elaborate lie about the lasagna',
  'A medium-sized boat named Big Feelings', 'The world’s least reassuring certificate', 'A well-meaning but cursed casserole',
  'A publicist for a sentient traffic cone', 'The world’s most dramatic paper cut', 'A small claims court for hurt feelings',
  'A surprise visit from the bread inspector', 'A tiny courtroom staffed by squirrels', 'The hotel’s “haunted-ish” wing',
  'A villain origin story about a broken stapler', 'A marching band made entirely of landlords', 'A very sincere fake mustache',
  'A collectible spoon with a dark past', 'The phrase “let’s circle back” carved into stone', 'A gender-neutral restroom haunted by one polite ghost',
  'An elaborate charcuterie apology', 'A backup plan involving a canoe', 'A suspiciously ornate paperclip',
  'A slow clap from a very small audience', 'The world’s first emotional support traffic cone', 'A hot tub full of lukewarm ambition'
];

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
