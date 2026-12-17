(function () {
  'use strict';
  const D = window.YJ_DATA;
  if (!D) return;

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const nf = new Intl.NumberFormat('zh-CN');
  const fmt = (x) => (x === null || x === undefined ? '—' : nf.format(x));
  const pct = (x) => `${Number(x).toFixed(1)}%`;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const tip = document.createElement('div');
  tip.className = 'tooltip';
  document.body.appendChild(tip);
  function showTip(html, e) {
    tip.innerHTML = html;
    tip.style.opacity = 1;
    moveTip(e);
  }
  function moveTip(e) {
    const x = Math.min(window.innerWidth - 250, e.clientX + 14);
    const y = Math.max(12, e.clientY - 12);
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideTip() { tip.style.opacity = 0; }

  function setActiveNav() {
    const page = document.body.dataset.page;
    $$('.nav-links a').forEach(a => {
      if (a.dataset.page === page) a.classList.add('active');
    });
  }

  function renderGuide() {
    const main = document.querySelector('main');
    const page = document.body.dataset.page;
    if (!main || !page) return;
    const guides = {
      rallies: {
        title: '这一页可以怎样讲',
        text: '先说明回合拍数是按 rally 分组后取 ball_round 最大值，再区分整体分布、分局差异和单场比分。均值会被超长回合拉高，因此同时保留中位数和第 90 百分位。',
        links: [['case.html?id=axelsen-kunlavut-2022-world-final', '看 58 拍代表回合'], ['shots.html', '继续看最后一拍类型'], ['data.html', '查看回合聚合规则']]
      },
      shots: {
        title: '球种统计的边界',
        text: '七类球种由原始标签合并得到，未知标签没有被猜测填充。胜方和负方是当场比赛角色，不能解释成固定球员的技术风格。',
        links: [['tactics.html', '看相邻球种转换'], ['case.html?id=he-chen-2022-denmark-final', '看女单案例'], ['data.html', '下载球种汇总表']]
      },
      tactics: {
        title: '怎样读转换矩阵',
        text: '每一行代表对方上一拍的类别，单元格表示下一拍类别的次数和行内占比。分母是该来球类型的有效回应数，而不是全部击球数。',
        links: [['shots.html', '先看球种定义'], ['court.html', '再看落点空间分布'], ['data.html', '下载相邻拍明细']]
      },
      court: {
        title: '坐标转换说明',
        text: '落点坐标通过数据集提供的单应矩阵映射到标准场地。转换后落在场地外的点可能来自转播视角、坐标误差或记录噪声，因此单独计数，不并入场内网格。',
        links: [['case.html?id=shi-lee-2022-denmark-final', '看单场落点序列'], ['rallies.html', '结合回合长度解释'], ['data.html', '查看缺失值记录']]
      },
      players: {
        title: '为什么不能直接排名',
        text: '每名球员出场数不同，总击球数同时受参赛场次、比赛时长和打法影响。页面保留胜场、负场和球种结构，不据此计算球员能力评分。',
        links: [['gallery.html', '看球员真实比赛照片'], ['cases.html', '进入七场案例'], ['data.html', '下载球员汇总 CSV']]
      },
      terms: {
        title: '术语表的使用方式',
        text: '术语按中文、日文和英文并列整理，用于说明羽毛球记录字段和课堂展示中的译名。它是人工整理的学习词表，不代表完整专业词典。',
        links: [['shots.html', '对照球种统计'], ['data.html', '查看原始字段'], ['index.html', '返回首页']]
      }
    };
    const guide = guides[page];
    if (!guide || document.getElementById('page-guide')) return;
    const sec = document.createElement('section');
    sec.id = 'page-guide';
    sec.className = 'section section-tint';
    sec.innerHTML = `<div class="wrap">
      <div class="section-head"><div><p class="eyebrow">READING GUIDE</p><h2>${guide.title}</h2><p>${guide.text}</p></div></div>
      <div class="grid grid-3">${guide.links.map(([href, label]) => `<a class="card link-card" href="${href}"><h3>${label}</h3><div class="arrow">打开</div></a>`).join('')}</div>
    </div>`;
    main.append(sec);
  }

  function kpiGrid(id, items) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = items.map(x => `<div class="kpi"><b>${x.value}</b><span>${x.label}</span></div>`).join('');
  }

  function barList(el, rows, options = {}) {
    if (!el) return;
    const max = Math.max(...rows.map(r => r.pct || 0), 1);
    el.innerHTML = rows.map(r => {
      const cls = r.cls ? ` ${r.cls}` : '';
      return `
        <div class="bar-row">
          <div class="bar-label">${r.label}</div>
          <div class="bar-track"><div class="bar-fill${cls}" style="width:${Math.max(1.5, (r.pct || 0) / max * 100)}%"></div></div>
          <div class="bar-value">${r.pctText || pct(r.pct || 0)} · ${fmt(r.n)}</div>
        </div>`;
    }).join('');
  }

  function histogram(el, rows) {
    if (!el) return;
    const W = 820, H = 300, pad = { l: 46, r: 14, t: 18, b: 42 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const max = Math.max(...rows.map(d => d.n), 1);
    const bw = iw / rows.length * 0.68;
    const step = iw / rows.length;
    let svg = `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="回合拍数分布">`;
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + ih * i / 4;
      const val = Math.round(max * (1 - i / 4));
      svg += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2dccf"/>`;
      svg += `<text x="${pad.l - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#7a847d">${fmt(val)}</text>`;
    }
    rows.forEach((d, i) => {
      const h = ih * d.n / max;
      const x = pad.l + i * step + (step - bw) / 2;
      const y = pad.t + ih - h;
      svg += `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="5" fill="${i >= 6 ? '#b85c42' : '#2f7d62'}"><title>${d.label} 拍：${d.n} 个回合</title></rect>`;
      svg += `<text x="${x + bw / 2}" y="${y - 6}" text-anchor="middle" font-size="11" fill="#334039">${d.n}</text>`;
      svg += `<text x="${x + bw / 2}" y="${H - 18}" text-anchor="middle" font-size="12" fill="#59645d">${d.label}</text>`;
    });
    svg += `<text x="${pad.l}" y="${H - 2}" font-size="11" fill="#7a847d">拍数区间</text>`;
    svg += '</svg>';
    el.innerHTML = svg;
  }

  function scoreChart(el, sets, setIndex = 0) {
    if (!el) return;
    const s = sets[setIndex];
    const seq = s.sequence;
    const W = 820, H = 340, pad = { l: 42, r: 20, t: 24, b: 42 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const maxScore = Math.max(21, ...seq.map(d => Math.max(d.a, d.b))) + 2;
    const x = i => pad.l + iw * i / Math.max(seq.length - 1, 1);
    const y = v => pad.t + ih * (1 - v / maxScore);
    const line = key => seq.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
    let svg = `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="比分变化">`;
    for (let v = 0; v <= maxScore; v += 5) {
      svg += `<line x1="${pad.l}" y1="${y(v)}" x2="${W - pad.r}" y2="${y(v)}" stroke="#e2dccf"/>`;
      svg += `<text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#7a847d">${v}</text>`;
    }
    svg += `<path d="${line('a')}" fill="none" stroke="#0e4a38" stroke-width="3"/>`;
    svg += `<path d="${line('b')}" fill="none" stroke="#b85c42" stroke-width="3"/>`;
    seq.forEach((d, i) => {
      if (!d.w) return;
      svg += `<circle cx="${x(i)}" cy="${y(d.a)}" r="3.2" fill="#0e4a38"><title>第${i}回合，山口茜 ${d.a}:${d.b}，${d.n}拍</title></circle>`;
      svg += `<circle cx="${x(i)}" cy="${y(d.b)}" r="3.2" fill="#b85c42"><title>第${i}回合，陈雨菲 ${d.a}:${d.b}，${d.n}拍</title></circle>`;
    });
    svg += `<text x="${pad.l}" y="16" font-size="13" fill="#0e4a38" font-weight="700">山口茜</text>`;
    svg += `<text x="${pad.l + 72}" y="16" font-size="13" fill="#b85c42" font-weight="700">陈雨菲</text>`;
    svg += `<text x="${W - pad.r}" y="${H - 12}" text-anchor="end" font-size="11" fill="#7a847d">横轴为回合顺序，悬停圆点可看每回合拍数</text>`;
    svg += '</svg>';
    el.innerHTML = svg;
  }

  function renderRallies() {
    kpiGrid('rally-kpis', [
      { value: D.rally.mean, label: '平均每回合拍数' },
      { value: D.rally.median, label: '中位数' },
      { value: D.rally.p90, label: '第 90 百分位' },
      { value: D.rally.max, label: '最长回合拍数' },
    ]);
    histogram($('#rally-hist'), D.rally.hist);
    const tb = $('#set-table tbody');
    if (tb) {
      tb.innerHTML = D.rally.set_stats.map(s => `
        <tr><td>第 ${s.set} 局</td><td class="num">${fmt(s.rallies)}</td><td class="num">${s.mean}</td>
        <td class="num">${s.median}</td><td class="num">${s.p90}</td><td class="num">${s.max}</td>
        <td class="num">${s.mean_duration === null ? '—' : s.mean_duration + ' 秒'}</td></tr>`).join('');
    }
    const scoreBox = $('#score-chart');
    if (scoreBox) {
      let current = 0;
      const draw = () => scoreChart(scoreBox, D.focus.sets, current);
      $$('[data-set]').forEach(btn => btn.addEventListener('click', () => {
        current = Number(btn.dataset.set);
        $$('[data-set]').forEach(b => b.classList.toggle('active', b === btn));
        draw();
      }));
      draw();
      const final = D.focus.sets.map(s => `${s.final[0]}:${s.final[1]}`).join(' / ');
      $('#focus-summary').textContent = `2022 世锦赛女单决赛，山口茜对陈雨菲，三局比分 ${final}。下图按回合顺序连接每回合结束后的比分。`;
    }
  }

  function renderShots() {
    const box = $('#shot-bars');
    if (!box) return;
    const draw = role => {
      const rows = D.shot[role].filter(x => x.key !== '未知球种');
      barList(box, rows.map(x => ({ label: x.key, n: x.n, pct: x.pct })));
    };
    $$('[data-shot-role]').forEach(btn => btn.addEventListener('click', () => {
      $$('[data-shot-role]').forEach(b => b.classList.toggle('active', b === btn));
      draw(btn.dataset.shotRole);
    }));
    draw('overall');

    const endBox = $('#ending-bars');
    const drawEnd = role => {
      const rows = D.ending[`last_${role}`].filter(x => x.key !== '未知球种');
      barList(endBox, rows.map((x, i) => ({ label: x.key, n: x.n, pct: x.pct, cls: i === 0 ? 'clay' : '' })));
    };
    $$('[data-end-role]').forEach(btn => btn.addEventListener('click', () => {
      $$('[data-end-role]').forEach(b => b.classList.toggle('active', b === btn));
      drawEnd(btn.dataset.endRole);
    }));
    drawEnd('A');

    const reasonBody = $('#reason-table tbody');
    const drawReason = role => {
      reasonBody.innerHTML = D.ending[`reason_${role}`].map(r => `<tr><td>${r.reason}</td><td class="num">${fmt(r.n)}</td></tr>`).join('');
    };
    $$('[data-reason-role]').forEach(btn => btn.addEventListener('click', () => {
      $$('[data-reason-role]').forEach(b => b.classList.toggle('active', b === btn));
      drawReason(btn.dataset.reasonRole);
    }));
    drawReason('A');

    const rawBody = $('#raw-type-table tbody');
    if (rawBody) {
      rawBody.innerHTML = D.shot.raw_types.map(r => `<tr><td>${r.raw_type}</td><td>${r.category}</td><td class="num">${fmt(r.n)}</td></tr>`).join('');
    }
  }

  function renderMatrix() {
    const root = $('#matrix');
    if (!root) return;
    let role = 'all';
    const categories = ['发球', '高远球', '吊球', '杀球', '网前球', '挑球', '平抽快推'];
    const color = p => {
      if (!p) return '#f3efe4';
      const a = Math.min(0.92, 0.08 + p / 55);
      return `rgba(14,74,56,${a})`;
    };
    const draw = () => {
      const m = D.transition[role];
      let html = '<table><thead><tr><th>对方上一拍</th>';
      categories.forEach(c => html += `<th class="num">${c}</th>`);
      html += '<th class="num">样本</th></tr></thead><tbody>';
      m.rows.forEach(row => {
        html += `<tr><td><b>${row.prev}</b></td>`;
        row.cells.forEach(cell => {
          const light = cell.pct > 24;
          html += `<td class="num" style="background:${color(cell.pct)};color:${light ? '#fff' : '#26332d'}" title="${row.prev}后接${cell.next}：${cell.n}次，占${cell.pct}%">${cell.pct ? cell.pct + '%' : ''}<br><span style="font-size:11px;opacity:.78">${cell.n}</span></td>`;
        });
        html += `<td class="num">${fmt(row.total)}</td></tr>`;
      });
      html += '</tbody></table>';
      root.innerHTML = html;

      const top = m.rows.map(r => {
        const best = [...r.cells].sort((a, b) => b.n - a.n)[0];
        return { prev: r.prev, total: r.total, ...best };
      }).filter(x => x.n > 0);
      $('#response-list').innerHTML = top.map(x => `
        <div class="download"><div><b>${x.prev} → ${x.next}</b>
        <span>${fmt(x.n)} 次，占该来球样本 ${pct(x.pct)}；分母 ${fmt(x.total)}</span></div></div>`).join('');
    };
    $$('[data-matrix-role]').forEach(btn => btn.addEventListener('click', () => {
      role = btn.dataset.matrixRole;
      $$('[data-matrix-role]').forEach(b => b.classList.toggle('active', b === btn));
      draw();
    }));
    draw();
  }

  function heatColor(t) {
    const stops = [
      [14, 63, 53], [47, 125, 98], [151, 196, 164], [240, 212, 138], [198, 91, 64]
    ];
    const x = Math.max(0, Math.min(0.999, t)) * (stops.length - 1);
    const i = Math.floor(x), f = x - i;
    const a = stops[i], b = stops[i + 1];
    const c = a.map((v, j) => Math.round(v + (b[j] - v) * f));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  function renderCourt() {
    const svg = $('#court-svg');
    if (!svg) return;
    const W = 340, H = 680;
    let facet = 'all';
    const draw = () => {
      const bins = D.court.facets[facet] || {};
      const vals = Object.values(bins);
      const max = Math.max(...vals, 1);
      let rects = '';
      Object.entries(bins).forEach(([key, n]) => {
        const [ix, iy] = key.split(',').map(Number);
        const t = Math.sqrt(n / max);
        rects += `<rect class="heat" x="${ix * W / D.court.xBins}" y="${iy * H / D.court.yBins}"
          width="${W / D.court.xBins + .4}" height="${H / D.court.yBins + .4}" rx="1.5"
          fill="${heatColor(t)}" data-x="${ix}" data-y="${iy}" data-n="${n}"/>`;
      });
      const sx = (1 - 5.18 / 6.10) / 2 * W;
      const shortY1 = 1.98 / 13.4 * H;
      const shortY2 = H - shortY1;
      const longY1 = .76 / 13.4 * H;
      const longY2 = H - longY1;
      svg.innerHTML = `
        <rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="#123f34"/>
        ${rects}
        <rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="none" stroke="#f3efe4" stroke-width="2"/>
        <line x1="${sx}" y1="8" x2="${sx}" y2="${H - 8}" stroke="#f3efe4" stroke-width="1.4"/>
        <line x1="${W - sx}" y1="8" x2="${W - sx}" y2="${H - 8}" stroke="#f3efe4" stroke-width="1.4"/>
        <line x1="8" y1="${H / 2}" x2="${W - 8}" y2="${H / 2}" stroke="#f3efe4" stroke-width="1.6"/>
        <line x1="8" y1="${shortY1}" x2="${W - 8}" y2="${shortY1}" stroke="#f3efe4" stroke-width="1.2"/>
        <line x1="8" y1="${shortY2}" x2="${W - 8}" y2="${shortY2}" stroke="#f3efe4" stroke-width="1.2"/>
        <line x1="8" y1="${longY1}" x2="${W - 8}" y2="${longY1}" stroke="#f3efe4" stroke-width="1" opacity=".75"/>
        <line x1="8" y1="${longY2}" x2="${W - 8}" y2="${longY2}" stroke="#f3efe4" stroke-width="1" opacity=".75"/>
        <line x1="${W / 2}" y1="${shortY1}" x2="${W / 2}" y2="${shortY2}" stroke="#f3efe4" stroke-width="1.2"/>
      `;
      $$('.heat', svg).forEach(r => {
        r.addEventListener('mousemove', e => {
          showTip(`网格 ${r.dataset.x},${r.dataset.y}<br>落点 ${fmt(r.dataset.n)} 个`, e);
        });
        r.addEventListener('mouseleave', hideTip);
      });
      $('#court-count').textContent = `${fmt(D.court.inside)} 个场内落点参与网格聚合，${fmt(D.court.outside)} 个记录点落在变换后的场地范围外，${fmt(D.court.missing)} 条记录缺少坐标。`;
    };
    $$('[data-court-facet]').forEach(btn => btn.addEventListener('click', () => {
      facet = btn.dataset.courtFacet;
      $$('[data-court-facet]').forEach(b => b.classList.toggle('active', b === btn));
      draw();
    }));
    draw();
  }

  function renderPlayers() {
    const body = $('#player-table tbody');
    const search = $('#player-search');
    if (!body) return;
    const cats = ['发球', '高远球', '吊球', '杀球', '网前球', '挑球', '平抽快推'];
    const draw = q => {
      const query = (q || '').trim().toLowerCase();
      const rows = D.players.filter(p => !query || p.name.toLowerCase().includes(query)).slice(0, 30);
      body.innerHTML = rows.map(p => {
        const top = cats.map(c => [c, p[c]]).sort((a, b) => b[1] - a[1]).slice(0, 3)
          .map(x => `${x[0]} ${pct(x[1] / p.shots * 100)}`).join('，');
        return `<tr>
          <td><b>${p.name}</b></td>
          <td class="num">${p.wins}</td><td class="num">${p.losses}</td>
          <td class="num">${fmt(p.shots)}</td><td class="num">${fmt(p.rallies)}</td>
          <td>${top}</td></tr>`;
      }).join('');
    };
    search.addEventListener('input', e => draw(e.target.value));
    draw('');
  }

  function renderMatches() {
    const body = $('#match-table tbody');
    if (!body) return;
    body.innerHTML = D.matches.slice().reverse().map(m => `
      <tr><td>${m.date}</td><td>${m.tournament}</td><td>${m.round}</td>
      <td>${m.winner}</td><td>${m.loser}</td><td class="num">${m.sets}</td>
      <td class="num">${m.duration === null ? '—' : m.duration}</td></tr>`).join('');
  }

  function renderTerms() {
    const box = $('#term-grid');
    if (!box) return;
    box.innerHTML = D.terms.map(t => `
      <div class="term">
        <div class="three"><span class="pill zh">${t.zh}</span><span class="pill ja">${t.ja}</span><span class="pill en">${t.en}</span></div>
        <p>${t.note}</p>
      </div>`).join('');
  }

  function renderSources() {
    const box = $('#source-list');
    if (!box) return;
    box.innerHTML = D.sources.map(s => `<div class="download"><div><b><a href="${s.url}" target="_blank" rel="noopener">${s.name}</a></b><span>${s.use}</span></div></div>`).join('');
  }

  setActiveNav();
  renderGuide();
  kpiGrid('home-kpis', [
    { value: D.overview.matches, label: '场比赛' },
    { value: D.overview.sets, label: '个局文件' },
    { value: fmt(D.overview.shots), label: '条击球记录' },
    { value: fmt(D.overview.rallies), label: '个回合分组' },
  ]);
  renderRallies();
  renderShots();
  renderMatrix();
  renderCourt();
  renderPlayers();
  renderMatches();
  renderTerms();
  renderSources();
})();
