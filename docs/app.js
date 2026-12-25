import { deal, decide, undo, matches, swipeDirection, validRound, ROUND_SIZE, STORE_KEY } from './round.js';
import { buildProfile, closeButton, escapeText, icon, photoUrl } from './profile.js?v=2';

const $ = selector => document.querySelector(selector);
const stack = $('#stack');
const game = $('#game');
const results = $('#results');
const review = $('#review');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let tours, byId, round;
let busy = false;
let gesture;

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(round));
  } catch {
    // The full game still works in memory when storage is disabled.
  }
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (validRound(saved, tours)) return saved;
  } catch {
    // Ignore unavailable storage and incomplete saves.
  }
  return deal(tours);
}

function say(message) {
  $('#announce').textContent = message;
}

function updateHeader() {
  const count = matches(round).length;
  $('#match-count').textContent = count;
  $('#matches').disabled = false;
  $('#matches').setAttribute('aria-label', `Matches, ${count}`);
  $('#undo').disabled = round.choices.length === 0;
}

function cardAt(index) {
  return buildProfile(byId.get(round.deck[index]), index + 1);
}

function behind(index) {
  const card = cardAt(index);
  card.classList.add('behind');
  card.inert = true;
  return card;
}

function showDeck({ focus = false } = {}) {
  const index = round.choices.length;
  results.hidden = true;
  game.hidden = false;
  $('#matches').removeAttribute('aria-current');
  if (stack.dataset.tour !== round.deck[index]) {
    const card = cardAt(index);
    stack.replaceChildren(card);
    if (index + 1 < ROUND_SIZE) stack.prepend(behind(index + 1));
    stack.dataset.tour = round.deck[index];
  }
  if (focus) {
    window.scrollTo(0, 0);
    stack.querySelector('.card:last-child .scroll').focus({ preventScroll: true });
  }
}

function reviewMatch(id) {
  const tour = byId.get(id);
  review.innerHTML = `<div class="review-heading">${icon('heart')} Your match</div>${closeButton('Back to matches')}`;
  review.append(buildProfile(tour));
  review.setAttribute('aria-label', `Matched tour, ${tour.name}`);
  review.showModal();
}

function showMatches({ focus = true } = {}) {
  const finished = round.choices.length === ROUND_SIZE;
  const liked = matches(round);
  const title = liked.length ? 'Your matches' : finished ? 'No sparks this round' : 'No matches yet';
  const subtitle = liked.length
    ? finished ? `You fell for ${liked.length} out of ${ROUND_SIZE} lines.`
      : `${round.choices.length} of ${ROUND_SIZE} tours swiped.${liked.length === 1 ? ' One caught your eye.' : ''}`
    : finished ? 'High standards. We respect that.' : 'Swipe right on a tour and it’ll appear here.';
  game.hidden = true;
  results.hidden = false;
  $('#matches').setAttribute('aria-current', 'page');
  results.innerHTML = `
    <div class="summary">
      <div class="summary-mark">${icon('heart')}</div>
      <h1 id="results-title" tabindex="-1">${title}</h1>
      <p>${subtitle}</p>
      <ul class="match-list">
        ${liked.map(id => {
          const tour = byId.get(id);
          return `<li><button data-match="${escapeText(id)}">
            <img src="${photoUrl(tour)}" alt="" style="object-position:${escapeText(tour.photos[0].focus)}">
            <span class="match-info">
              <strong>${escapeText(tour.name)} <span>${escapeText(tour.maxSlope)}°</span></strong>
              <small>${escapeText(tour.location)}</small>
            </span>
            ${icon('right')}
          </button></li>`;
        }).join('')}
      </ul>
      <div class="summary-actions">
        <button class="primary" id="continue">${finished ? icon('rotate') + ' Play again' : icon('back') + ' Keep swiping'}</button>
        ${finished ? `<button id="undo-final" class="secondary">${icon('undo')} Undo last swipe</button>` : ''}
      </div>
    </div>`;
  for (const button of results.querySelectorAll('[data-match]')) {
    button.onclick = () => reviewMatch(button.dataset.match);
  }
  $('#continue').onclick = () => {
    if (finished) {
      round = deal(tours, round.deck[0]);
      save();
      updateHeader();
    }
    showDeck({ focus: true });
  };
  if (finished) $('#undo-final').onclick = rewind;
  window.scrollTo(0, 0);
  if (focus) $('#results-title').focus({ preventScroll: true });
}

