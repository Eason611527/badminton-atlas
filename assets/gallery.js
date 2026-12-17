(function () {
  const media = window.YJ_MEDIA || { photos: [], videos: [] };
  const data = window.YJ_CASES || {};
  const cases = {};
  (data.archive_cases || []).concat(data.data_cases || []).forEach(function (c) {
    cases[c.id] = c;
  });

  const grid = document.getElementById('photo-grid');
  const videoList = document.getElementById('video-list');
  const count = document.getElementById('photo-count');
  const filters = document.getElementById('media-filters');
  let activeFilter = 'all';

  function caseName(id) {
    const c = cases[id];
    if (!c) return '相关案例';
    return c.short_title || c.title || c.event || '相关案例';
  }

  function matches(item) {
    if (activeFilter === 'all') return true;
    return (item.tags || []).indexOf(activeFilter) !== -1;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderPhotos() {
    grid.innerHTML = '';
    const list = media.photos.filter(matches);
    count.textContent = list.length + ' 张资料图片';

    list.forEach(function (photo) {
      const card = el('article', 'photo-card');
      const button = el('button', 'photo-open');
      button.type = 'button';
      button.setAttribute('aria-label', '查看大图：' + photo.title);
      const img = el('img');
      img.src = photo.src;
      img.alt = photo.title;
      img.loading = 'lazy';
      button.appendChild(img);
      button.addEventListener('click', function () { openLightbox(photo); });

      const body = el('div', 'photo-body');
      body.appendChild(el('p', 'photo-kicker', caseName(photo.case_id)));
      body.appendChild(el('h3', '', photo.title));
      body.appendChild(el('p', 'photo-caption', photo.caption));
      const credit = el('p', 'photo-credit');
      credit.appendChild(document.createTextNode('来源：'));
      const link = el('a', '', photo.credit);
      link.href = photo.source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      credit.appendChild(link);
      body.appendChild(credit);

      const caseLink = el('a', 'text-link', '进入案例分析');
      caseLink.href = 'case.html?id=' + encodeURIComponent(photo.case_id);
      body.appendChild(caseLink);

      card.appendChild(button);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function renderVideos() {
    videoList.innerHTML = '';
    media.videos.filter(matches).forEach(function (video) {
      const row = el('article', 'video-card');
      const left = el('div', 'video-main');
      left.appendChild(el('p', 'photo-kicker', caseName(video.case_id)));
      left.appendChild(el('h3', '', video.title));
      left.appendChild(el('p', '', video.description));
      const tags = el('div', 'tag-row');
      tags.appendChild(el('span', 'tag', video.type));
      row.appendChild(left);

      const action = el('a', 'btn btn-primary video-go', '打开链接');
      action.href = video.url;
      action.target = '_blank';
      action.rel = 'noopener noreferrer';
      row.appendChild(action);
      videoList.appendChild(row);
    });
  }

  let lightbox;
  function openLightbox(photo) {
    if (!lightbox) {
      lightbox = el('div', 'lightbox');
      lightbox.innerHTML = '<button class="lightbox-close" type="button" aria-label="关闭大图">×</button><figure><img alt=""><figcaption></figcaption></figure>';
      document.body.appendChild(lightbox);
      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox || e.target.className === 'lightbox-close') closeLightbox();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeLightbox();
      });
    }
    lightbox.querySelector('img').src = photo.src;
    lightbox.querySelector('img').alt = photo.title;
    lightbox.querySelector('figcaption').textContent = photo.title + '。' + photo.caption;
    lightbox.classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('show');
    document.body.style.overflow = '';
  }

  filters.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    filters.querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b === btn); });
    renderPhotos();
    renderVideos();
  });

  renderPhotos();
  renderVideos();
})();
