(function () {
  'use strict';

  const root = document.getElementById('shot-quiz');
  if (!root || !window.YJ_CASES) return;

  const CATEGORIES = ['发球', '高远球', '吊球', '杀球', '网前球', '挑球', '平抽快推'];
  const cases = (window.YJ_CASES.data_cases || []).filter(function (c) {
    return c && c.featured_rally && Array.isArray(c.featured_rally.shots);
  });

  const pool = [];
  cases.forEach(function (c) {
    const rally = c.featured_rally || {};
    const shots = rally.shots || [];
    const names = c.players_cn || c.players || [];
    shots.forEach(function (shot, i) {
      const next = shots[i + 1];
      if (!next || !shot || !next.category) return;
      if (!CATEGORIES.includes(shot.category) || !CATEGORIES.includes(next.category)) return;
      pool.push({
        caseId: c.id,
        match: names.join(' vs '),
        set: rally.set || 1,
        rally: rally.rally || '—',
        index: i,
        shot: shot,
        next: next,
        trail: shots.slice(Math.max(0, i - 2), i + 1)
      });
    });
  });

  if (!pool.length) {
    root.closest('.quiz-section') && (root.closest('.quiz-section').hidden = true);
    return;
  }

  const state = { total: 0, correct: 0, streak: 0, current: null, locked: false, lastId: '' };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function shuffle(items) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function pickQuestion() {
    let q = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) {
      let guard = 0;
      while (q.caseId + q.index === state.lastId && guard < 12) {
        q = pool[Math.floor(Math.random() * pool.length)];
        guard++;
      }
    }
    state.lastId = q.caseId + q.index;
    state.current = q;
    state.locked = false;

    const distractors = shuffle(CATEGORIES.filter(function (x) {
      return x !== q.next.category;
    })).slice(0, 3);
    q.options = shuffle([q.next.category].concat(distractors));
    render();
  }

  function updateStats() {
    const ids = {
      'quiz-total': state.total,
      'quiz-correct': state.correct,
      'quiz-streak': state.streak
    };
    Object.keys(ids).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.textContent = ids[id];
    });
  }

  function render() {
    const q = state.current;
    if (!q) return;
    const shotNo = q.shot.round || q.index + 1;
    const trail = q.trail.map(function (s, i) {
      const no = s.round || (q.index - q.trail.length + i + 2);
      return '<span><b>' + esc(no) + '</b>' + esc(s.player || '球员') + ' · ' + esc(s.category) + '</span>';
    }).join('<i>→</i>');

    root.innerHTML =
      '<div class="quiz-top">' +
        '<span>' + esc(q.match) + '</span>' +
        '<b>第 ' + esc(q.set) + ' 局 · 第 ' + esc(q.rally) + ' 回合</b>' +
      '</div>' +
      '<div class="quiz-trail">' + trail + '</div>' +
      '<h3>第 ' + esc(shotNo) + ' 拍后，下一拍是什么？</h3>' +
      '<div class="quiz-options" role="group" aria-label="下一拍球种">' +
        q.options.map(function (opt) {
          return '<button type="button" data-answer="' + esc(opt) + '">' + esc(opt) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="quiz-feedback" hidden></div>' +
      '<div class="quiz-actions">' +
        '<a href="case.html?id=' + encodeURIComponent(q.caseId) + '">查看这场逐拍案例</a>' +
        '<button type="button" class="quiz-next" hidden>下一题</button>' +
      '</div>';

    root.querySelectorAll('.quiz-options button').forEach(function (btn) {
      btn.addEventListener('click', function () { answer(btn); });
    });
    const nextBtn = root.querySelector('.quiz-next');
    if (nextBtn) nextBtn.addEventListener('click', pickQuestion);
  }

  function answer(clicked) {
    if (state.locked) return;
    state.locked = true;
    const q = state.current;
    const chosen = clicked.dataset.answer;
    const right = q.next.category;
    const isCorrect = chosen === right;

    state.total += 1;
    if (isCorrect) {
      state.correct += 1;
      state.streak += 1;
    } else {
      state.streak = 0;
    }
    updateStats();

    root.querySelectorAll('.quiz-options button').forEach(function (btn) {
      btn.disabled = true;
      if (btn.dataset.answer === right) btn.classList.add('is-right');
      if (btn === clicked && !isCorrect) btn.classList.add('is-wrong');
    });

    const feedback = root.querySelector('.quiz-feedback');
    feedback.hidden = false;
    feedback.className = 'quiz-feedback ' + (isCorrect ? 'correct' : 'wrong');
    feedback.innerHTML = isCorrect
      ? '<b>答对了。</b><span>真实第 ' + esc(q.next.round || q.index + 2) + ' 拍是' + esc(q.next.player || '') + '的' + esc(right) + '。</span>'
      : '<b>真实答案：' + esc(right) + '。</b><span>第 ' + esc(q.next.round || q.index + 2) + ' 拍由' + esc(q.next.player || '球员') + '完成。</span>';

    root.querySelector('.quiz-next').hidden = false;
  }

  updateStats();
  pickQuestion();
})();