function rewind() {
  if (busy || gesture || !round?.choices.length) return;
  const wasComplete = round.choices.length === ROUND_SIZE;
  const from = round.choices.at(-1) ? 1 : -1;
  round = undo(round);
  save();
  updateHeader();
  showDeck({ focus: wasComplete || $('#undo').disabled });
  if (!reducedMotion.matches) {
    stack.lastElementChild.animate([
      { transform: `translateX(${from * 45}%) rotate(${from * 8}deg)`, opacity: 0.1 },
      { transform: 'none', opacity: 1 }
    ], { duration: 230, easing: 'ease-out' });
  }
  say(`Swipe undone. ${byId.get(round.deck[round.choices.length]).name} is back.`);
}

function stamp(card, dx) {
  const strength = Math.min(1, Math.abs(dx) / 85);
  card.querySelector('.yes').style.opacity = dx > 0 ? strength : 0;
  card.querySelector('.no').style.opacity = dx < 0 ? strength : 0;
}

function resetDrag(card) {
  card.classList.remove('dragging');
  card.style.transform = '';
  stamp(card, 0);
  stack.classList.remove('revealing');
}

async function vote(direction) {
  if (busy || gesture || game.hidden || !round || $('dialog[open]')) return;
  busy = true;
  const card = stack.lastElementChild;
  const name = byId.get(round.deck[round.choices.length]).name;
  const hadFocus = card.contains(document.activeElement);
  round = decide(round, direction > 0);
  save();
  updateHeader();
  stack.classList.add('revealing');
  card.classList.remove('dragging');
  stamp(card, direction * 110);

  if (!reducedMotion.matches) {
    const motion = card.animate([
      { transform: getComputedStyle(card).transform, opacity: 1 },
      { transform: `translate(${direction * 120}%, 4%) rotate(${direction * 16}deg)`, opacity: 0 }
    ], { duration: 250, easing: 'cubic-bezier(.36,.02,.72,.56)', fill: 'forwards' });
    await motion.finished.catch(() => {});
  }

  card.remove();
  const index = round.choices.length;
  stack.classList.remove('revealing');
  if (index === ROUND_SIZE) {
    delete stack.dataset.tour;
    showMatches();
    say(`Round complete. ${matches(round).length} matches.`);
  } else {
    const next = stack.lastElementChild;
    next.inert = false;
    next.classList.remove('behind');
    stack.dataset.tour = round.deck[index];
    if (index + 1 < ROUND_SIZE) stack.prepend(behind(index + 1));
    if (hadFocus) next.querySelector('.scroll').focus({ preventScroll: true });
    const tour = byId.get(round.deck[index]);
    say(`${direction > 0 ? 'Liked' : 'Passed'} ${name}. Tour ${index + 1} of ${ROUND_SIZE}. ${tour.name}, ${tour.maxSlope} degrees.`);
  }
  busy = false;
}

// Capture the original control so a tap on a gallery arrow remains a click.
// Native vertical panning cancels this gesture through pointercancel.
let blockClickUntil = 0;
stack.addEventListener('pointerdown', event => {
  if (busy || gesture || !event.isPrimary || event.button !== 0) return;
  const card = event.target.closest('.card');
  if (!card || card.inert) return;
  const target = event.target.closest('button, a, summary') || card.querySelector('.scroll');
  target.setPointerCapture(event.pointerId);
  blockClickUntil = 0;
  gesture = {
    card, id: event.pointerId, x: event.clientX, y: event.clientY,
    lastX: event.clientX, lastTime: event.timeStamp, velocity: 0, width: card.offsetWidth
  };
});

