import { MAP_KM, mapPoint } from './geo.js';

export const metres = value => value.toLocaleString('en-US') + ' m';
const dialog = document.querySelector('#area');
const view = dialog.querySelector('.map-window');
const scale = dialog.querySelector('.map-scale');
const zoomIn = dialog.querySelector('#zoom-in');
const zoomOut = dialog.querySelector('#zoom-out');
const maxZoom = 3;
let zoom = 1, x = 0, y = 0;

function terrain(tour) {
  const layer = document.createElement('span');
  layer.className = 'map-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `
    <img alt="" loading="lazy" draggable="false" src="./assets/maps/${encodeURIComponent(tour.id)}.webp">
    <span class="map-pin"><svg class="icon"><use href="./assets/icons.svg#heart"/></svg></span>`;
  for (const [name, lat, lon] of tour.map.places) {
    const { x, y } = mapPoint(tour.map, lat, lon);
    const point = document.createElement('span');
    point.className = 'map-point';
    point.style.left = x * 100 + '%';
    point.style.top = y * 100 + '%';
    const label = document.createElement('span');
    label.textContent = name;
    label.className = 'map-place';
    point.append(label);
    layer.append(point);
  }
  return layer;
}

// Keep each dot at its geographic position. Try the four sides for its name,
// reserving space for the heart, controls and labels already placed.
function fitLabels(surface) {
  const bounds = surface.getBoundingClientRect();
  if (!bounds.width) return;
  const blocked = Array.from(surface.querySelectorAll('.map-pin,.map-scale,.map-controls,.map-preview>.icon'),
    el => el.getBoundingClientRect());
  const points = Array.from(surface.querySelectorAll('.map-point'), point => {
    const label = point.firstElementChild;
    const { left, top } = point.getBoundingClientRect();
    const { width, height } = label.getBoundingClientRect();
    blocked.push(new DOMRect(left - 3, top - 3, 6, 6));
    return { label, left, top, width, height };
  });
  for (const { label, left, top, width, height } of points) {
    const middle = Math.max(bounds.left + 6, Math.min(left - width / 2, bounds.right - width - 6));
    const options = [[middle, top - height - 7], [middle, top + 7],
      [left + 7, top - height / 2], [left - width - 7, top - height / 2]];
    const fit = options.map(([x, y]) => new DOMRect(x, y, width, height)).find(r =>
      left > bounds.left && left < bounds.right && top > bounds.top && top < bounds.bottom &&
      r.left >= bounds.left + 4 && r.right <= bounds.right - 4 &&
      r.top >= bounds.top + 4 && r.bottom <= bounds.bottom - 4 &&
      blocked.every(b => r.bottom + 3 <= b.top || r.top >= b.bottom + 3 ||
        r.left >= b.right + 3 || r.right + 3 <= b.left));
    label.style.visibility = fit ? 'visible' : 'hidden';
    if (fit) {
      label.style.transform = `translate(${fit.left - left}px,${fit.top - top}px)`;
      blocked.push(fit);
    }
  }
}

export function attachMap(card, tour) {
  const preview = card.querySelector('.map-preview');
  preview.prepend(terrain(tour));
  new ResizeObserver(() => fitLabels(preview)).observe(preview);
  document.fonts.ready.then(() => fitLabels(preview));
  preview.onclick = card.querySelector('.open-map').onclick = () => {
    dialog.querySelector('h2').textContent = tour.name;
    dialog.querySelector('#area-location').textContent = tour.location;
    dialog.querySelector('#area-start').textContent = metres(tour.startAltitudeM);
    dialog.querySelector('#area-ascent').textContent = metres(tour.ascentM);
    dialog.querySelector('#area-high').textContent = metres(tour.altitudeM);
    dialog.querySelector('details').open = false;
    dialog.querySelector('.source').href =
      `https://www.openstreetmap.org/#map=9/${tour.map.lat}/${tour.map.lon}`;
    view.setAttribute('aria-label', `Area map of ${tour.location}. Nearby places include ${tour.map.places.map(p => p[0]).join(', ')}.`);
    view.replaceChildren(preview.firstElementChild.cloneNode(true));
    dialog.showModal();
    dialog.scrollTop = 0;
    reset();
  };
}

// The square map always covers the window. Keep the labels and pin at
// reading size as the terrain expands, and stop at the edge of the data.
function draw() {
  if (!dialog.open) return;
  const size = zoom * view.clientWidth;
  const maxX = Math.max(0, (size - view.clientWidth) / 2);
  const maxY = Math.max(0, (size - view.clientHeight) / 2);
  x = Math.max(-maxX, Math.min(x, maxX));
  y = Math.max(-maxY, Math.min(y, maxY));
  const layer = view.firstElementChild;
  layer.style.width = size + 'px';
  layer.style.left = view.clientWidth / 2 + x + 'px';
  layer.style.top = view.clientHeight / 2 + y + 'px';
  const km = zoom < 1.65 ? 10 : 5;
  scale.textContent = km + ' km';
  scale.style.width = size * km / MAP_KM + 'px';
  zoomIn.disabled = zoom >= maxZoom;
  zoomOut.disabled = zoom <= 1;
  fitLabels(view.parentElement);
}

function reset() {
  x = y = 0;
  zoom = 1;
  draw();
}

function zoomBy(factor, anchorX = 0, anchorY = 0, dx = 0, dy = 0) {
  const next = Math.max(1, Math.min(maxZoom, zoom * factor));
  x = anchorX + dx + (x - anchorX) * next / zoom;
  y = anchorY + dy + (y - anchorY) * next / zoom;
  zoom = next;
  draw();
}

zoomIn.onclick = () => zoomBy(1.5);
zoomOut.onclick = () => zoomBy(1 / 1.5);
dialog.querySelector('#recenter').onclick = reset;
new ResizeObserver(draw).observe(view);
view.ondblclick = e => zoomBy(zoom === maxZoom ? 1 / maxZoom : 2,
  e.offsetX - view.clientWidth / 2, e.offsetY - view.clientHeight / 2);
view.onwheel = e => {
  if (!e.deltaY) return;
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.offsetX - view.clientWidth / 2, e.offsetY - view.clientHeight / 2);
};
dialog.onkeydown = e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  switch (e.key) {
    case '+': case '=': zoomIn.click(); break;
    case '-': zoomOut.click(); break;
    case 'Home': reset(); break;
    case 'ArrowLeft': x += 50; break;
    case 'ArrowRight': x -= 50; break;
    case 'ArrowUp': y += 50; break;
    case 'ArrowDown': y -= 50; break;
    default: return;
  }
  e.preventDefault();
  draw();
};

const fingers = new Map();
view.onpointerdown = e => {
  if (e.button !== 0 || fingers.size >= 2) return;
  view.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
};
view.onpointermove = e => {
  const before = fingers.get(e.pointerId);
  if (!before) return;
  fingers.set(e.pointerId, e);
  const other = [...fingers.values()].find(p => p !== e);
  if (other) {
    const distance = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
    // Scale around the old midpoint, then follow the moving midpoint.
    const bounds = view.getBoundingClientRect();
    zoomBy(distance(e) / Math.max(1, distance(before)),
      (other.clientX + before.clientX - bounds.left - bounds.right) / 2,
      (other.clientY + before.clientY - bounds.top - bounds.bottom) / 2,
      (e.clientX - before.clientX) / 2, (e.clientY - before.clientY) / 2);
  } else {
    x += e.clientX - before.clientX;
    y += e.clientY - before.clientY;
    draw();
  }
};
view.onlostpointercapture = e => fingers.delete(e.pointerId);
dialog.addEventListener('close', () => fingers.clear());
