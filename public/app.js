(() => {
  const app = document.getElementById('app');
  const toast = document.getElementById('toast');
  const socket = io();
  let state = null;
  let privateState = { hand: [], submitted: false, isJudge: false };
  let screen = 'home';
  let name = '';
  let code = '';
  let rounds = 6;
  let selected = null;
  const STORE = 'lastCallPlayer';
  let saved = (() => { try { return JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch { return null; } })();
  let audioOn = false;

  function beep(freq = 660) {
    if (!audioOn) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = .045;
      osc.connect(gain); gain.connect(ctx.destination); osc.start();
      gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .13);
      osc.stop(ctx.currentTime + .14);
    } catch {}
  }

  document.getElementById('sound-toggle').onclick = e => {
    audioOn = !audioOn;
    e.currentTarget.textContent = audioOn ? 'SOUND ON' : 'SOUND OFF';
    beep(740);
  };
  document.getElementById('brand').onclick = e => { e.preventDefault(); if (!state) renderHome(); };

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function toastMsg(message, error = false) {
    toast.textContent = message;
    toast.className = `toast show${error ? ' error' : ''}`;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.className = 'toast'; }, 2800);
  }
  function emit(event, data) {
    if (state?.code && saved?.playerId) socket.emit('identify', { code: state.code, playerId: saved.playerId });
    socket.emit(event, data);
  }
  function remember(info) { sessionStorage.setItem(STORE, JSON.stringify(info)); }

  socket.on('connect', () => {
    if (saved?.code && saved?.playerId) {
      socket.emit('identify', saved);
      socket.emit('reconnectRoom', saved);
    }
  });
  socket.on('entered', info => {
    saved = { code: info.code, playerId: info.playerId };
    remember(saved);
    screen = 'game';
    selected = null;
  });
  socket.on('state', next => {
    const previousPhase = state?.phase;
    const previousRound = state?.round;
    state = next;
    screen = 'game';
    if (next.phase === 'roundResult' && previousPhase !== 'roundResult') { beep(790); confetti(); }
    if (next.round !== previousRound) selected = null;
    render();
  });
  socket.on('private', data => { privateState = data; render(); });
  socket.on('notice', message => toastMsg(message, true));
  socket.on('disconnect', () => { if (state) toastMsg('Connection lost. Reconnecting…', true); });

  function renderHome() {
    state = null;
    screen = 'home';
    app.innerHTML = `
      <section class="home-stage">
        <div class="home-left">
          <div class="home-brandline"><span class="brand-stamp">NC</span><span>THE FRIENDS-ONLY CARD GAME</span></div>
          <h1 class="home-title">NO<br><em>CONTEXT</em></h1>
          <p class="home-tagline">Thirty questions. Fifty answers. One friend who should not be allowed to explain themselves.</p>
          <div class="table-display" aria-label="Printed question and answer cards">
            <div class="table-label"><span>ON THE TABLE</span><span>01 / 02</span></div>
            <article class="table-question"><span>QUESTION CARD</span><p>The worst possible birthday present is <b>______.</b></p><small>READ IT ALOUD. REGRET IT IMMEDIATELY.</small></article>
            <div class="table-answer-stack"><article class="table-answer back"><span>ANSWER CARD</span><p>A divorced magician</p></article><article class="table-answer front"><span>ANSWER CARD</span><p>A suspiciously warm hot dog</p></article></div>
          </div>
          <div class="how-to-play"><span>JUDGE</span><i></i><span>PLAY A CARD</span><i></i><span>BLAME YOUR FRIENDS</span></div>
        </div>
        <section class="start-panel" aria-label="Create or join a game">
          <div class="start-panel-top"><span class="panel-kicker">PULL UP A CHAIR</span><span class="players-note">3—10 PLAYERS</span></div>
          <label class="form-label" for="start-name">PLAYER NAME</label>
          <input id="start-name" class="field" maxlength="18" placeholder="The name your friends use" value="${esc(name)}" autocomplete="nickname">
          <div class="form-label rounds-title">HOW LONG ARE WE STAYING?</div>
          <div class="round-picks" role="group" aria-label="Number of rounds">${[3, 6, 9, 12].map(n => `<button class="round-pick${rounds === n ? ' active' : ''}" data-round="${n}" aria-pressed="${rounds === n}">${n}</button>`).join('')}</div>
          <button class="button play-button" id="play">PLAY <span>MAKE A ROOM</span></button>
          <div class="join-divider"><span>OR JOIN YOUR FRIEND</span></div>
          <label class="form-label" for="room-code">ROOM CODE</label>
          <div class="join-row"><input id="room-code" class="field code" maxlength="5" placeholder="ABCDE" autocapitalize="characters" autocomplete="off" spellcheck="false"><button class="button join-button" id="join">JOIN</button></div>
          <p class="privacy-note">PRIVATE ROOMS. QUESTIONABLE JUDGMENT.</p>
        </section>
      </section>`;

    const nameInput = document.getElementById('start-name');
    const codeInput = document.getElementById('room-code');
    const revealKeyboard = input => input?.addEventListener('focus', () => setTimeout(() => input.scrollIntoView({ block: 'center', behavior: 'smooth' }), 220));
    revealKeyboard(nameInput); revealKeyboard(codeInput);
    document.querySelectorAll('.round-pick').forEach(button => button.onclick = () => {
      rounds = Number(button.dataset.round);
      document.querySelectorAll('.round-pick').forEach(option => {
        const active = option === button;
        option.classList.toggle('active', active);
        option.setAttribute('aria-pressed', String(active));
      });
    });
    document.getElementById('play').onclick = () => {
      name = nameInput.value.trim();
      if (!name) return toastMsg('Add your name before you deal.', true);
      socket.emit('createRoom', { name, rounds });
    };
    codeInput.oninput = () => { codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); };
    document.getElementById('join').onclick = () => {
      name = nameInput.value.trim();
      code = codeInput.value;
      if (!name) return toastMsg('Add your name before you join.', true);
      if (code.length !== 5) return toastMsg('Room codes are five characters.', true);
      socket.emit('joinRoom', { name, code });
    };
    nameInput.onkeydown = e => { if (e.key === 'Enter') document.getElementById('play').click(); };
    codeInput.onkeydown = e => { if (e.key === 'Enter') document.getElementById('join').click(); };
  }

  function render() {
    if (!state) return;
    if (state.phase === 'lobby') renderLobby();
    else if (state.phase === 'finished') renderFinished();
    else renderGame();
  }

  function renderLobby() {
    const me = state.players.find(p => p.id === saved?.playerId);
    const host = me?.id === state.hostId;
    const readyAll = state.players.length >= 3 && state.players.every(p => p.ready);
    app.innerHTML = `
      <section class="lobby-screen">
        <header class="screen-heading"><div><span class="eyebrow">THE TABLE IS OPEN</span><h1>Waiting room</h1></div><div class="room-code"><span class="label">ROOM CODE</span><strong>${esc(state.code)}</strong><button class="button copy-button" id="copy">COPY</button></div></header>
        <div class="lobby-layout"><section class="roster-panel"><div class="section-cap"><span>AT THE TABLE</span><span>${state.connectedCount} / 10</span></div>
          <div class="player-list">${state.players.map((p, i) => `<div class="player-row"><span class="seat-number">${String(i + 1).padStart(2, '0')}</span><span class="avatar">${esc(p.name.slice(0, 2).toUpperCase())}</span><span class="player-name">${esc(p.name)}${p.id === me?.id ? ' <small>(YOU)</small>' : ''}</span>${p.id === state.hostId ? '<span class="host-tag">HOST</span>' : ''}<span class="ready-tag${p.ready ? ' yes' : ''}">${p.ready ? 'READY' : 'GETTING A DRINK'}</span></div>`).join('')}</div>
          ${state.players.length < 3 ? '<div class="invite-note">NEED TWO MORE PEOPLE WITH QUESTIONABLE TASTE.</div>' : '<div class="invite-note">SEND THE CODE. DENY EVERYTHING LATER.</div>'}
        </section><aside class="host-panel"><div class="section-cap">HOUSE RULES</div><p>One judge sits out. Everyone else plays one card. The judge picks a favorite. No appeals. Probably.</p>
          ${host ? `<label class="form-label" for="round-setting">ROUNDS</label><select id="round-setting" class="round-select">${[3, 6, 9, 12].map(n => `<option value="${n}"${n === state.settings.rounds ? ' selected' : ''}>${n} rounds</option>`).join('')}</select>` : `<p class="host-note">HOST: <b>${esc(state.players.find(p => p.id === state.hostId)?.name || 'friend')}</b></p>`}
          <button class="button ready-button" id="ready">${me?.ready ? 'I NEED A MINUTE' : 'I’M IN'}</button>${host ? `<button class="button play-button start-game-button" id="start" ${!readyAll ? 'disabled' : ''}>DEAL THE CARDS</button>` : ''}
          <p class="lobby-hint">${host ? (readyAll ? 'EVERYONE’S HERE. DEAL WHEN READY.' : 'THREE PLAYERS. ALL READY.') : 'THE HOST WILL DEAL WHEN THE TABLE IS READY.'}</p><button class="back-link leave-link" id="leave">LEAVE THE TABLE</button>
        </aside></div>
      </section>`;
    document.getElementById('copy').onclick = async () => {
      try { await navigator.clipboard.writeText(state.code); toastMsg('Code copied. Recruit your co-conspirators.'); }
      catch { toastMsg(`Room code: ${state.code}`); }
    };
    document.getElementById('ready').onclick = () => emit('ready');
    if (host) {
      document.getElementById('start').onclick = () => emit('startGame');
      document.getElementById('round-setting').onchange = e => emit('settings', { rounds: e.target.value });
    }
    document.getElementById('leave').onclick = leave;
  }

  function renderGame() {
    const me = state.players.find(p => p.id === saved?.playerId);
    const judge = me?.id === state.judgeId;
    const order = [...state.scores].sort((a, b) => b.score - a.score);
    const status = state.phase === 'answering' ? `${state.submitted} / ${state.eligible} CARDS IN` : state.phase === 'judging' ? 'PICK A WINNER' : `ROUND ${state.round} COMPLETE`;
    const gameTop = `<header class="game-header"><div class="round-label"><span>ROUND</span><b>${state.round}</b><i>/</i>${state.totalRounds}<small>${status}</small></div><div class="score-strip">${order.map(p => `<span class="score-chip${p.id === me?.id ? ' me' : ''}">${esc(p.name)} <b>${p.score}</b></span>`).join('')}</div></header>`;

    if (state.phase === 'roundResult') {
      app.innerHTML = `<section class="game-screen">${gameTop}<div class="result-banner"><div class="result-kicker">ROUND ${state.round} · THE TABLE HAS DECIDED</div><h2>${esc(state.winnerName || 'A friend')} gets the point.</h2><div class="winning-card"><span>THE WINNING ANSWER</span><p>${esc(state.winningAnswer)}</p></div><p class="judge-line">JUDGE: ${esc(state.players.find(p => p.id === state.judgeId)?.name || 'your friend')}</p>${judge ? '<button id="next" class="button play-button next-button">NEXT ROUND</button>' : '<p class="waiting-call">JUDGE IS DEALING THE NEXT HAND…</p>'}</div><article class="prompt-card result-prompt"><span class="card-type">QUESTION CARD · ROUND ${state.round}</span><p>${esc(state.prompt.text).replace(/_{4,}/g, match => `<b>${match}</b>`)}</p></article></section>`;
      document.getElementById('next')?.addEventListener('click', () => emit('nextRound'));
      return;
    }

    const prompt = `<article class="prompt-card"><span class="card-type">QUESTION CARD · ${esc(state.prompt.kind)}</span><p>${esc(state.prompt.text).replace(/_{4,}/g, match => `<b>${match}</b>`)}</p><small>NO CONTEXT · TABLE COPY · ROUND ${state.round}</small></article>`;
    const roster = `<aside class="game-status"><div class="judge-note">${judge ? 'YOU ARE JUDGING THIS ROUND' : `JUDGE: ${esc(state.players.find(p => p.id === state.judgeId)?.name || '—')}`}</div><p>${judge ? 'Read the answers. Pick the one you can defend.' : 'Play your card face down. Your friends will accuse you anyway.'}</p><div class="status-list">${state.players.filter(p => p.id !== state.judgeId).map(p => `<div class="status-row"><span>${p.id === me?.id ? 'You' : esc(p.name)}</span><span>${p.id === me?.id && privateState.submitted ? 'IN' : 'THINKING'}</span></div>`).join('')}</div></aside>`;
    let lower = '';
    if (state.phase === 'answering' && !judge) {
      lower = privateState.submitted ? `<div class="waiting-box"><span class="waiting-pin"></span>YOUR CARD IS IN. THE TABLE IS DECIDING. <b>${state.submitted}/${state.eligible}</b></div>` : `<section class="hand-area"><div class="hand-heading"><div><span class="eyebrow">YOUR HAND</span><h2>Pick your answer.</h2></div><span class="hand-count">7 CARDS</span></div><div class="hand">${privateState.hand.map((card, i) => `<button class="answer-card${selected === i ? ' selected' : ''}" data-card="${i}" aria-pressed="${selected === i}" aria-label="Choose answer: ${esc(card)}"><span class="answer-id">ANSWER · ${String(i + 1).padStart(2, '0')}</span><span class="card-text">${esc(card)}</span><span class="card-foot">NO CONTEXT</span></button>`).join('')}</div><div class="hand-actions"><span class="small-note">YOUR NAME STAYS HIDDEN UNTIL THE POINT.</span><button id="submit" class="button play-button" ${selected === null ? 'disabled' : ''}>PLAY CARD</button></div></section>`;
    } else if (state.phase === 'answering' && judge) {
      lower = `<div class="waiting-box judge-wait"><span class="waiting-pin"></span>YOU’RE THE JUDGE. LET THE OTHERS MAKE THEIR CASE.<b>${state.submitted}/${state.eligible}</b></div>`;
    } else if (state.phase === 'judging') {
      lower = judge ? `<section class="vote-area"><div class="hand-heading"><div><span class="eyebrow">THE SUBMISSIONS</span><h2>Choose the answer.</h2></div><span class="hand-count">ANONYMOUS</span></div><div class="judge-answers">${state.answers.map((answer, i) => `<button class="judge-card" data-answer="${esc(answer.id)}"><span class="answer-id">TABLE PICK · ${String(i + 1).padStart(2, '0')}</span><p>${esc(answer.text)}</p><span class="card-foot">CAST YOUR VOTE</span></button>`).join('')}</div></section>` : `<div class="waiting-box"><span class="waiting-pin"></span>JUDGE IS READING THE SUBMISSIONS. PRACTICE YOUR INNOCENT FACE.</div>`;
    }

    app.innerHTML = `<section class="game-screen">${gameTop}<div class="game-body"><div class="game-lead">${prompt}${roster}</div>${lower}</div><button class="back-link leave-game" id="leave">LEAVE GAME</button></section>`;
    document.querySelectorAll('.answer-card').forEach(button => button.onclick = () => {
      selected = Number(button.dataset.card);
      document.querySelectorAll('.answer-card').forEach(card => {
        const active = card === button;
        card.classList.toggle('selected', active);
        card.setAttribute('aria-pressed', String(active));
      });
      document.getElementById('submit').disabled = false;
      beep(480);
    });
    document.getElementById('submit')?.addEventListener('click', () => {
      if (selected !== null) { emit('submit', { cardIndex: selected }); selected = null; beep(580); }
    });
    document.querySelectorAll('.judge-card').forEach(button => button.onclick = () => emit('judge', { answerId: button.dataset.answer }));
    document.getElementById('leave').onclick = leave;
  }

  function renderFinished() {
    const scores = [...state.scores].sort((a, b) => b.score - a.score);
    const winner = scores[0];
    app.innerHTML = `<section class="finished-screen"><div class="finish-ornament">NC / END OF DECK</div><span class="eyebrow">THE LAST ANSWER HAS BEEN PLAYED</span><h1>That’s<br><em>No Context.</em></h1><p class="finish-copy">${winner ? `${esc(winner.name)} leaves with the story everybody will tell wrong.` : 'The table has no winner. The table is suspicious.'}</p>${state.winningAnswer ? `<div class="winning-card final-winning"><span>LAST ROUND’S WINNING ANSWER</span><p>${esc(state.winningAnswer)}</p></div>` : ''}<div class="final-scores">${scores.map((p, i) => `<div class="final-row"><span class="seat-number">${String(i + 1).padStart(2, '0')}</span><span class="avatar">${esc(p.name.slice(0, 2).toUpperCase())}</span><span class="final-name">${esc(p.name)}${p.id === saved?.playerId ? ' <small>(YOU)</small>' : ''}${i === 0 ? '<b class="winner-tag">· LAST WORD</b>' : ''}</span><strong>${p.score}</strong></div>`).join('')}</div><div class="finish-actions"><button class="button play-button" id="again" ${state.hostId !== saved?.playerId ? 'disabled' : ''}>DEAL AGAIN</button><button class="button secondary-button" id="home">LEAVE THE TABLE</button></div>${state.hostId !== saved?.playerId ? '<p class="lobby-hint">THE HOST CAN DEAL AGAIN.</p>' : ''}</section>`;
    document.getElementById('again').onclick = () => emit('restart');
    document.getElementById('home').onclick = leave;
  }

  function leave() { socket.emit('leave'); sessionStorage.removeItem(STORE); location.reload(); }
  function confetti() {
    const box = document.getElementById('confetti');
    const colors = ['#bf7356', '#c5a16b', '#758b77', '#77766d'];
    for (let i = 0; i < 24; i++) {
      const piece = document.createElement('i');
      piece.className = 'confetti';
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--drift', `${(Math.random() - .5) * 140}px`);
      piece.style.animationDelay = `${Math.random() * .45}s`;
      box.appendChild(piece);
      setTimeout(() => piece.remove(), 2800);
    }
  }

  if (saved?.code && saved?.playerId) {
    screen = 'game';
    app.innerHTML = '<div class="loading-state"><span class="loading-mark">NC</span><p>FINDING YOUR SEAT…</p></div>';
  } else renderHome();
})();
