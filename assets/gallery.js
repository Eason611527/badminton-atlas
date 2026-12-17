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

  const photoByCase = {};
  (media.photos || []).forEach(function (p) {
    if (!photoByCase[p.case_id]) photoByCase[p.case_id] = p;
  });

  function caseName(id) {
    const c = cases[id];
    if (!c) return '相关比赛';
    return c.short_title || c.title || c.event || c.tournament || '相关比赛';
  }

  function videoMatches(video) {
    if (activeFilter === 'all') return true;
    const photo = photoByCase[video.case_id];
    const tags = (video.tags || []).concat(photo && photo.tags || []);
    return tags.indexOf(activeFilter) !== -1;
  }

  function photoMatches(photo) {
    if (activeFilter === 'all') return true;
    return (photo.tags || []).indexOf(activeFilter) !== -1;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderPhotos() {
    grid.innerHTML = '';
    const list = media.photos.filter(photoMatches);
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

  function activateFrame(frame, video) {
    if (!video.bvid) {
      window.open(video.url, '_blank', 'noopener,noreferrer');
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.src = 'https://player.bilibili.com/player.html?bvid=' + encodeURIComponent(video.bvid) + '&autoplay=1&high_quality=1';
    iframe.title = video.title;
    iframe.allow = 'autoplay; fullscreen; picture-in-picture';
    iframe.setAttribute('allowfullscreen', '');
    frame.innerHTML = '';
    frame.appendChild(iframe);
    frame.classList.add('is-playing');
  }

  function renderVideos() {
    videoList.innerHTML = '';
    const list = media.videos.filter(videoMatches);

    list.forEach(function (video) {
      const relatedPhoto = photoByCase[video.case_id];
      const card = el('article', 'video-card media-card');

      const frame = el('div', 'video-frame');
      if (relatedPhoto) {
        const poster = el('img');
        poster.src = relatedPhoto.src;
        poster.alt = video.title;
        poster.loading = 'lazy';
        frame.appendChild(poster);
      } else {
        frame.classList.add('no-poster');
        frame.textContent = '羽毛球比赛资料';
      }
      const play = el('button', 'video-play');
      play.type = 'button';
      play.setAttribute('aria-label', '播放：' + video.title);
      play.innerHTML = video.bvid ? '<span></span>' : '↗';
      play.addEventListener('click', function () { activateFrame(frame, video); });
      frame.appendChild(play);
      card.appendChild(frame);

      const left = el('div', 'video-main');
      left.appendChild(el('p', 'photo-kicker', caseName(video.case_id)));
      left.appendChild(el('h3', '', video.title));
      left.appendChild(el('p', '', video.description));
      const tags = el('div', 'tag-row');
      tags.appendChild(el('span', 'tag', video.type));
      left.appendChild(tags);

      const actions = el('div', 'video-actions');
      const action = el('a', 'btn btn-primary', '原始来源');
      action.href = video.url;
      action.target = '_blank';
      action.rel = 'noopener noreferrer';
      actions.appendChild(action);
      const caseLink = el('a', 'btn', '相关案例');
      caseLink.href = 'case.html?id=' + encodeURIComponent(video.case_id);
      actions.appendChild(caseLink);
      left.appendChild(actions);

      card.appendChild(left);
      videoList.appendChild(card);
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
