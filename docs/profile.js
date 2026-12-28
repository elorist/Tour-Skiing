import { dangerLevel, levels, ROUND_SIZE } from './round.js';
import { attachMap, metres } from './map.js';

const viewer = document.querySelector('#viewer');
const danger = document.querySelector('#danger');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export const icon = name => `<svg class="icon" aria-hidden="true"><use href="./assets/icons.svg#${name}"/></svg>`;
export const photoUrl = (tour, i = 0) => `./assets/tours/${encodeURIComponent(tour.id)}-${i + 1}.webp`;
export const escapeText = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

export function closeButton(label) {
  return `<button type="button" class="close" aria-label="${label}" data-close autofocus>${icon('cross')}</button>`;
}

function rating(level) {
  return `<span class="rating level-${level}">${level ? `<b>${level}/5</b>` : ''} ${levels[level]}</span>`;
}

function showDanger(tour) {
  const level = dangerLevel(tour.avalancheTomorrow);
  danger.innerHTML = `
    ${closeButton('Close avalanche information')}
    <div class="big-warning">${icon('warning')}</div>
    <h2 id="danger-title">Avalanche danger</h2>
    <p>${escapeText(tour.name)} · Tomorrow</p>
    <div class="notice">
      <strong>${level ? 'About this rating' : 'No rating available'}</strong>
      <p>Skinder is a parody. Never use these sample conditions to plan a tour. Check the official local avalanche bulletin before heading out.</p>
    </div>
    <ol class="scale">${levels.slice(1).map((text, i) => `
      <li class="level-${i + 1} ${level === i + 1 ? 'selected' : ''}">
        <b>${i + 1}</b> ${text} ${level === i + 1 ? '<span>Sample</span>' : ''}
      </li>`).join('')}
    </ol>
    <a class="source" href="https://www.avalanches.org/standards/avalanche-danger-scale/" target="_blank" rel="noopener noreferrer">European Avalanche Danger Scale ↗</a>`;
  danger.showModal();
}

function photoViewer(tour, index, onChange) {
  viewer.innerHTML = `
    ${closeButton('Close photo viewer')}
    <figure>
      <img draggable="false" alt="">
      <figcaption aria-live="polite"></figcaption>
    </figure>
    <button class="view-prev" aria-label="Previous photo">${icon('left')}</button>
    <button class="view-next" aria-label="Next photo">${icon('right')}</button>`;
  const image = viewer.querySelector('img');
  function move(step) {
    index = (index + step + tour.photos.length) % tour.photos.length;
    image.src = photoUrl(tour, index);
    image.alt = tour.photos[index];
    viewer.querySelector('figcaption').textContent =
      `${index + 1} / ${tour.photos.length}  ·  ${tour.photos[index]}`;
    onChange(index);
  }
  viewer.querySelector('.view-prev').onclick = () => move(-1);
  viewer.querySelector('.view-next').onclick = () => move(1);
  viewer.onkeydown = event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  let start;
  image.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    image.setPointerCapture(event.pointerId);
    start = { x: event.clientX, y: event.clientY };
  };
  image.onpointerup = event => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > Math.max(40, Math.abs(event.clientY - start.y))) move(-Math.sign(dx));
    start = null;
  };
  image.onpointercancel = () => { start = null; };
  move(0);
  viewer.showModal();
}

function stat(symbol, value, label) {
  return `<div class="stat"><strong>${icon(symbol)}${escapeText(value)}</strong><span>${label}</span></div>`;
}

