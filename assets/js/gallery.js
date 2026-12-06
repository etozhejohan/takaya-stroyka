(function () {
  'use strict';

  function text(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function escape(value) {
    return text(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function localAsset(value, video = false) {
    const path = text(value).replace(/^\.\//, '');
    if (!/^assets\/(?:[\p{L}\p{N} _-]+\/)*[\p{L}\p{N} ._-]+$/u.test(path)) return '';
    const extension = video ? /\.(mp4|webm|mov|m4v|ogv)$/i : /\.(jpe?g|png|webp|gif|avif)$/i;
    return extension.test(path) ? path : '';
  }

  function externalVideo(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  // Architectural studies double as covers when a video has no poster.
  function drawing(video) {
    const type = video ? 'facade' : 'plan';
    return '<span class="gallery-art gallery-art--' + type + '" aria-hidden="true">' +
      '<span class="gallery-art__sun"></span><span class="gallery-art__ground"></span>' +
      '<span class="gallery-art__shell"></span><span class="gallery-art__wing"></span>' +
      '<span class="gallery-art__detail"></span><span class="gallery-art__roof"></span></span>';
  }

  function renderItem(item) {
    const video = item.type === 'video';
    const remote = video && externalVideo(item.src);
    const source = remote ? remote.href : localAsset(item.src, video);
    const poster = localAsset(item.poster);
    const cover = video ? poster : (source || poster);
    const defaultTitle = video ? 'Видеообзоры' : 'Фотографии со стройки';
    const title = escape(item.title) || defaultTitle;
    const description = escape(item.description);
    const image = cover
      ? '<img src="' + escape(cover) + '" alt="" loading="lazy" decoding="async">'
      : drawing(video);
    let action = video ? 'Эскиз фасада' : 'Эскиз планировки';
    if (cover) action = 'Обложка подборки';
    if (source) {
      action = video ? 'Смотреть видео' : 'Открыть фото';
      if (remote) action += ' на ' + escape(remote.hostname.replace(/^www\./, ''));
    }
    const badge = source
      ? '<span class="gallery-card__icon gallery-card__icon--' + (video ? 'play' : 'zoom') + '" aria-hidden="true"></span>'
      : '';
    const body = '<span class="gallery-card__cover">' + image + badge + '</span>' +
      '<span class="gallery-card__title t-h3">' + title + '</span>' +
      (description ? '<span class="gallery-card__description">' + description + '</span>' : '') +
      '<span class="gallery-card__action">' + action + '</span>';
    if (!source) return '<li><div class="gallery-card gallery-card--empty">' + body + '</div></li>';
    const attributes = remote ? 'rel="noreferrer"' : 'data-gallery-media="' + (video ? 'video' : 'photo') + '"' +
      (poster ? ' data-poster="' + escape(poster) + '"' : '');
    return '<li><a class="gallery-card" href="' + escape(source) + '" ' + attributes + '>' + body + '</a></li>';
  }

  function renderReviews(reviews) {
    const items = Array.isArray(reviews?.items)
      ? reviews.items.filter(item => text(item?.name) && text(item?.text))
      : [];
    if (!items.length) return '';
    const quotes = items.map(item => '<li><figure class="gallery-quote">' +
      '<blockquote>' + escape(item.text) + '</blockquote>' +
      '<figcaption>' + escape(item.name) + '</figcaption></figure></li>');
    return '<section id="reviews" class="section gallery-reviews" aria-labelledby="reviews-title">' +
      '<div class="container"><h2 class="t-h2" id="reviews-title">' +
      (escape(reviews.title) || 'Отзывы заказчиков') + '</h2>' +
      '<ul class="gallery-quotes">' + quotes.join('') + '</ul></div></section>';
  }

  function renderGallery(content = {}) {
    const gallery = content.gallery || {};
    const items = Array.isArray(gallery.items) ? gallery.items.filter(Boolean) : [];
    if (!items.length) items.push({ type: 'photo' }, { type: 'video' });
    const intro = escape(gallery.intro);
    return '<section id="gallery" class="section gallery" aria-labelledby="gallery-title">' +
      '<div class="container"><div class="gallery__head"><h2 class="t-h2" id="gallery-title">' +
      (escape(gallery.title) || 'Фото и видео') + '</h2>' +
      (intro ? '<p class="lead">' + intro + '</p>' : '') + '</div>' +
      '<ul class="gallery__grid">' + items.map(renderItem).join('') + '</ul></div></section>' +
      renderReviews(content.reviews);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { renderGallery };
    return;
  }

  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;

  function openViewer(origin) {
    const links = Array.from(origin.closest('.gallery').querySelectorAll('[data-gallery-media]'));
    let index = links.indexOf(origin);
    const dialog = document.createElement('dialog');
    dialog.className = 'gallery-viewer';
    dialog.setAttribute('aria-labelledby', 'gallery-viewer-title');
    dialog.innerHTML =
      '<div class="gallery-viewer__inner">' +
      '<div class="gallery-viewer__bar"><span class="gallery-viewer__count draft"></span>' +
      '<button class="gallery-viewer__close" type="button" autofocus>Закрыть</button></div>' +
      '<div class="gallery-viewer__stage"></div>' +
      '<div class="gallery-viewer__caption" aria-live="polite" aria-atomic="true">' +
      '<h2 class="t-h4" id="gallery-viewer-title"></h2><p></p></div>' +
      '<div class="gallery-viewer__pager"><button type="button">Назад</button>' +
      '<button type="button">Далее</button></div></div>';
    const stage = dialog.querySelector('.gallery-viewer__stage');
    const pager = dialog.querySelector('.gallery-viewer__pager');
    const [previous, next] = pager.querySelectorAll('button');

    function clearStage() {
      const video = stage.querySelector('video');
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      stage.replaceChildren();
    }

    function show(nextIndex) {
      clearStage();
      index = (nextIndex + links.length) % links.length;
      const link = links[index];
      const title = link.querySelector('.gallery-card__title').textContent;
      const description = link.querySelector('.gallery-card__description')?.textContent || '';
      dialog.querySelector('.gallery-viewer__count').textContent = (index + 1) + ' / ' + links.length;
      dialog.querySelector('h2').textContent = title;
      dialog.querySelector('p').textContent = description;
      const video = link.dataset.galleryMedia === 'video';
      const media = document.createElement(video ? 'video' : 'img');
      if (video) {
        media.preload = 'none';
        media.controls = true;
        media.playsInline = true;
        media.setAttribute('aria-label', title);
        if (link.dataset.poster) media.poster = link.dataset.poster;
      } else {
        media.alt = title;
      }
      media.addEventListener('error', () => {
        if (media.parentNode !== stage) return;
        const fallback = document.createElement('a');
        fallback.href = link.href;
        fallback.textContent = 'Открыть файл отдельно';
        stage.replaceChildren(fallback);
      }, { once: true });
      media.src = link.href;
      stage.append(media);
    }

    pager.hidden = links.length < 2;
    previous.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    dialog.querySelector('.gallery-viewer__close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('keydown', event => {
      if (event.target.tagName === 'VIDEO' || pager.hidden || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    });
    dialog.addEventListener('close', () => {
      clearStage();
      dialog.remove();
      origin.focus({ preventScroll: true });
    }, { once: true });

    document.body.append(dialog);
    show(index);
    dialog.showModal();
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('.gallery a[data-gallery-media]');
    if (!link) return;
    event.preventDefault();
    openViewer(link);
  });
})();
