(function () {
  const data = window.YJ_CASES;
  const media = window.YJ_MEDIA || { photos: [] };
  const grid = document.getElementById('case-grid');
  const filters = document.getElementById('case-filters');
  if (!data || !grid) return;

  const META = {
    'lin-lee-2008-olympic-final': { tags: ['linli', 'ms'], label: '历史档案', accent: 'gold' },
    'lin-lee-2011-world-final': { tags: ['linli', 'ms'], label: '历史档案', accent: 'gold' },
    'lin-lee-2012-olympic-final': { tags: ['linli', 'ms'], label: '历史档案', accent: 'gold' },
    'axelsen-kunlavut-2022-world-final': { tags: ['ms'], label: '逐拍数据', accent: 'green' },
    'lee-momota-2022-thomas-cup': { tags: ['ms'], label: '逐拍数据', accent: 'green' },
    'shi-lee-2022-denmark-final': { tags: ['cn', 'ms'], label: '逐拍数据', accent: 'green' },
    'he-chen-2022-denmark-final': { tags: ['cn', 'ws'], label: '逐拍数据', accent: 'green' }
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function allCases() {
    const archive = data.archive_cases.map(c => ({ ...c, kind: 'archive' }));
    const modern = data.data_cases.map(c => ({ ...c, kind: 'data' }));
    return [...archive, ...modern];
  }

  function scoreText(c) {
    if (c.score_text) return c.score_text;
    return (c.score || []).map(s => `${s[0]}-${s[1]}`).join(' / ');
  }

  function statText(c) {
    if (c.kind === 'archive') return '官方报道与比分档案';
    return `${c.totals.rallies} 个回合 · 最长 ${c.totals.max_length} 拍`;
  }

  function card(c) {
    const meta = META[c.id] || { tags: [], label: '案例', accent: 'green' };
    const a = el('a', `case-card ${meta.accent}`);
    a.href = `case.html?id=${encodeURIComponent(c.id)}`;
    const photo = (media.photos || []).find(p => p.case_id === c.id);
    if (photo) {
      const img = document.createElement('img');
      img.src = photo.src;
      img.alt = photo.title;
      img.loading = 'lazy';
      img.className = 'case-card-image';
      a.append(img);
    }
    const top = el('div', 'case-card-top');
    top.append(el('span', 'case-badge', meta.label));
    top.append(el('span', 'case-year', String(c.year || c.event.match(/20\d{2}/)?.[0] || '')));
    a.append(top);
    a.append(el('h3', null, c.event));
    a.append(el('div', 'case-players', (c.players_cn || c.players || []).join('  vs  ')));
    a.append(el('div', 'case-score', scoreText(c)));
    a.append(el('p', 'case-stat', statText(c)));
    const foot = el('div', 'case-card-foot');
    foot.append(el('span', null, meta.tags.includes('cn') ? '国羽相关' : (meta.tags.includes('ws') ? '女子单打' : '男子单打')));
    foot.append(el('span', 'case-open', '打开案例'));
    a.append(foot);
    return a;
  }

  function render(filter) {
    grid.replaceChildren();
    const list = allCases().filter(c => {
      const tags = META[c.id]?.tags || [];
      if (filter === 'all') return true;
      if (filter === 'linli') return tags.includes('linli');
      if (filter === 'cn') return tags.includes('cn');
      if (filter === 'ms') return tags.includes('ms');
      if (filter === 'ws') return tags.includes('ws');
      return true;
    });
    list.forEach(c => grid.append(card(c)));
  }

  function setActiveButton(filter) {
    filters?.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.filter === filter));
  }

  filters?.addEventListener('click', e => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    setActiveButton(btn.dataset.filter);
    render(btn.dataset.filter);
  });

  const requested = new URLSearchParams(window.location.search).get('filter');
  const initial = ['linli', 'cn', 'ms', 'ws'].includes(requested) ? requested : 'all';
  setActiveButton(initial);
  render(initial);
})();
