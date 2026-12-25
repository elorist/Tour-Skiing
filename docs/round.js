export const ROUND_SIZE = 10;
export const STORE_KEY = 'skinder:round:v1';
export const levels = ['Unavailable', 'Low', 'Moderate', 'Considerable', 'High', 'Very high'];

function shuffled(ids) {
  const result = [...ids];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Open a first visit with the cover shot. Replays start on a different scenic line.
export function deal(tours, previous) {
  const ids = tours.map(tour => tour.id);
  if (ids.length < ROUND_SIZE || new Set(ids).size !== ids.length) {
    throw new Error('Provide at least ten tours, each with a unique ID');
  }
  const featured = tours.filter(tour => tour.views >= 9 && tour.id !== previous);
  const first = previous && featured.length
    ? featured[Math.floor(Math.random() * featured.length)].id
    : ids[0];
  const rest = shuffled(ids.filter(id => id !== first));
  return { deck: [first, ...rest.slice(0, ROUND_SIZE - 1)], choices: [] };
}

export function validRound(value, tours) {
  return Array.isArray(value?.deck) && value.deck.length === ROUND_SIZE &&
    new Set(value.deck).size === ROUND_SIZE &&
    value.deck.every(id => tours.some(tour => tour.id === id)) &&
    Array.isArray(value.choices) && value.choices.length <= ROUND_SIZE &&
    value.choices.every(choice => typeof choice === 'boolean');
}

export function matches(round) {
  return round.deck.filter((_, i) => round.choices[i] === true);
}

export function decide(round, like) {
  if (typeof like !== 'boolean' || round.choices.length >= round.deck.length) return round;
  return { ...round, choices: [...round.choices, like] };
}

export function undo(round) {
  return { ...round, choices: round.choices.slice(0, -1) };
}

// A slow, deliberate drag or a shorter flick counts. Vertical scrolling never does.
export function swipeDirection(dx, dy, velocity, width) {
  if (Math.abs(dy) > Math.abs(dx)) return 0;
  const longDrag = Math.abs(dx) >= Math.min(width * 0.26, 115);
  const flick = Math.abs(dx) >= 44 && Math.abs(velocity) > 0.55 && velocity * dx > 0;
  return longDrag || flick ? Math.sign(dx) : 0;
}

export function dangerLevel(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : 0;
}