function details(tour) {
  const fields = [
    ['Start altitude', metres(tour.startAltitudeM)], ['Max altitude', metres(tour.altitudeM)],
    ['Max slope', `${tour.maxSlope}°`], ['Distance', `${tour.distanceKm} km`],
    ['Tour time', tour.time], ['Aspect', tour.aspect]
  ];
  return `
    <div class="details">
      <h2>About me</h2>
      <p>${escapeText(tour.bio)}</p>
      <dl>${fields.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeText(value)}</dd></div>`).join('')}</dl>
      <h3 class="map-heading">${icon('pin')} ${escapeText(tour.location)}</h3>
      <button class="map-preview map-surface" aria-haspopup="dialog" aria-label="Expand area map of ${escapeText(tour.location)}">
        <span class="map-scale">10 km</span>
        ${icon('expand')}
      </button>
      <button class="detail-photo" data-photo="1" aria-label="Enlarge second photo">
        <img src="${photoUrl(tour, 1)}" alt="${escapeText(tour.photos[1])}" loading="lazy" draggable="false">
        ${icon('expand')}
      </button>
      <h3>${icon('snow')} Snow</h3>
      <p>${escapeText(tour.snow)}</p>
      <h3>${icon('view')} Views</h3>
      <p>${escapeText(tour.view)}</p>
      <button class="detail-photo" data-photo="2" aria-label="Enlarge third photo">
        <img src="${photoUrl(tour, 2)}" alt="${escapeText(tour.photos[2])}" loading="lazy" draggable="false">
        ${icon('expand')}
      </button>
      <h3>${escapeText(tour.prompt)}</h3>
      <p>${escapeText(tour.answer)}</p>
      <button class="to-top secondary">${icon('up')} Back to photos</button>
    </div>`;
}

export function buildProfile(tour, number) {
  const card = document.createElement('article');
  const reviewing = number === undefined;
  const level = dangerLevel(tour.avalancheTomorrow);
  const title = escapeText(tour.name);
  card.className = 'card';
  card.setAttribute('aria-label', reviewing ? tour.name : `Tour ${number} of ${ROUND_SIZE}, ${tour.name}`);
  card.innerHTML = `
    <div class="scroll" tabindex="0" role="region" aria-label="Scrollable tour profile">
      <div class="cover">
        <div class="photo">
          <img class="hero" src="${photoUrl(tour)}" alt="${escapeText(tour.photos[0])}" draggable="false" fetchpriority="${number === 1 ? 'high' : 'auto'}">
          <div class="photo-bars" aria-hidden="true">${tour.photos.map(() => '<i></i>').join('')}</div>
          ${reviewing ? '' : `<div class="position">${icon('stack')} ${number} / ${ROUND_SIZE}</div>`}
          <button class="photo-nav prev" aria-label="Previous photo">${icon('left')}</button>
          <button class="photo-nav next" aria-label="Next photo">${icon('right')}</button>
          <button class="open-map" aria-haspopup="dialog" aria-label="Map of ${escapeText(tour.location)}">${icon('map')} Map</button>
          <button class="expand" aria-label="View full photo" title="View full photo">${icon('expand')}</button>
          <span class="sr-only photo-count" aria-live="polite"></span>
          <div class="identity">
            <div>
              <h1>${title} <span title="Maximum slope"><span class="sr-only">Max slope </span>${escapeText(tour.maxSlope)}°</span></h1>
              <p>${icon('pin')} ${escapeText(tour.location)}</p>
            </div>
            <button class="open-profile" aria-label="Read full profile" title="Read full profile">${icon('up')}</button>
          </div>
        </div>
        <div class="facts">
          <div class="stats">
            ${stat('snow', `${tour.freshSnowCm} cm`, 'Fresh snow')}
            ${stat('ascent', metres(tour.ascentM), 'Ascent')}
            ${stat('mountain', metres(tour.altitudeM), 'Max altitude')}
            ${stat('view', `${tour.views}/10`, 'Views')}
          </div>
          <button class="risk" aria-haspopup="dialog">
            ${icon('warning')}
            <span class="risk-text"><strong>Avalanche risk</strong><small>Tomorrow</small></span>
            ${rating(level)}
            ${icon('right')}
          </button>
        </div>
      </div>
      ${details(tour)}
    </div>
    <span class="stamp yes" aria-hidden="true">Like</span>
    <span class="stamp no" aria-hidden="true">Pass</span>`;

  let current = 0;
  const find = selector => card.querySelector(selector);
  const scroll = find('.scroll');
  const image = find('.hero');
  const bars = card.querySelectorAll('.photo-bars i');
  function select(index) {
    current = (index + tour.photos.length) % tour.photos.length;
    image.src = photoUrl(tour, current);
    image.alt = tour.photos[current];
    image.style.setProperty('--cover-y', current === 0 && tour.coverY != null ? `${tour.coverY}%` : '');
    bars.forEach((bar, i) => bar.classList.toggle('selected', i === current));
    find('.photo-count').textContent = `Photo ${current + 1} of ${tour.photos.length}`;
  }
  select(0);
  find('.prev').onclick = () => select(current - 1);
  find('.next').onclick = () => select(current + 1);
  find('.expand').onclick = () => photoViewer(tour, current, select);
  find('.risk').onclick = () => showDanger(tour);
  attachMap(card, tour);
  for (const button of card.querySelectorAll('[data-photo]')) {
    button.onclick = () => photoViewer(tour, Number(button.dataset.photo), select);
  }
  const jump = top => scroll.scrollTo({ top, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  const toggle = find('.open-profile');
  const profileStart = () => find('.photo').offsetHeight - find('.identity').offsetHeight;
  const inProfile = () => scroll.scrollTop >= profileStart() * 0.75;
  scroll.addEventListener('scroll', () => {
    const open = inProfile();
    if (open === toggle.classList.contains('returning')) return;
    toggle.classList.toggle('returning', open);
    toggle.title = open ? 'Back to photos' : 'Read full profile';
    toggle.setAttribute('aria-label', toggle.title);
  }, { passive: true });
  toggle.onclick = event => {
    if (!event.detail) scroll.focus({ preventScroll: true });
    jump(inProfile() ? 0 : profileStart());
  };
  find('.to-top').onclick = () => {
    find('.open-profile').focus({ preventScroll: true });
    jump(0);
  };
  return card;
}
