(function () {
  const data = window.YJ_CASES;
  const media = window.YJ_MEDIA || { photos: [], videos: [] };
  const root = document.getElementById('case-detail');
  if (!data || !root) return;

  const id = new URLSearchParams(location.search).get('id');
  const archive = data.archive_cases.find(x => x.id === id);
  const modern = data.data_cases.find(x => x.id === id);
  const c = archive || modern;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function scoreText(x) {
    if (x.score_text) return x.score_text;
    return (x.score || []).map(s => `${s[0]}-${s[1]}`).join(' / ');
  }

  function sourceList(sources) {
    if (!sources?.length) return null;
    const box = el('div', 'case-sources');
    box.append(el('h3', null, '资料来源'));
    const ul = el('ul');
    sources.forEach(url => {
      const li = el('li');
      const a = el('a', null, url);
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      li.append(a);
      ul.append(li);
    });
    box.append(ul);
    return box;
  }

  function mediaBlock(caseId) {
    const fragment = document.createDocumentFragment();
    const photo = (media.photos || []).find(function (p) { return p.case_id === caseId; });
    if (photo) {
      const figure = el('figure', 'case-photo');
      const img = document.createElement('img');
      img.src = photo.src;
      img.alt = photo.title;
      img.loading = 'lazy';
      figure.append(img);
      const cap = el('figcaption');
      cap.append(document.createTextNode(photo.caption + ' 图片来源：'));
      const a = document.createElement('a');
      a.href = photo.source;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = photo.credit;
      cap.append(a);
      figure.append(cap);
      fragment.append(figure);
    }

    const videos = (media.videos || []).filter(function (v) { return v.case_id === caseId; });
    if (videos.length) {
      const links = el('div', 'case-media-links');
      videos.forEach(function (v) {
        const a = el('a', 'btn', v.type + '：' + v.title);
        a.href = v.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.title = v.description;
        links.append(a);
      });
      fragment.append(links);
    }
    return fragment;
  }

  function renderArchive() {
    root.append(el('p', 'case-detail-badge gold', '历史经典档案'));
    root.append(el('h1', 'case-title', c.event));
    root.append(el('div', 'case-players-lg', `${c.players.join('  vs  ')}`));
    root.append(el('div', 'case-score-lg', scoreText(c)));
    root.append(mediaBlock(c.id));
    const grid = el('div', 'case-detail-grid');
    const main = el('div', 'card case-story');
    main.append(el('h2', null, '比赛记录'));
    const ul = el('ul', 'case-bullets');
    c.key_points.forEach(p => ul.append(el('li', null, p)));
    main.append(ul);
    main.append(el('div', 'note', '这场比赛早于当前逐拍数据集的时间范围。页面只使用公开报道中可核对的比分和过程描述，不生成落点热力图、球种占比或逐拍动画。'));
    grid.append(main);
    const side = el('div', 'card case-side');
    side.append(el('h3', null, '数据深度'));
    side.append(el('p', null, '比分与文字报道'));
    side.append(el('div', 'case-meter'));
    side.append(el('p', 'small', '若后续获得官方逐拍数据或完整记分表，可再补充回合级图表。'));
    const src = sourceList(c.sources);
    if (src) side.append(src);
    grid.append(side);
    root.append(grid);
  }

  function scoreChart(set, match) {
    const W = 720, H = 270, pad = 42;
    const nameA = match?.winner || 'A';
    const nameB = match?.loser || 'B';
    const seq = set.sequence;
    const maxScore = Math.max(21, ...seq.map(d => Math.max(d.a, d.b))) + 2;
    const x = i => pad + i * (W - pad * 2) / Math.max(1, seq.length - 1);
    const y = v => H - pad - v * (H - pad * 2) / maxScore;
    const line = key => seq.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'score-worm');
    [0, 7, 11, 15, 21].filter(v => v <= maxScore).forEach(v => {
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ln.setAttribute('x1', pad); ln.setAttribute('x2', W - pad);
      ln.setAttribute('y1', y(v)); ln.setAttribute('y2', y(v));
      ln.setAttribute('class', 'grid-line');
      svg.append(ln);
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', 12); t.setAttribute('y', y(v) + 4); t.setAttribute('class', 'axis-text');
      t.textContent = v; svg.append(t);
    });
    [['a', '#0e4a38'], ['b', '#a35832']].forEach(([key, color]) => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', line(key)); p.setAttribute('fill', 'none');
      p.setAttribute('stroke', color); p.setAttribute('stroke-width', '3');
      p.setAttribute('stroke-linejoin', 'round');
      svg.append(p);
    });
    [[pad, nameA, '#0e4a38'], [pad + 150, nameB, '#a35832']].forEach(([x, label, color]) => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', x); t.setAttribute('y', 20);
      t.setAttribute('fill', color); t.setAttribute('class', 'end-label');
      t.textContent = label;
      svg.append(t);
    });
    return svg;
  }

  function categoryBars(items) {
    const box = el('div', 'hbar-list');
    items.filter(x => x.n > 0).forEach(x => {
      const row = el('div', 'hbar-row');
      row.append(el('span', 'hbar-label', x.key));
      const track = el('div', 'hbar-track');
      const fill = el('i', 'hbar-fill');
      fill.style.width = `${Math.max(2, x.pct)}%`;
      track.append(fill);
      row.append(track);
      row.append(el('span', 'hbar-value', `${x.n} · ${x.pct}%`));
      box.append(row);
    });
    return box;
  }

  function rallyReplay(rally) {
    const card = el('div', 'card replay-card');
    card.id = 'rally-replay';
    card.append(el('h3', null, `代表回合：第${rally.set}局第${rally.rally}回合，${rally.length}拍`));
    const layout = el('div', 'replay-layout');
    const court = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    court.setAttribute('viewBox', '0 0 340 620');
    court.setAttribute('class', 'replay-court');
    const rect = (x, y, w, h, cls) => {
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', h);
      r.setAttribute('class', cls); court.append(r);
    };
    const line = (x1, y1, x2, y2) => {
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
      l.setAttribute('class', 'court-line'); court.append(l);
    };
    rect(18, 18, 304, 584, 'court-bg');
    line(41, 18, 41, 602); line(299, 18, 299, 602);
    line(18, 224, 322, 224); line(18, 310, 322, 310); line(18, 396, 322, 396);
    line(18, 310, 322, 310);
    const dotLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    court.append(dotLayer);
    const info = el('div', 'replay-info');
    const roundText = el('div', 'replay-round', '准备播放');
    const playerText = el('div', 'replay-player');
    const typeText = el('div', 'replay-type');
    const controls = el('div', 'controls');
    const play = el('button', 'btn active', '播放');
    const prev = el('button', 'btn', '上一拍');
    const next = el('button', 'btn', '下一拍');
    controls.append(play, prev, next);
    info.append(roundText, playerText, typeText, controls);
    layout.append(court, info);
    card.append(layout);

    const seqLabel = el('p', 'shot-seq-label', '按拍序跳转，数字为第几拍；颜色对应击球球员。');
    const seq = el('div', 'shot-seq');
    const firstPlayer = rally.shots[0] ? rally.shots[0].player : '';
    rally.shots.forEach((s, i) => {
      const sideClass = s.player === firstPlayer ? 'side-a' : 'side-b';
      const b = el('button', `shot-chip ${sideClass}`, String(i + 1));
      b.type = 'button';
      b.title = `${s.player}｜${s.category}（${s.type}）`;
      b.dataset.player = s.player;
      b.addEventListener('click', () => {
        stop();
        idx = i;
        draw();
      });
      seq.append(b);
    });
    card.append(seqLabel, seq);

    let idx = -1, timer = null;
    function draw() {
      dotLayer.replaceChildren();
      rally.shots.forEach((s, i) => {
        if (!s.landing || i > idx) return;
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', 18 + s.landing[0] * 304);
        c.setAttribute('cy', 18 + s.landing[1] * 584);
        c.setAttribute('r', i === idx ? 7 : 3.5);
        c.setAttribute('class', i === idx ? 'landing-current' : 'landing-dot');
        dotLayer.append(c);
      });
      const s = rally.shots[idx];
      if (!s) {
        roundText.textContent = `共 ${rally.length} 拍`;
        playerText.textContent = '点击播放，按拍序查看落点。';
        typeText.textContent = '';
      } else {
        roundText.textContent = `第 ${s.round} 拍 / 共 ${rally.length} 拍`;
        playerText.textContent = s.player;
        typeText.textContent = `${s.category}（${s.type}）`;
      }
      card.querySelectorAll('.shot-chip').forEach((b, i) => {
        b.classList.toggle('active', i === idx);
        b.classList.toggle('played', i <= idx);
      });
    }
    function stop() {
      clearInterval(timer); timer = null; play.textContent = '播放';
    }
    function step() {
      idx += 1;
      if (idx >= rally.shots.length) { stop(); idx = rally.shots.length - 1; }
      draw();
    }
    play.addEventListener('click', () => {
      if (timer) return stop();
      if (idx >= rally.shots.length - 1) idx = -1;
      play.textContent = '暂停';
      timer = setInterval(step, 620);
    });
    next.addEventListener('click', () => { stop(); if (idx < rally.shots.length - 1) { idx++; draw(); } });
    prev.addEventListener('click', () => { stop(); if (idx >= 0) { idx--; draw(); } });
    draw();
    return card;
  }

  function renderModern() {
    root.append(el('p', 'case-detail-badge green', 'ShuttleSet22 逐拍数据'));
    root.append(el('h1', 'case-title', c.event));
    root.append(el('div', 'case-players-lg', `${c.winner}  vs  ${c.loser}`));
    root.append(el('div', 'case-score-lg', scoreText(c)));
    const kpis = el('div', 'kpis case-kpis');
    [['击球记录', c.totals.shots], ['回合', c.totals.rallies], ['平均拍数', c.totals.mean_length], ['最长回合', c.totals.max_length]].forEach(([l, v]) => {
      const k = el('div', 'kpi');
      k.append(el('strong', null, String(v))); k.append(el('span', null, l)); kpis.append(k);
    });
    root.append(kpis);
    root.append(mediaBlock(c.id));

    const scoreCard = el('div', 'card case-block');
    scoreCard.append(el('h2', null, '比分推进'));
    const controls = el('div', 'controls');
    c.sets.forEach((s, i) => {
      const b = el('button', `btn ${i === 0 ? 'active' : ''}`, `第${s.set}局 ${s.final[0]}-${s.final[1]}`);
      b.addEventListener('click', () => {
        controls.querySelectorAll('button').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        chartHolder.replaceChildren(scoreChart(s, c));
      });
      controls.append(b);
    });
    const chartHolder = el('div');
    chartHolder.append(scoreChart(c.sets[0], c));
    scoreCard.append(controls, chartHolder);
    root.append(scoreCard);

    const grid = el('div', 'case-detail-grid');
    const catCard = el('div', 'card case-block');
    catCard.append(el('h2', null, '球种结构'));
    catCard.append(el('p', 'small', '按全部击球记录统计，未知球种单独保留。'));
    catCard.append(categoryBars(c.categories));
    grid.append(catCard);

    const roleCard = el('div', 'card case-block');
    roleCard.append(el('h2', null, '当场胜方与负方'));
    Object.values(c.role_categories).forEach(role => {
      roleCard.append(el('h3', 'role-title', `${role.name} · ${role.total} 拍`));
      roleCard.append(categoryBars(role.items.slice(0, 7)));
    });
    grid.append(roleCard);
    root.append(grid);

    const rallyGrid = el('div', 'case-detail-grid');
    const keyCard = el('div', 'card case-block');
    keyCard.append(el('h2', null, '长回合与结尾标签'));
    const table = el('div', 'rally-table');
    c.key_rallies.forEach(r => {
      const row = el('div', 'rally-row');
      row.append(el('span', null, `第${r.set}局`));
      row.append(el('strong', null, `${r.length}拍`));
      row.append(el('span', null, `${r.score[0]}-${r.score[1]}`));
      row.append(el('span', null, r.last_category || '未标注'));
      row.append(el('span', 'small', r.lose_reason || ''));
      table.append(row);
    });
    keyCard.append(table);
    const replayJump = el('a', 'btn btn-primary', '跳到代表回合动画');
    replayJump.href = '#rally-replay';
    keyCard.append(replayJump);
    rallyGrid.append(keyCard);
    rallyGrid.append(rallyReplay(c.featured_rally));
    root.append(rallyGrid);

    const src = el('div', 'card case-block');
    src.append(el('h2', null, '数据来源'));
    src.append(el('p', null, 'ShuttleSet22，CoachAI Challenge IJCAI2023。A/B 是当场胜者和负方角色，不代表固定球员水平。落点使用数据集单应矩阵转换到标准场地坐标。'));
    const a = el('a', null, 'https://github.com/wywyWang/CoachAI-Projects/tree/main/CoachAI-Challenge-IJCAI2023/ShuttleSet22');
    a.href = 'https://github.com/wywyWang/CoachAI-Projects/tree/main/CoachAI-Challenge-IJCAI2023/ShuttleSet22';
    a.target = '_blank'; a.rel = 'noopener noreferrer';
    src.append(a);
    root.append(src);
  }

  if (!c) {
    root.append(el('h1', null, '没有找到这个案例'));
    root.append(el('a', 'btn', '返回案例库'));
    root.querySelector('a').href = 'cases.html';
    return;
  }
  if (archive) renderArchive();
  else renderModern();
})();
