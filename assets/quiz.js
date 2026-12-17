(function () {
  'use strict';

  const root = document.getElementById('decision-quiz');
  if (!root) return;

  const QUESTIONS = [
    {
      tag: '被动救球',
      title: '你被拉到后场底线，击球点已经低于球网，对手还在网前。更稳妥的选择是？',
      options: ['强行起跳杀球', '挑高球到对方后场', '放一个很贴网的小球'],
      answer: 1,
      explain: '身体失位且击球点偏低时，优先把球又高又远地回到后场，为自己争取回位时间。勉强杀球或放网，都更容易下网或被对手扑球。'
    },
    {
      tag: '网前机会',
      title: '对手挑球不到位，球在网前较高位置，而对手还在后场。你应该？',
      options: ['上网搓、推或扑，继续施压', '把球重新挑回对方后场', '等球再低一点再说'],
      answer: 0,
      explain: '击球点高于球网、对手又没有回位时，网前主动处理更容易得分。再次挑高球会把主动权还给对手。'
    },
    {
      tag: '后场选择',
      title: '你在后场到位，来球又高又慢，对手站在中场附近。下面哪种思路更合理？',
      options: ['不管站位，每拍都全力杀球', '结合对手站位选择杀、吊或高远', '一定只打吊球'],
      answer: 1,
      explain: '高球给了观察和选择的空间。杀球、吊球和高远各有用途，关键是结合对手站位、自己的手感和回位路线，而不是固定只用一种球。'
    },
    {
      tag: '连续失误',
      title: '你连续两拍主动进攻失误，比分被对手追近。下一分更适合？',
      options: ['继续加力搏杀', '先保证到位、落点和回位', '立刻更换球拍'],
      answer: 1,
      explain: '连续失误时先降低风险，用稳定的高远、挑球和落点控制节奏。先把球打进去，比继续高风险进攻更可能打断失误节奏。'
    },
    {
      tag: '防守反击',
      title: '对手连续杀球，你正处于被动防守。更合理的回球是？',
      options: ['把球高而远地回到后场，争取回位', '每次都强行抽斜线反杀', '站在原地等球落地'],
      answer: 0,
      explain: '防守时先拉开对手的进攻距离和时间。把球回到后场并快速回位，才能等待对手进攻质量下降，再寻找反击机会。'
    },
    {
      tag: '发球规则',
      title: '正式羽毛球比赛中，发球高度采用哪种判断标准？',
      options: ['击球点不能超过 1.15 米', '只要看起来没过腰就可以', '发球高度没有限制'],
      answer: 0,
      explain: '世界羽联现行规则使用固定的 1.15 米发球高度标准。业余活动中仍可能使用“不过腰”等口语约定，但正式规则应按现行标准判断。'
    },
    {
      tag: '争议处理',
      title: '业余对局没有鹰眼，你不确定一球是否出界，对手认为是界内。更合适的做法是？',
      options: ['坚持自己一定正确并争吵', '没有可靠证据时协商，必要时重打这一分', '直接输掉整场比赛'],
      answer: 1,
      explain: '业余场地缺少精确回放，争议球更适合协商处理。双方无法确认时重打这一分，通常比情绪升级更能保证比赛继续。'
    },
    {
      tag: '关键分',
      title: '你在 20:19 拿到赛点。更稳妥的思路是？',
      options: ['追求极限压线和高难度进攻', '先保证发球、落点和回位', '故意长时间拖延打乱对手'],
      answer: 1,
      explain: '关键分的首要目标是减少非受迫失误。稳定发球、清楚的落点和及时回位，会让对手承担更多进攻压力；拖延则不符合正常比赛节奏。'
    }
  ];

  const state = {
    index: 0,
    selected: -1,
    correct: 0,
    locked: false,
    finished: false
  };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function progressBar() {
    const pct = state.finished ? 100 : (state.index / QUESTIONS.length) * 100;
    return `
      <div class="decision-progress">
        <div class="decision-progress-meta">
          <span>${state.finished ? '已完成' : `第 ${state.index + 1} / ${QUESTIONS.length} 题`}</span>
          <span>答对 ${state.correct} 题</span>
        </div>
        <div class="progress-track"><i style="width:${pct}%"></i></div>
      </div>`;
  }

  function renderQuestion() {
    const q = QUESTIONS[state.index];
    root.innerHTML = `
      ${progressBar()}
      <div class="question-tag">${esc(q.tag)}</div>
      <h2 class="question-title">${esc(q.title)}</h2>
      <div class="choice-list">
        ${q.options.map((opt, i) => `
          <button type="button" class="choice-btn" data-index="${i}">
            <span class="choice-letter">${String.fromCharCode(65 + i)}</span>
            <span>${esc(opt)}</span>
          </button>
        `).join('')}
      </div>
      <div class="answer-feedback" hidden></div>
      <div class="decision-actions">
        <button type="button" class="btn primary next-question" hidden>
          ${state.index === QUESTIONS.length - 1 ? '查看结果' : '下一题'}
        </button>
      </div>
    `;

    root.querySelectorAll('.choice-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        choose(Number(btn.dataset.index));
      });
    });
    const next = root.querySelector('.next-question');
    if (next) next.addEventListener('click', nextQuestion);
    if (state.index > 0) {
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function choose(i) {
    if (state.locked) return;
    state.locked = true;
    state.selected = i;
    const q = QUESTIONS[state.index];
    const isCorrect = i === q.answer;
    if (isCorrect) state.correct += 1;

    root.querySelectorAll('.choice-btn').forEach(function (btn, idx) {
      btn.disabled = true;
      if (idx === q.answer) btn.classList.add('is-correct');
      if (idx === i && !isCorrect) btn.classList.add('is-wrong');
    });

    const feedback = root.querySelector('.answer-feedback');
    feedback.hidden = false;
    feedback.className = 'answer-feedback ' + (isCorrect ? 'correct' : 'wrong');
    feedback.innerHTML = `
      <b>${isCorrect ? '选择合理' : '可以再稳一点'}</b>
      <p>${esc(q.explain)}</p>
    `;
    const nextBtn = root.querySelector('.next-question');
    nextBtn.hidden = false;
    window.setTimeout(function () {
      nextBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  }

  function nextQuestion() {
    if (state.index < QUESTIONS.length - 1) {
      state.index += 1;
      state.selected = -1;
      state.locked = false;
      renderQuestion();
    } else {
      state.finished = true;
      renderResult();
    }
  }

  function resultMessage(score) {
    if (score >= 7) return '场上思路很清楚，适合在 pre 时用这些选择解释数据背后的比赛语境。';
    if (score >= 5) return '已经掌握基本回位和风险控制，再熟悉几个关键分选择即可。';
    return '可以把这些情境当作看比赛时的解说问题，观察职业球员如何处理同类球。';
  }

  function renderResult() {
    const score = state.correct;
    root.innerHTML = `
      ${progressBar()}
      <div class="result-card">
        <p class="eyebrow">YOUR RESULT</p>
        <div class="result-score"><b>${score}</b><span>/ ${QUESTIONS.length}</span></div>
        <h2>${score >= 7 ? '球场判断在线' : score >= 5 ? '基本思路已经建立' : '继续看球，继续练习'}</h2>
        <p>${esc(resultMessage(score))}</p>
        <div class="result-actions">
          <button type="button" class="btn primary" id="restart-quiz">再做一次</button>
          <a class="btn" href="game.html">去玩落点挑战</a>
        </div>
      </div>
    `;
    document.getElementById('restart-quiz').addEventListener('click', restart);
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function restart() {
    state.index = 0;
    state.selected = -1;
    state.correct = 0;
    state.locked = false;
    state.finished = false;
    renderQuestion();
  }

  renderQuestion();
})();
