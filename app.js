/* ══════════════════════════════════════════════════════
   VOTADEMO — APP LOGIC
   Manages: candidates, timer, voting, results reveal
══════════════════════════════════════════════════════ */

// ── STATE ──────────────────────────────────────────────
let state = {
  candidates: [],
  votes: {},           // candidateId -> count
  voterIds: new Set(),
  votingActive: false,
  votingEnded: false,
  totalDuration: 0,    // seconds
  timeLeft: 0,
  timerInterval: null,
  selectedCandidate: null,
  hasVoted: false,
  votesTotal: 0,
};

// Try to restore from localStorage
(function restoreState() {
  try {
    const saved = localStorage.getItem('votademo_state');
    if (saved) {
      const s = JSON.parse(saved);
      state.candidates = s.candidates || [];
      state.votes      = s.votes || {};
      state.votesTotal = s.votesTotal || 0;
      state.votingActive = s.votingActive || false;
      state.votingEnded  = s.votingEnded  || false;
      state.totalDuration = s.totalDuration || 0;
      state.timeLeft      = s.timeLeft || 0;
      renderCandidatesPreview();
      updateHeroStats();
    }
  } catch(e) {}
})();

function saveState() {
  try {
    localStorage.setItem('votademo_state', JSON.stringify({
      candidates:      state.candidates,
      votes:           state.votes,
      votesTotal:      state.votesTotal,
      votingActive:    state.votingActive,
      votingEnded:     state.votingEnded,
      totalDuration:   state.totalDuration,
      timeLeft:        state.timeLeft,
    }));
  } catch(e) {}
}

// ── NAVIGATION ─────────────────────────────────────────
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.target === id);
  });
  if (id === 'vote') renderVotePage();
  if (id === 'home') updateHeroStats();
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => showPage(btn.dataset.target));
});

// ── PHOTO UPLOAD ───────────────────────────────────────
let currentPhotoDataUrl = null;

document.getElementById('candidate-photo').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    currentPhotoDataUrl = ev.target.result;
    const preview = document.getElementById('photo-preview');
    const placeholder = document.getElementById('upload-placeholder');
    preview.src = currentPhotoDataUrl;
    preview.classList.remove('hidden');
    placeholder.classList.add('hidden');
  };
  reader.readAsDataURL(file);
});

// ── ADD CANDIDATE ──────────────────────────────────────
function addCandidate() {
  const name   = document.getElementById('candidate-name').value.trim();
  const num    = parseInt(document.getElementById('candidate-number').value);
  const party  = document.getElementById('candidate-party').value.trim();
  const desc   = document.getElementById('candidate-desc').value.trim();

  if (!name) { showToast('⚠️ El nombre del candidato es obligatorio.', 'error'); return; }
  if (!num || num < 1) { showToast('⚠️ Ingresa un número de tarjetón válido.', 'error'); return; }
  if (state.candidates.find(c => c.number === num)) {
    showToast('⚠️ Ese número de tarjetón ya está en uso.', 'error'); return;
  }

  const candidate = {
    id:     'c_' + Date.now(),
    name,
    number: num,
    party:  party || 'Independiente',
    desc:   desc  || 'Sin descripción.',
    photo:  currentPhotoDataUrl || null,
  };

  state.candidates.push(candidate);
  state.votes[candidate.id] = 0;

  // Reset form
  document.getElementById('candidate-name').value = '';
  document.getElementById('candidate-number').value = '';
  document.getElementById('candidate-party').value = '';
  document.getElementById('candidate-desc').value = '';
  currentPhotoDataUrl = null;
  document.getElementById('photo-preview').classList.add('hidden');
  document.getElementById('upload-placeholder').classList.remove('hidden');
  document.getElementById('candidate-photo').value = '';

  renderCandidatesPreview();
  updateHeroStats();
  saveState();
  showToast('✅ Candidato agregado al tarjetón.', 'success');
}

// ── RENDER ADMIN PREVIEW ───────────────────────────────
function renderCandidatesPreview() {
  const el = document.getElementById('candidates-preview');
  const badge = document.getElementById('candidate-count-badge');
  badge.textContent = state.candidates.length;

  if (state.candidates.length === 0) {
    el.innerHTML = `<div class="empty-state"><span>🗳️</span><p>Aún no hay candidatos. Agrega al menos 2 para iniciar.</p></div>`;
    return;
  }

  const sorted = [...state.candidates].sort((a,b) => a.number - b.number);
  el.innerHTML = sorted.map(c => `
    <div class="candidate-preview-item">
      ${c.photo
        ? `<img class="preview-thumb" src="${c.photo}" alt="${c.name}" />`
        : `<div class="preview-thumb-placeholder">🧑‍💼</div>`}
      <div class="preview-info">
        <div class="preview-name">${escHtml(c.name)}</div>
        <div class="preview-party">${escHtml(c.party)}</div>
      </div>
      <div class="preview-num">#${c.number}</div>
      <button class="preview-delete" onclick="removeCandidate('${c.id}')" title="Eliminar">🗑️</button>
    </div>
  `).join('');
}

