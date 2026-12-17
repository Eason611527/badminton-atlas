(function () {
  'use strict';

  const canvas = document.getElementById('court-game');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const W = 6.10;
  const L = 13.40;
  const S_X1 = 0.46;
  const S_X2 = W - 0.46;
  const NET_Y = L / 2;
  const SHORT_TOP = NET_Y - 1.98;
  const SHORT_BOTTOM = NET_Y + 1.98;
  const LONG_TOP = 0.76;
  const LONG_BOTTOM = L - 0.76;

  const scoreEl = document.getElementById('game-score');
  const comboEl = document.getElementById('game-combo');
  const timeEl = document.getElementById('game-time');
  const bestComboEl = document.getElementById('game-best-combo');
  const sourceEl = document.getElementById('game-source');
  const overlay = document.getElementById('game-overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayText = document.getElementById('overlay-text');
  const startBtn = document.getElementById('game-start');
  const overlayStartBtn = document.getElementById('overlay-start');
  const hitBtn = document.getElementById('game-hit');
  const soundBtn = document.getElementById('game-sound');

  const CASE_NAMES = {
    'axelsen-kunlavut-2022-world-final': '安赛龙 vs 昆拉武特',
    'lee-momota-2022-thomas-cup': '李梓嘉 vs 桃田贤斗',
    'shi-lee-2022-denmark-final': '石宇奇 vs 李梓嘉',
    'he-chen-2022-denmark-final': '何冰娇 vs 陈雨菲'
  };

  function buildTargets() {
    const cases = (window.YJ_CASES && window.YJ_CASES.data_cases) || [];
    const points = [];
    cases.forEach(function (c) {
      const name = CASE_NAMES[c.id] || (c.players_cn || c.players || []).join(' vs ');
      const shots = (c.featured_rally && c.featured_rally.shots) || [];
      shots.forEach(function (s) {
        if (!Array.isArray(s.landing)) return;
        const nx = Number(s.landing[0]);
        const ny = Number(s.landing[1]);
        if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
        if (nx < 0 || nx > 1 || ny <= 0.54 || ny > 1) return;
        points.push({
          x: nx * W,
          y: ny * L,
          category: s.category || '来球',
          source: name
        });
      });
    });
    return points;
  }

  const realTargets = buildTargets();
  const player = { x: W / 2, y: 11.55, speed: 6.1, swing: 0 };
  const keys = Object.create(null);
  let pointerTarget = null;
  let hitQueued = 0;
  let scale = 1;
  let viewW = 0;
  let viewH = 0;
  let lastTs = 0;
  let audioCtx = null;
  let soundOn = true;

  const state = {
    running: false,
    time: 60,
    score: 0,
    combo: 0,
    bestCombo: 0,
    perfect: 0,
    phase: 'idle',
    wait: 0,
    phaseTime: 0,
    countdown: 0,
    lastCount: 4,
    duration: 1.12,
    incoming: null,
    returning: null,
    trail: [],
    particles: [],
    floaters: [],
    lastKey: ''
  };

  try {
    state.bestCombo = Number(localStorage.getItem('yj-game-best-combo') || 0);
    state.bestScore = Number(localStorage.getItem('yj-game-best-score') || 0);
  } catch (e) {
    state.bestCombo = 0;
    state.bestScore = 0;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function tone(freq, duration, type, volume) {
    if (!soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume || .035, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {}
  }

  function resize() {
    const stage = canvas.parentElement;
    const availableW = stage.clientWidth;
    const mobile = window.innerWidth <= 760;
    const maxH = mobile ? Math.min(700, window.innerHeight * .78) : Math.min(760, window.innerHeight * .74);
    let h = availableW * L / W;
    if (h > maxH) h = maxH;
    const w = h * W / L;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    stage.style.setProperty('--court-w', w + 'px');
    stage.style.setProperty('--court-h', h + 'px');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    viewW = w;
    viewH = h;
    scale = w / W;
  }
  window.addEventListener('resize', resize);

  const X = x => x * scale;
  const Y = y => y * scale;

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(X(x1), Y(y1));
    ctx.lineTo(X(x2), Y(y2));
    ctx.stroke();
  }

  function drawCourt() {
    ctx.clearRect(0, 0, viewW, viewH);
    const bg = ctx.createLinearGradient(0, 0, 0, viewH);
    bg.addColorStop(0, '#1b7657');
    bg.addColorStop(.52, '#0e503c');
    bg.addColorStop(1, '#17684d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = Math.max(1.3, scale * .035);
    ctx.shadowColor = 'rgba(255,255,255,.22)';
    ctx.shadowBlur = 5;
    ctx.strokeRect(X(0), Y(0), X(W), Y(L));
    line(S_X1, 0, S_X1, L);
    line(S_X2, 0, S_X2, L);
    line(0, LONG_TOP, W, LONG_TOP);
    line(0, SHORT_TOP, W, SHORT_TOP);
    line(0, SHORT_BOTTOM, W, SHORT_BOTTOM);
    line(0, LONG_BOTTOM, W, LONG_BOTTOM);
    line(W / 2, 0, W / 2, SHORT_TOP);
    line(W / 2, SHORT_BOTTOM, W / 2, L);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(235,255,248,.16)';
    ctx.fillRect(X(0), Y(NET_Y - .075), X(W), Y(.15));
    ctx.strokeStyle = 'rgba(255,255,255,.72)';
    ctx.lineWidth = Math.max(1, scale * .022);
    line(0, NET_Y, W, NET_Y);
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 1;
    for (let x = .18; x < W; x += .28) line(x, NET_Y - .075, x, NET_Y + .075);
    ctx.fillStyle = 'rgba(255,255,255,.62)';
    ctx.font = `${Math.max(10, scale * .2)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('球网', X(W / 2), Y(NET_Y) - 9);
    ctx.restore();
  }

  function drawPlayer(x, y, jersey, label, swing) {
    const cx = X(x);
    const cy = Y(y);
    const u = scale;
    const s = clamp(u / 55, .72, 1.25);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    ctx.fillStyle = 'rgba(0,0,0,.24)';
    ctx.beginPath();
    ctx.ellipse(0, 20, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#18251f';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 8); ctx.lineTo(-11, 20);
    ctx.moveTo(6, 8); ctx.lineTo(11, 20);
    ctx.stroke();

    ctx.fillStyle = jersey;
    roundRect(-11, -10, 22, 23, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.72)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#e8b98d';
    ctx.beginPath();
    ctx.arc(0, -18, 8, 0, Math.PI * 2);
    ctx.fill();

    const angle = -.75 + swing * 1.65;
    ctx.strokeStyle = '#e8b98d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(18 + Math.cos(angle) * 8, -8 + Math.sin(angle) * 8);
    ctx.stroke();

    const rx = 22 + Math.cos(angle) * 10;
    const ry = -10 + Math.sin(angle) * 10;
    ctx.strokeStyle = 'rgba(255,255,255,.92)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(18 + Math.cos(angle) * 8, -8 + Math.sin(angle) * 8);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rx + Math.cos(angle) * 7, ry + Math.sin(angle) * 7, 6, 9, angle, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(6,24,19,.72)';
    roundRect(-15, 25, 30, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 33);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTarget(target, progress, active) {
    if (!target) return;
    const cx = X(target.x);
    const cy = Y(target.y);
    const pulse = 1 + Math.sin(performance.now() / 170) * .07;
    const r = scale * .34 * pulse;
    const danger = progress > .78;

    ctx.save();
    ctx.fillStyle = danger ? 'rgba(255,107,74,.20)' : 'rgba(255,209,102,.16)';
    ctx.strokeStyle = danger ? '#ff6b4a' : '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = .72;
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.45, cy); ctx.lineTo(cx - r * .75, cy);
    ctx.moveTo(cx + r * .75, cy); ctx.lineTo(cx + r * 1.45, cy);
    ctx.moveTo(cx, cy - r * 1.45); ctx.lineTo(cx, cy - r * .75);
    ctx.moveTo(cx, cy + r * .75); ctx.lineTo(cx, cy + r * 1.45);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (active) {
      ctx.strokeStyle = danger ? '#ff6b4a' : '#fff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, scale * .55, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMoveMarker() {
    if (!pointerTarget) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(X(pointerTarget.x), Y(pointerTarget.y), scale * .22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function quad(a, b, c, t) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * b.x + t * t * c.x,
      y: u * u * a.y + 2 * u * t * b.y + t * t * c.y
    };
  }

  function drawShuttle(x, y, z, alpha) {
    const cx = X(x);
    const gy = Y(y);
    const cy = gy - z * scale;
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    ctx.ellipse(cx, gy + 3, scale * .14, scale * .045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(10,35,28,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, 4); ctx.lineTo(0, -8); ctx.lineTo(6, 4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8a5b';
    ctx.beginPath(); ctx.arc(0, 5, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function addBurst(x, y, color) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.4;
      state.particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: .45 + Math.random() * .25,
        max: .7,
        color
      });
    }
  }

  function addFloat(text, x, y, color) {
    state.floaters.push({ text, x, y, life: .8, color: color || '#ffd166' });
  }

  function drawEffects(dt) {
    state.particles = state.particles.filter(p => p.life > 0);
    state.particles.forEach(p => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    state.floaters = state.floaters.filter(f => f.life > 0);
    state.floaters.forEach(f => {
      f.life -= dt;
      f.y -= dt * .55;
      ctx.globalAlpha = clamp(f.life / .8, 0, 1);
      ctx.fillStyle = f.color;
      ctx.font = `900 ${Math.max(18, scale * .42)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(f.text, X(f.x), Y(f.y));
    });
    ctx.globalAlpha = 1;
  }

  function chooseTarget() {
    let t;
    if (realTargets.length) {
      let guard = 0;
      do {
        t = realTargets[Math.floor(Math.random() * realTargets.length)];
        guard++;
      } while (realTargets.length > 1 && `${t.x}-${t.y}` === state.lastKey && guard < 12);
      state.lastKey = `${t.x}-${t.y}`;
    } else {
      t = {
        x: S_X1 + Math.random() * (S_X2 - S_X1),
        y: SHORT_BOTTOM + .25 + Math.random() * (L - SHORT_BOTTOM - .65),
        category: '来球',
        source: '标准场地练习落点'
      };
    }
    sourceEl.textContent = `来球：${t.category} · ${t.source}`;
    return t;
  }

  function recoverPlayer(dt, rate) {
    const movingByKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS']
      .some(code => keys[code]);
    if (movingByKeys || pointerTarget) return;
    const k = 1 - Math.exp(-(rate || 2.8) * dt);
    player.x += (W / 2 - player.x) * k;
    player.y += (11.45 - player.y) * k;
  }

  function serve() {
    const target = chooseTarget();
    const distance = Math.hypot(player.x - target.x, player.y - target.y);
    const reactionBuffer = Math.max(.34, .52 - state.score * .003);
    state.duration = clamp(distance / player.speed + reactionBuffer, .82, 2.35);
    state.incoming = {
      start: { x: clamp(target.x, 1, W - 1), y: 1.05 },
      target,
      t: 0
    };
    state.trail = [];
    state.phase = 'fly';
    state.phaseTime = 0;
  }

  function schedule(wait) {
    state.phase = 'wait';
    state.wait = wait;
    state.incoming = null;
    state.trail = [];
  }

  function success() {
    const shot = state.incoming;
    const tti = (1 - shot.t) * state.duration;
    const perfect = tti <= .18;
    const gain = perfect ? 2 : 1;
    state.score += gain;
    state.combo += 1;
    if (perfect) state.perfect += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    player.swing = 1;
    addBurst(player.x, player.y - .2, perfect ? '#ffd166' : '#7ef0b2');
    addFloat(perfect ? `完美 +${gain}` : `好球 +${gain}`, player.x, player.y - .75, perfect ? '#ffd166' : '#8ff0bd');
    tone(perfect ? 760 : 520, .09, 'triangle', .05);
    if (state.combo > 0 && state.combo % 5 === 0) tone(980, .12, 'sine', .045);

    state.returning = {
      from: { x: player.x, y: player.y },
      to: { x: .8 + Math.random() * (W - 1.6), y: .75 + Math.random() * 1.1 },
      t: 0,
      duration: .42
    };
    state.incoming = null;
    state.phase = 'return';
    state.phaseTime = 0;
    updateHud();
  }

  function miss(reason) {
    state.combo = 0;
    addFloat(reason || '失误', state.incoming ? state.incoming.target.x : player.x, 8.4, '#ff8a75');
    tone(170, .16, 'sawtooth', .035);
    state.phase = 'miss';
    state.phaseTime = 0;
    updateHud();
  }

  function tryHit() {
    if (!state.running || state.phase !== 'fly' || !state.incoming) return;
    hitQueued = .24;
    attemptHit();
  }

  function attemptHit() {
    if (hitQueued <= 0 || state.phase !== 'fly' || !state.incoming) return;
    const shot = state.incoming;
    const tti = (1 - shot.t) * state.duration;
    const dist = Math.hypot(player.x - shot.target.x, player.y - shot.target.y);
    if (tti <= .34 && dist <= 1.42) {
      hitQueued = 0;
      success();
    }
  }

  function updatePlayer(dt) {
    let dx = 0, dy = 0;
    if (keys.ArrowLeft || keys.KeyA) dx -= 1;
    if (keys.ArrowRight || keys.KeyD) dx += 1;
    if (keys.ArrowUp || keys.KeyW) dy -= 1;
    if (keys.ArrowDown || keys.KeyS) dy += 1;
    if (dx || dy) {
      pointerTarget = null;
      const len = Math.hypot(dx, dy);
      player.x += dx / len * player.speed * dt;
      player.y += dy / len * player.speed * dt;
    } else if (pointerTarget) {
      const d = Math.hypot(pointerTarget.x - player.x, pointerTarget.y - player.y);
      if (d > .05) {
        const step = Math.min(d, player.speed * dt);
        player.x += (pointerTarget.x - player.x) / d * step;
        player.y += (pointerTarget.y - player.y) / d * step;
      }
    }
    player.x = clamp(player.x, S_X1 + .2, S_X2 - .2);
    player.y = clamp(player.y, NET_Y + .72, L - .38);
    player.swing = Math.max(0, player.swing - dt * 3.4);
  }

  function update(dt) {
    updatePlayer(dt);
    state.particles.forEach(p => p.life -= dt);
    state.floaters.forEach(f => f.life -= dt);

    if (state.phase === 'countdown') {
      state.countdown -= dt;
      const n = Math.ceil(state.countdown);
      if (n !== state.lastCount && n > 0) {
        state.lastCount = n;
        tone(440, .08, 'sine', .035);
      }
      if (state.countdown <= 0) {
        tone(660, .12, 'triangle', .045);
        schedule(.25);
      }
      return;
    }

    if (!state.running) return;
    state.time -= dt;
    hitQueued = Math.max(0, hitQueued - dt);

    if (state.time <= 0) {
      state.time = 0;
      endGame();
      return;
    }

    if (state.phase === 'wait') {
      recoverPlayer(dt);
      state.wait -= dt;
      if (state.wait <= 0) serve();
    } else if (state.phase === 'fly' && state.incoming) {
      state.phaseTime += dt;
      state.incoming.t += dt / state.duration;
      const pos = quad(state.incoming.start, {
        x: (state.incoming.start.x + state.incoming.target.x) / 2,
        y: (state.incoming.start.y + state.incoming.target.y) / 2 - .35
      }, state.incoming.target, clamp(state.incoming.t, 0, 1));
      state.trail.push(pos);
      if (state.trail.length > 9) state.trail.shift();
      attemptHit();
      if (state.phase === 'fly' && state.incoming.t >= 1) {
        const dist = Math.hypot(player.x - state.incoming.target.x, player.y - state.incoming.target.y);
        miss(dist > 1.42 ? '差一步' : '慢了');
      }
    } else if (state.phase === 'miss') {
      recoverPlayer(dt, 2.2);
      state.phaseTime += dt;
      if (state.phaseTime > .58) schedule(.2);
    } else if (state.phase === 'return' && state.returning) {
      recoverPlayer(dt, 3.2);
      state.phaseTime += dt;
      state.returning.t += dt / state.returning.duration;
      if (state.returning.t >= 1) {
        state.returning = null;
        schedule(.24);
      }
    }
    updateHud();
  }

  function render() {
    drawCourt();
    drawMoveMarker();

    const topX = state.incoming ? clamp(state.incoming.start.x, S_X1, S_X2) : W / 2;
    drawPlayer(topX, 1.05, '#e85d3f', '对手', .15);
    drawPlayer(player.x, player.y, '#0e4a38', '你', player.swing);

    if (state.incoming && (state.phase === 'fly' || state.phase === 'wait')) {
      const shot = state.incoming;
      drawTarget(shot.target, clamp(shot.t, 0, 1), state.phase === 'fly');
      if (state.phase === 'fly') {
        for (let i = 0; i < state.trail.length; i++) {
          const p = state.trail[i];
          drawShuttle(p.x, p.y, Math.sin(Math.PI * clamp(shot.t, 0, 1)) * 2.1, i / state.trail.length * .35);
        }
        const pos = quad(shot.start, {
          x: (shot.start.x + shot.target.x) / 2,
          y: (shot.start.y + shot.target.y) / 2 - .35
        }, shot.target, clamp(shot.t, 0, 1));
        drawShuttle(pos.x, pos.y, Math.sin(Math.PI * clamp(shot.t, 0, 1)) * 2.1, 1);
      }
    }

    if (state.phase === 'miss' && state.incoming) {
      drawTarget(state.incoming.target, 1, false);
      drawShuttle(state.incoming.target.x, state.incoming.target.y, 0, 1);
    }

    if (state.returning) {
      const r = state.returning;
      const t = clamp(r.t, 0, 1);
      const pos = quad(r.from, {
        x: (r.from.x + r.to.x) / 2,
        y: (r.from.y + r.to.y) / 2 - .45
      }, r.to, t);
      drawShuttle(pos.x, pos.y, Math.sin(Math.PI * t) * 1.9, 1);
    }

    drawEffects(.016);

    if (state.phase === 'countdown') {
      const n = Math.max(1, Math.ceil(state.countdown));
      ctx.save();
      ctx.fillStyle = 'rgba(4,18,14,.34)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${scale * 1.15}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), viewW / 2, viewH / 2);
      ctx.restore();
    }
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(.033, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function updateHud() {
    scoreEl.textContent = state.score;
    comboEl.textContent = state.combo;
    timeEl.textContent = Math.ceil(state.time);
    bestComboEl.textContent = state.bestCombo;
  }

  function rating(score) {
    if (score >= 45) return '球场节奏大师';
    if (score >= 30) return '稳定衔接高手';
    if (score >= 18) return '俱乐部新秀';
    return '继续熟悉步法';
  }

  function startGame() {
    state.running = true;
    state.time = 60;
    state.score = 0;
    state.combo = 0;
    state.perfect = 0;
    state.phase = 'countdown';
    state.countdown = 3;
    state.lastCount = 4;
    state.incoming = null;
    state.returning = null;
    state.particles = [];
    state.floaters = [];
    player.x = W / 2;
    player.y = 11.55;
    pointerTarget = null;
    hitQueued = 0;
    overlay.hidden = true;
    updateHud();
    tone(520, .08, 'triangle', .035);
  }

  function endGame() {
    state.running = false;
    state.phase = 'idle';
    state.bestScore = Math.max(state.bestScore || 0, state.score);
    try {
      localStorage.setItem('yj-game-best-combo', String(state.bestCombo));
      localStorage.setItem('yj-game-best-score', String(state.bestScore));
    } catch (e) {}
    overlayTitle.textContent = rating(state.score);
    overlayText.innerHTML = `得分 <b>${state.score}</b>，完美回接 ${state.perfect} 次，最高连击 ${state.bestCombo}。本机最佳得分 ${state.bestScore}。`;
    overlayStartBtn.textContent = '再来一局';
    overlay.hidden = false;
  }

  startBtn.addEventListener('click', startGame);
  overlayStartBtn.addEventListener('click', startGame);
  hitBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    tryHit();
  });
  soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? '音效：开' : '音效：关';
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) tone(520, .07, 'triangle', .03);
  });

  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === 'Space' && !e.repeat) {
      if (!state.running) startGame();
      else tryHit();
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  canvas.addEventListener('pointerdown', function (e) {
    const rect = canvas.getBoundingClientRect();
    pointerTarget = {
      x: clamp((e.clientX - rect.left) / scale, 0, W),
      y: clamp((e.clientY - rect.top) / scale, 0, L)
    };
    tryHit();
  });

  resize();
  updateHud();
  requestAnimationFrame(loop);
})();