stack.addEventListener('pointermove', event => {
  const g = gesture;
  if (!g || g.id !== event.pointerId) return;
  const dx = event.clientX - g.x;
  const dy = event.clientY - g.y;
  if (!g.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 7) {
    g.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
  }
  if (g.axis !== 'x') return;
  const delta = event.timeStamp - g.lastTime;
  if (delta > 0) {
    g.velocity = (event.clientX - g.lastX) / delta;
    g.lastTime = event.timeStamp;
    g.lastX = event.clientX;
  }
  g.card.classList.add('dragging');
  stack.classList.add('revealing');
  const angle = reducedMotion.matches ? 0 : dx / g.width * 14;
  g.card.style.transform = `translate(${dx}px, ${dy * 0.25}px) rotate(${angle}deg)`;
  stamp(g.card, dx);
});

function release(event) {
  const g = gesture;
  if (!g || event.pointerId !== g.id) return;
  gesture = undefined;
  if (g.axis) blockClickUntil = performance.now() + 400;
  if (g.axis !== 'x') return;
  const speed = event.timeStamp - g.lastTime < 100 ? g.velocity : 0;
  const direction = event.type === 'pointerup'
    ? swipeDirection(event.clientX - g.x, event.clientY - g.y, speed, g.width)
    : 0;
  if (direction) vote(direction);
  else resetDrag(g.card);
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stack.addEventListener(type, release);
}
stack.addEventListener('click', event => {
  if (busy || (event.detail && performance.now() < blockClickUntil)) {
    event.stopPropagation();
    event.preventDefault();
  }
}, true);

$('#help').onclick = () => {
  if (!busy && !gesture) $('#guide').showModal();
};
$('#matches').onclick = () => {
  if (busy || gesture || !round) return;
  if (results.hidden) showMatches();
  else if (round.choices.length < ROUND_SIZE) showDeck({ focus: true });
  else $('#results-title').focus();
};
$('#pass').onclick = () => vote(-1);
$('#like').onclick = () => vote(1);
$('#undo').onclick = rewind;

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-close]')) dialog.close();
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
      !round || busy || gesture || $('dialog[open]')) return;
  if (event.key.toLowerCase() === 'z' && (results.hidden || round.choices.length === ROUND_SIZE)) {
    if (!event.repeat) rewind();
    return;
  }
  if (!results.hidden) {
    if (event.key === 'Escape' && round.choices.length < ROUND_SIZE) showDeck({ focus: true });
    return;
  }
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    if (!event.repeat) vote(event.key === 'ArrowLeft' ? -1 : 1);
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Escape') {
    const card = stack.lastElementChild;
    const scroll = card.querySelector('.scroll');
    if (!scroll.scrollTop && event.key !== 'Escape') {
      event.preventDefault();
      card.querySelector('.open-profile').click();
    } else if (event.key === 'Escape') {
      card.querySelector('.to-top').click();
    }
  }
});

async function start() {
  try {
    const response = await fetch('./tours.json?v=2', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Tours unavailable (${response.status})`);
    tours = await response.json();
    byId = new Map(tours.map(tour => [tour.id, tour]));
    round = restore();
    save();
    updateHeader();
    if (round.choices.length === ROUND_SIZE) showMatches({ focus: false });
    else showDeck();
    $('#loading').hidden = true;
  } catch (error) {
    console.error(error);
    game.hidden = true;
    $('#matches').disabled = true;
    $('#loading').innerHTML = '<p>Couldn’t load the ski tours. Check your connection and try again.</p><button class="primary">Try again</button>';
    $('#loading button').onclick = () => location.reload();
  }
}

start();