function removeCandidate(id) {
  state.candidates = state.candidates.filter(c => c.id !== id);
  delete state.votes[id];
  renderCandidatesPreview();
  updateHeroStats();
  saveState();
}

// ── LAUNCH VOTING ──────────────────────────────────────
function launchVoting() {
  if (state.candidates.length < 2) {
    showToast('⚠️ Necesitas al menos 2 candidatos para iniciar.', 'error'); return;
  }
  if (state.votingActive) {
    showToast('⚠️ La votación ya está en curso.', 'error'); return;
  }

  const mins = parseInt(document.getElementById('admin-minutes').value) || 0;
  const secs = parseInt(document.getElementById('admin-seconds').value) || 0;
  const total = mins * 60 + secs;
  if (total < 5) {
    showToast('⚠️ El tiempo mínimo es 5 segundos.', 'error'); return;
  }

  // Reset votes
  state.candidates.forEach(c => { state.votes[c.id] = 0; });
  state.votesTotal = 0;
  state.voterIds = new Set();
  state.votingActive = true;
  state.votingEnded = false;
  state.totalDuration = total;
  state.timeLeft = total;

  document.getElementById('admin-status').textContent = '🟢 Jornada electoral iniciada. Las urnas están abiertas.';
  document.getElementById('launch-btn').disabled = true;
  updateHeroStats();
  saveState();
  startTimer();
  showToast('🏛️ ¡Jornada electoral iniciada!', 'success');

  // Update header
  document.getElementById('header-status-text').textContent = 'Votación en Curso';
}

// ── TIMER ──────────────────────────────────────────────
function startTimer() {
  clearInterval(state.timerInterval);
  state.timerInterval = setInterval(() => {
    state.timeLeft--;
    updateTimerDisplays();
    updateHeroStats();
    saveState();

    if (state.timeLeft <= 0) {
      clearInterval(state.timerInterval);
      endVoting();
    }
  }, 1000);
}

function updateTimerDisplays() {
  const t = Math.max(0, state.timeLeft);
  const m = String(Math.floor(t / 60)).padStart(2, '0');
  const s = String(t % 60).padStart(2, '0');
  const str = `${m}:${s}`;

  const vt = document.getElementById('vote-timer-display');
  if (vt) vt.textContent = str;

  const st = document.getElementById('stat-timer');
  if (st) st.textContent = str;

  // Timer fill
  const fill = document.getElementById('timer-fill');
  if (fill) {
    const pct = state.totalDuration > 0 ? (t / state.totalDuration) * 100 : 0;
    fill.style.width = pct + '%';
    fill.classList.toggle('warning', t <= 10);
  }
}

// ── END VOTING ─────────────────────────────────────────
function endVoting() {
  state.votingActive = false;
  state.votingEnded = true;
  document.getElementById('header-status-text').textContent = 'Urnas Cerradas';
  document.getElementById('admin-status').textContent = '🔒 Votación cerrada. Contando votos...';
  saveState();

  // Show closed state on vote page
  setVoteState('closed');

  // Trigger dramatic reveal after short delay
  setTimeout(() => showResultsOverlay(), 2000);
}

// ── VOTE SUBMISSION ────────────────────────────────────
let selectedCandidateId = null;

function selectCandidate(id) {
  if (state.hasVoted || !state.votingActive) return;
  selectedCandidateId = id;

  document.querySelectorAll('.ballot-card').forEach(card => {
    card.classList.toggle('selected', card.dataset.id === id);
  });

  const c = state.candidates.find(x => x.id === id);
  const preview = document.getElementById('selected-preview');
  if (c) {
    preview.textContent = `Has seleccionado: ${c.name} (#${c.number})`;
  }
  document.getElementById('confirm-vote-btn').disabled = false;
}

function confirmVote() {
  if (!selectedCandidateId || !state.votingActive || state.hasVoted) return;

  state.votes[selectedCandidateId] = (state.votes[selectedCandidateId] || 0) + 1;
  state.votesTotal++;
  state.hasVoted = true;

  const vcc = document.getElementById('votes-cast-counter');
  if (vcc) vcc.textContent = state.votesTotal + ' votos';
  updateHeroStats();
  saveState();
  setVoteState('done');
}

