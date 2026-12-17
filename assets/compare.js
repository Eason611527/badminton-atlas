(function () {
  'use strict';

  const root = document.getElementById('compare-result');
  const selectA = document.getElementById('player-a');
  const selectB = document.getElementById('player-b');
  const swapBtn = document.getElementById('swap-players');
  if (!root || !selectA || !selectB || !window.YJ_DATA) return;

  const players = window.YJ_DATA.players || [];
  const CATS = ['发球', '高远球', '吊球', '杀球', '网前球', '挑球', '平抽快推'];
  const CN = {
    'Viktor AXELSEN': '安赛龙',
    'LEE Zii Jia': '李梓嘉',
    'CHEN Yufei': '陈雨菲',
    'An Se Young': '安洗莹',
    'Akane YAMAGUCHI': '山口茜',
    'HE Bingjiao': '何冰娇',
    'Lakshya SEN': '拉克什亚·森',
    'Kunlavut VITIDSARN': '昆拉武特',
    'Kodai NARAOKA': '奈良冈功大',
    'Carolina MARIN': '马林',
    'PUSARLA V. Sindhu': '辛杜',
    'NG Ka Long Angus': '伍家朗',
    'Anthony Sinisuka GINTING': '金廷',
    'Rasmus GEMKE': '格姆克',
    'Ratchanok INTANON': '因达农',
    'LI Shi Feng': '李诗沣',
    'ZHAO Jun Peng': '赵俊鹏',
    'Pornpawee CHOCHUWONG': '磋楚翁',
    'Chico Aura DWI WARDOYO': '奇科',
    'Kento MOMOTA': '桃田贤斗',
    'SHI Yuqi': '石宇奇',
    'Anders ANTONSEN': '安东森',
    'Supanida KATETHONG': '苏巴尼达',
    'KIDAMBI Srikanth': '斯里坎特',
    'Jonatan CHRISTIE': '乔纳坦',
    'Busanan ONGBAMRUNGPHAN': '布桑兰',
    'LOH Kean Yew': '骆建佑',
    'LEE Cheuk Yiu': '李卓耀',
    'WANG Zhi Yi': '王祉怡',
    'LU Guang Zu': '陆光祖',
    'Kenta NISHIMOTO': '西本拳太',
    'Gregoria Mariska TUNJUNG': '玛丽斯卡',
    'Aakarshi KASHYAP': '卡什亚普',
    'LIEW Daren': '刘国伦',
    'PRANNOY H. S.': '普兰诺伊'
  };

  function cn(name) { return CN[name] || name; }
  function pct(n, d) { return d ? n / d * 100 : 0; }
  function fixed(n) { return Number(n).toFixed(1); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function options(selected) {
    return players.map(p => `<option value="${esc(p.name)}" ${p.name === selected ? 'selected' : ''}>${esc(cn(p.name))}｜${esc(p.name)}</option>`).join('');
  }

  function metric(label, a, b, formatter, hint) {
    const va = formatter(a);
    const vb = formatter(b);
    return `
      <div class="cmp-metric">
        <span class="cmp-metric-label">${label}</span>
        <div class="cmp-metric-values">
          <b class="a">${va}</b>
          <i>vs</i>
          <b class="b">${vb}</b>
        </div>
        ${hint ? `<small>${hint(a, b)}</small>` : ''}
      </div>`;
  }

  function ppDiff(aPct, bPct) {
    const d = aPct - bPct;
    const sign = d > 0.05 ? '+' : '';
    return `${sign}${fixed(d)} pp`;
  }

  function categoryRows(a, b) {
    return CATS.map(cat => {
      const pa = pct(a[cat] || 0, a.shots);
      const pb = pct(b[cat] || 0, b.shots);
      return `
        <div class="cmp-cat">
          <div class="cmp-cat-name">${cat}</div>
          <div class="cmp-bar-line a">
            <span>${fixed(pa)}%</span>
            <div class="cmp-track"><i style="width:${Math.max(pa, 1.5)}%"></i></div>
          </div>
          <div class="cmp-bar-line b">
            <div class="cmp-track"><i style="width:${Math.max(pb, 1.5)}%"></i></div>
            <span>${fixed(pb)}%</span>
          </div>
          <div class="cmp-diff">${ppDiff(pa, pb)}</div>
        </div>`;
    }).join('');
  }

  function styleShares(p) {
    const net = pct((p['网前球'] || 0) + (p['挑球'] || 0), p.shots);
    const attack = pct(p['杀球'] || 0, p.shots);
    const rear = pct((p['高远球'] || 0) + (p['吊球'] || 0), p.shots);
    return [
      ['网前与挑球', net],
      ['杀球', attack],
      ['高远与吊球', rear]
    ].map(x => `<span><b>${fixed(x[1])}%</b>${x[0]}</span>`).join('');
  }

  function render() {
    const aName = selectA.value;
    const bName = selectB.value;
    const a = players.find(p => p.name === aName) || players[0];
    const b = players.find(p => p.name === bName) || players[1];
    if (!a || !b) return;

    const winA = pct(a.wins, a.wins + a.losses);
    const winB = pct(b.wins, b.wins + b.losses);
    const rallyA = pct(a.shots, a.rallies);
    const rallyB = pct(b.shots, b.rallies);

    root.innerHTML = `
      <div class="compare-player-heads">
        <article class="compare-player-card a">
          <p>PLAYER A</p>
          <h2>${esc(cn(a.name))}</h2>
          <span>${esc(a.name)}</span>
          <div class="style-tags">${styleShares(a)}</div>
        </article>
        <div class="compare-vs">VS</div>
        <article class="compare-player-card b">
          <p>PLAYER B</p>
          <h2>${esc(cn(b.name))}</h2>
          <span>${esc(b.name)}</span>
          <div class="style-tags">${styleShares(b)}</div>
        </article>
      </div>

      <div class="compare-metrics">
        ${metric('样本击球数', a, b, p => p.shots.toLocaleString('zh-CN'))}
        ${metric('参与回合数', a, b, p => p.rallies.toLocaleString('zh-CN'))}
        ${metric('样本胜率', winA, winB, v => fixed(v) + '%')}
        ${metric('每回合击球', rallyA, rallyB, v => fixed(v) + ' 拍')}
        ${metric('胜 / 负', a, b, p => `${p.wins} / ${p.losses}`)}
      </div>

      <div class="compare-chart-card">
        <div class="compare-chart-head">
          <div>
            <p class="eyebrow">SHOT MIX</p>
            <h3>球种结构对比</h3>
          </div>
          <div class="compare-legend"><i class="a"></i>${esc(cn(a.name))}<i class="b"></i>${esc(cn(b.name))}</div>
        </div>
        <div class="cmp-cat-grid-head">
          <span>球种</span><span>${esc(cn(a.name))}</span><span>${esc(cn(b.name))}</span><span>A − B</span>
        </div>
        ${categoryRows(a, b)}
        <p class="compare-foot">百分比按每名球员的总击球数计算；“未知球种”未列入七类技术标签，因此七类之和可能小于 100%。</p>
      </div>
    `;
  }

  const preferredA = players.find(p => p.name.includes('AXELSEN')) || players[0];
  const preferredB = players.find(p => p.name.includes('LEE Zii Jia')) || players[1] || players[0];
  selectA.innerHTML = options(preferredA.name);
  selectB.innerHTML = options(preferredB.name);
  selectA.addEventListener('change', render);
  selectB.addEventListener('change', render);
  swapBtn.addEventListener('click', () => {
    const av = selectA.value;
    selectA.value = selectB.value;
    selectB.value = av;
    render();
  });
  render();
})();
