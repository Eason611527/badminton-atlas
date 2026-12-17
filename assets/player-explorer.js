(function () {
  const root = document.getElementById('focus-players');
  if (!root || !window.YJ_DATA || !window.YJ_MEDIA) return;

  const players = window.YJ_DATA.players || [];
  const photos = window.YJ_MEDIA.photos || [];
  const caseData = window.YJ_CASES || {};
  const caseMap = {};
  (caseData.archive_cases || []).concat(caseData.data_cases || []).forEach(function (c) {
    caseMap[c.id] = c;
  });

  const focus = [
    { name: '林丹', en: 'LIN Dan', photo: 'lin-2012', historical: true, caseIds: ['lin-lee-2008-olympic-final', 'lin-lee-2011-world-final', 'lin-lee-2012-olympic-final'], note: '两届奥运会男单冠军，2008、2012 年奥运决赛和 2011 年世锦赛决赛构成网站的林李历史档案。' },
    { name: '李宗伟', en: 'LEE Chong Wei', photo: 'lin-2008', historical: true, caseIds: ['lin-lee-2008-olympic-final', 'lin-lee-2011-world-final', 'lin-lee-2012-olympic-final'], note: '长期位于男单世界前列，三场林李决赛均有公开报道可核对，但不在 ShuttleSet22 逐拍数据范围内。' },
    { name: '安赛龙', en: 'Viktor AXELSEN', match: 'AXELSEN', photo: 'axelsen-2022', caseIds: ['axelsen-kunlavut-2022-world-final'] },
    { name: '李梓嘉', en: 'LEE Zii Jia', match: 'LEE Zii Jia', photo: 'lee-zii-jia-2022', caseIds: ['lee-momota-2022-thomas-cup', 'shi-lee-2022-denmark-final'] },
    { name: '桃田贤斗', en: 'Kento MOMOTA', match: 'MOMOTA', photo: 'momota-2022', caseIds: ['lee-momota-2022-thomas-cup'] },
    { name: '石宇奇', en: 'SHI Yu', match: 'SHI Yu', photo: 'shi-2022', caseIds: ['shi-lee-2022-denmark-final'] },
    { name: '陈雨菲', en: 'CHEN Yufei', match: 'CHEN Yufei', photo: 'he-chen-2022', caseIds: ['he-chen-2022-denmark-final'] },
    { name: '何冰娇', en: 'HE Bingjiao', match: 'HE Bingjiao', photo: 'he-chen-2022', caseIds: ['he-chen-2022-denmark-final'] }
  ];

  function byId(id) { return photos.find(function (p) { return p.id === id; }); }
  function statsFor(item) {
    if (!item.match) return null;
    return players.find(function (p) { return p.name.toUpperCase().indexOf(item.match.toUpperCase()) !== -1; }) || null;
  }
  function caseTitle(id) {
    const c = caseMap[id];
    return c ? (c.short_title || c.title || c.event) : id;
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  let modal;
  function closeModal() {
    modal.classList.remove('show');
    document.body.style.overflow = '';
  }
  function openModal(item) {
    const photo = byId(item.photo);
    const stats = statsFor(item);
    modal.querySelector('.player-modal-card').replaceChildren();

    const top = el('div', 'player-modal-top');
    const img = el('img');
    img.src = photo.src;
    img.alt = item.name;
    top.append(img);
    const head = el('div');
    head.append(el('p', 'eyebrow', item.en));
    head.append(el('h2', null, item.name));
    head.append(el('p', 'player-modal-note', item.note));
    top.append(head);

    const body = el('div', 'player-modal-body');
    if (stats) {
      const kpis = el('div', 'kpis');
      [['胜场', stats.wins], ['负场', stats.losses], ['击球', stats.shots.toLocaleString('zh-CN')], ['回合', stats.rallies.toLocaleString('zh-CN')]].forEach(function (x) {
        const k = el('div', 'kpi');
        k.append(el('strong', null, String(x[1])));
        k.append(el('span', null, x[0]));
        kpis.append(k);
      });
      body.append(kpis);

      const cats = ['发球', '高远球', '吊球', '杀球', '网前球', '挑球', '平抽快推'];
      const sorted = cats.map(function (c) { return [c, stats[c] || 0]; }).sort(function (a, b) { return b[1] - a[1]; });
      const chart = el('div', 'player-cat-list');
      sorted.forEach(function (row) {
        const pct = stats.shots ? row[1] / stats.shots * 100 : 0;
        const line = el('div', 'hbar-row');
        line.append(el('span', 'hbar-label', row[0]));
        const track = el('div', 'hbar-track');
        const fill = el('i', 'hbar-fill');
        fill.style.width = Math.max(2, pct) + '%';
        track.append(fill);
        line.append(track);
        line.append(el('span', 'hbar-value', row[1] + ' · ' + pct.toFixed(1) + '%'));
        chart.append(line);
      });
      body.append(el('h3', null, '样本内球种结构'));
      body.append(chart);
      body.append(el('p', 'small', '统计只覆盖 ShuttleSet22 中该球员出现在当前聚合样本里的比赛，不代表整个职业生涯。'));
    } else {
      const note = el('div', 'note');
      note.textContent = '历史档案球员：当前数据集没有这三场比赛的逐拍记录，因此这里不生成击球占比、落点或比分曲线。可在案例页查看经过来源核对的比分和关键节点。';
      body.append(note);
    }

    body.append(el('h3', null, '相关案例'));
    const links = el('div', 'case-media-links');
    item.caseIds.forEach(function (id) {
      const a = el('a', 'btn', caseTitle(id));
      a.href = 'case.html?id=' + encodeURIComponent(id);
      links.append(a);
    });
    body.append(links);

    const credit = el('p', 'photo-credit');
    credit.append(document.createTextNode('图片来源：'));
    const src = el('a', null, photo.credit);
    src.href = photo.source;
    src.target = '_blank';
    src.rel = 'noopener noreferrer';
    credit.append(src);
    body.append(credit);

    const card = modal.querySelector('.player-modal-card');
    const close = el('button', 'lightbox-close player-close', '×');
    close.type = 'button';
    close.addEventListener('click', closeModal);
    card.append(close, top, body);
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  modal = el('div', 'lightbox player-modal');
  modal.innerHTML = '<div class="player-modal-card"></div>';
  modal.addEventListener('click', function (e) {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  document.body.append(modal);

  focus.forEach(function (item) {
    const photo = byId(item.photo);
    if (!photo) return;
    const stats = statsFor(item);
    const card = el('article', 'focus-card');
    const btn = el('button', 'focus-open');
    btn.type = 'button';
    const img = el('img');
    img.src = photo.src;
    img.alt = item.name;
    img.loading = 'lazy';
    btn.append(img);
    btn.addEventListener('click', function () { openModal(item); });
    const body = el('div', 'focus-body');
    body.append(el('p', 'photo-kicker', item.en));
    body.append(el('h3', null, item.name));
    body.append(el('p', null, stats ? stats.wins + ' 胜 / ' + stats.losses + ' 负，' + stats.shots.toLocaleString('zh-CN') + ' 拍样本' : '历史经典档案'));
    const more = el('span', 'text-link', '点开球员档案');
    body.append(more);
    card.append(btn, body);
    root.append(card);
  });
})();