// ── VOTE PAGE RENDER ───────────────────────────────────
function renderVotePage() {
  if (state.votingEnded) { setVoteState('closed'); return; }
  if (!state.votingActive) { setVoteState('waiting'); return; }
  if (state.hasVoted) { setVoteState('done'); return; }
  setVoteState('active');
  renderBallot();
  updateTimerDisplays();
  document.getElementById('votes-cast-counter').textContent = state.votesTotal + ' votos';
}

function setVoteState(s) {
  ['waiting','active','done','closed'].forEach(x => {
    document.getElementById('vote-' + x).classList.toggle('hidden', x !== s);
  });
}

function renderBallot() {
  const grid = document.getElementById('ballot-grid');
  const sorted = [...state.candidates].sort((a,b) => a.number - b.number);
  grid.innerHTML = sorted.map(c => `
    <div class="ballot-card" data-id="${c.id}" onclick="selectCandidate('${c.id}')">
      <div class="ballot-card-num">#${c.number}</div>
      <div class="ballot-selected-check">✓</div>
      <div class="ballot-photo-wrap">
        ${c.photo
          ? `<img class="ballot-photo" src="${c.photo}" alt="${escHtml(c.name)}" />`
          : `<div class="ballot-photo-placeholder">🧑‍💼</div>`}
      </div>
      <div class="ballot-name">${escHtml(c.name)}</div>
      <div class="ballot-party">${escHtml(c.party)}</div>
      <div class="ballot-desc">${escHtml(c.desc)}</div>
    </div>
  `).join('');
}

// ── RESULTS REVEAL ─────────────────────────────────────
function showResultsOverlay() {
  const overlay = document.getElementById('results-overlay');
  overlay.classList.remove('hidden');
  document.getElementById('results-counting').classList.remove('hidden');
  document.getElementById('results-podium').classList.add('hidden');

  // Animate counting bar
  const fill = document.getElementById('counting-fill');
  const sub  = document.getElementById('counting-sub');
  const msgs = [
    'Verificando sufragios...', 'Procesando boletas...', 'Cifrando resultados...',
    'Auditando la urna...', 'Preparando veredicto...', '¡Resultados listos!'
  ];

  let progress = 0;
  let msgIdx = 0;
  const countInterval = setInterval(() => {
    progress += Math.random() * 8 + 4;
    if (progress > 100) progress = 100;
    fill.style.width = progress + '%';

    if (progress > (msgIdx + 1) * (100 / msgs.length)) {
      sub.textContent = msgs[Math.min(msgIdx, msgs.length - 1)];
      msgIdx++;
    }

    if (progress >= 100) {
      clearInterval(countInterval);
      setTimeout(() => showPodium(), 800);
    }
  }, 150);
}

function showPodium() {
  document.getElementById('results-counting').classList.add('hidden');
  document.getElementById('results-podium').classList.remove('hidden');

  const total = state.votesTotal;

  // Summary
  document.getElementById('res-total-votes').textContent = total;
  document.getElementById('res-total-candidates').textContent = state.candidates.length;

  const sorted = [...state.candidates]
    .map(c => ({ ...c, voteCount: state.votes[c.id] || 0 }))
    .sort((a, b) => a.voteCount - b.voteCount); // ascending: last revealed = winner

  // Reveal cards from last to first (suspense: lowest to highest)
  const revealsEl = document.getElementById('podium-reveals');
  revealsEl.innerHTML = '';

  const displayed = [...sorted].reverse(); // highest first for display after reveal
  // We'll build all cards hidden, then reveal from bottom rank upward
  const cards = sorted.map((c, i) => {
    const rank = sorted.length - i; // rank 1 = highest votes (last in sorted asc)
    const pct = total > 0 ? ((c.voteCount / total) * 100).toFixed(1) : 0;
    const div = document.createElement('div');
    div.className = `reveal-card rank-${rank <= 3 ? rank : ''}`;
    div.dataset.rank = rank;
    div.innerHTML = `
      <div class="reveal-rank">${rank}</div>
      ${c.photo
        ? `<img class="reveal-photo" src="${c.photo}" alt="${escHtml(c.name)}" />`
        : `<div class="reveal-photo-placeholder">🧑‍💼</div>`}
      <div class="reveal-info">
        <div class="reveal-name">${escHtml(c.name)}</div>
        <div class="reveal-party">${escHtml(c.party)}</div>
        <div class="reveal-bar-wrap"><div class="reveal-bar" data-pct="${pct}"></div></div>
      </div>
      <div style="text-align:right">
        <div class="reveal-votes">${c.voteCount}</div>
        <div class="reveal-pct">${pct}%</div>
      </div>
    `;
    revealsEl.appendChild(div);
    return div;
  });

  // Participation
  document.getElementById('res-participation').textContent = state.candidates.length > 0 ? total + ' votos' : '0';

  // Reveal cards with suspense delays (from lowest rank downward)
  cards.forEach((card, i) => {
    setTimeout(() => {
      card.classList.add('visible');
      // Animate bar
      const bar = card.querySelector('.reveal-bar');
      if (bar) {
        setTimeout(() => { bar.style.width = bar.dataset.pct + '%'; }, 100);
      }

      // After all revealed, show winner
      if (i === cards.length - 1) {
        setTimeout(() => showWinner(sorted[sorted.length - 1], total), 1500);
      }
    }, i * 900 + 600);
  });
}

function showWinner(winner, total) {
  const spotlight = document.getElementById('winner-spotlight');
  const pct = total > 0 ? ((winner.voteCount / total) * 100).toFixed(1) : 0;

  document.getElementById('winner-name').textContent = winner.name;
  document.getElementById('winner-party').textContent = winner.party;
  document.getElementById('winner-votes').textContent = winner.voteCount;
  document.getElementById('winner-pct').textContent = `(${pct}%)`;

  const winPhoto = document.getElementById('winner-photo');
  if (winner.photo) {
    winPhoto.src = winner.photo;
    winPhoto.style.display = 'block';
  } else {
    winPhoto.style.display = 'none';
    winPhoto.parentElement.style.fontSize = '5rem';
    winPhoto.parentElement.textContent = '🧑‍💼';
  }

  spotlight.classList.remove('hidden');
  launchFireworks();
  document.getElementById('admin-status').textContent = `🏆 Ganador: ${winner.name} con ${winner.voteCount} voto(s)`;
}

// ── FIREWORKS ──────────────────────────────────────────
function launchFireworks() {
  const container = document.getElementById('fireworks');
  const colors = ['#c9a84c','#f0cc6e','#fff','#e74c3c','#3498db','#2ecc71','#9b59b6'];

  function burst(x, y) {
    for (let i = 0; i < 20; i++) {
      const p = document.createElement('div');
      p.className = 'fw-particle';
      const angle = (Math.random() * 360) * (Math.PI / 180);
      const dist  = 60 + Math.random() * 120;
      p.style.cssText = `
        left:${x}px; top:${y}px;
        background:${colors[Math.floor(Math.random()*colors.length)]};
        --tx:${Math.cos(angle)*dist}px;
        --ty:${Math.sin(angle)*dist}px;
        animation-duration:${0.6 + Math.random()*0.6}s;
      `;
      container.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }

  let fwCount = 0;
  const fwInterval = setInterval(() => {
    const rect = container.getBoundingClientRect();
    const x = Math.random() * (rect.width || 400);
    const y = Math.random() * (rect.height || 300);
    burst(x, y);
    fwCount++;
    if (fwCount > 30) clearInterval(fwInterval);
  }, 200);
}

// ── RESET ──────────────────────────────────────────────
function resetAll() {
  clearInterval(state.timerInterval);
  state.candidates = [];
  state.votes = {};
  state.voterIds = new Set();
  state.votingActive = false;
  state.votingEnded = false;
  state.totalDuration = 0;
  state.timeLeft = 0;
  state.selectedCandidate = null;
  state.hasVoted = false;
  state.votesTotal = 0;
  selectedCandidateId = null;
  currentPhotoDataUrl = null;

  document.getElementById('results-overlay').classList.add('hidden');
  document.getElementById('launch-btn').disabled = false;
  document.getElementById('admin-status').textContent = '';
  document.getElementById('header-status-text').textContent = 'Sistema Activo';
  renderCandidatesPreview();
  updateHeroStats();
  localStorage.removeItem('votademo_state');
  showToast('🔄 Sistema reiniciado.', 'success');
  showPage('home');
}

// ── HERO STATS ─────────────────────────────────────────
function updateHeroStats() {
  document.getElementById('stat-candidates').textContent = state.candidates.length;
  document.getElementById('stat-votes').textContent = state.votesTotal;
  if (state.votingActive) {
    const t = Math.max(0, state.timeLeft);
    const m = String(Math.floor(t/60)).padStart(2,'0');
    const s = String(t%60).padStart(2,'0');
    document.getElementById('stat-timer').textContent = `${m}:${s}`;
  } else if (state.votingEnded) {
    document.getElementById('stat-timer').textContent = '00:00';
  } else {
    document.getElementById('stat-timer').textContent = '--:--';
  }
}

// ── HELPERS ────────────────────────────────────────────
function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

let toastTimeout = null;
function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (type ? ' ' + type : '');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    el.classList.add('hidden');
  }, 3000);
}

// ── INIT ───────────────────────────────────────────────
// If voting was active when page was loaded, resume timer
if (state.votingActive && state.timeLeft > 0) {
  startTimer();
} else if (state.votingActive && state.timeLeft <= 0) {
  endVoting();
}

updateHeroStats();
updateTimerDisplays();
