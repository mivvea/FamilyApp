// Turns calendar history (trips, movies, dishes) into slides and lists.
import { dayOf, deck, esc, photoTag, plural, prettyDay, print } from './story-slides.js';

export const HISTORY_KINDS = [
  { id: 'travel', title: 'Trips', icon: '✈️' },
  { id: 'movie', title: 'Movies', icon: '🎬' },
  { id: 'dish', title: 'Dishes', icon: '🍽️' },
];
const KIND_NAMES = { travel: 'travel', travels: 'travel', movie: 'movie', movies: 'movie', dish: 'dish', dishes: 'dish' };
const DAY_MS = 86400000;

// History is saved as moments in time, so use the viewer's calendar day.
function localDay(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime()) || date.getFullYear() < 1900) return '';
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

const nextDay = (key) => new Date(Date.parse(key) + DAY_MS).toISOString().slice(0, 10);

// The same thing on the same or following days counts once, over several days.
export function normalizeHistory(entries) {
  const sorted = (Array.isArray(entries) ? entries : []).map((entry) => {
    const start = localDay(entry.dateStart || entry.DateStart);
    const end = localDay(entry.dateEnd || entry.DateEnd);
    return {
      kind: KIND_NAMES[String(entry.type || entry.Type || '').trim().toLowerCase()],
      name: String(entry.name || entry.Name || 'Untitled').trim(),
      photo: entry.photo || entry.Photo || '',
      start,
      end: end > start ? end : start,
    };
  }).filter((entry) => entry.kind && entry.start).sort((a, b) => a.start.localeCompare(b.start));

  const merged = [];
  const latest = new Map();
  sorted.forEach((entry) => {
    const key = `${entry.kind}:${entry.name.toLowerCase()}`;
    const previous = latest.get(key);
    if (previous && entry.start <= nextDay(previous.end)) {
      if (entry.end > previous.end) previous.end = entry.end;
      previous.photo = previous.photo || entry.photo;
      return;
    }
    latest.set(key, entry);
    merged.push(entry);
  });
  return merged.map((entry) => ({
    ...entry,
    date: `${entry.start}T12:00:00Z`,
    days: Math.round((Date.parse(entry.end) - Date.parse(entry.start)) / DAY_MS) + 1,
  }));
}

export function when(entry) {
  return entry.days > 1 ? `${prettyDay(entry)} to ${prettyDay({ date: entry.end })}` : prettyDay(entry);
}

// Most repeated names first, each with one photo.
function favourites(entries) {
  const byName = new Map();
  entries.forEach((entry) => {
    const key = entry.name.toLowerCase();
    const found = byName.get(key) || { name: entry.name, photo: '', times: 0, date: entry.date };
    found.times += 1;
    found.photo = found.photo || entry.photo;
    byName.set(key, found);
  });
  return [...byName.values()].sort((a, b) => b.times - a.times);
}

function wall(list, shape) {
  return `<ul class="wall ${shape}">${list.map((item) => `<li>${item.photo ? photoTag(item.photo, '') : '<span>❤</span>'}<small>${esc(item.name)}</small></li>`).join('')}</ul>`;
}

export function addHistorySlides(history, { year, add, pick, random }) {
  const of = (kind) => history.filter((entry) => entry.kind === kind);
  const trips = of('travel');
  const movies = of('movie');
  const dishes = of('dish');
  if (!history.length) return;

  const counts = [
    [trips.length, plural(trips.length, 'trip', 'trips'), '✈️'],
    [movies.length, plural(movies.length, 'movie night', 'movie nights'), '🎬'],
    [dishes.length, plural(dishes.length, 'meal to remember', 'meals to remember'), '🍽️'],
  ].filter(([count]) => count);
  add(`<h2 class="headline">${pick([`What we did in ${year}`, 'Our calendar was busy', 'Beyond the photos'])}</h2>
    <ul class="tally">${counts.map(([count, label, icon]) => `<li><span>${icon}</span><b>${count}</b>${label}</li>`).join('')}</ul>`, 7);

  if (trips.length) {
    const nextLook = deck(['card', 'window', 'ticket'], random);
    add(`<p class="lead">${pick(['Bags packed', 'Off we went', 'Out of the house'])}</p>
      <h2 class="giant">${trips.reduce((sum, trip) => sum + trip.days, 0)}</h2>
      <p class="lead">${plural(trips.reduce((sum, trip) => sum + trip.days, 0), 'day', 'days')} of travel</p>`);
    trips.slice(0, 8).forEach((trip) => {
      const look = trip.photo ? nextLook() : 'ticket';
      const length = `${trip.days} ${plural(trip.days, 'day', 'days')}`;
      if (look === 'card') {
        add(`<p class="stamp">${when(trip)}</p>${print(trip, 'hero tilt-1')}<h2 class="title">${esc(trip.name)}</h2><p class="lead">${length}</p>`);
      } else if (look === 'window') {
        add(`<h2 class="headline">${esc(trip.name)}</h2><div class="porthole">${photoTag(trip.photo, trip.name)}</div><p class="stamp">${when(trip)}</p><p class="lead">${length}</p>`);
      } else {
        add(`<div class="ticket"><span>✈️</span><h2 class="title">${esc(trip.name)}</h2><p>${when(trip)}</p><b>${length}</b></div>`);
      }
    });
  }

  if (movies.length) {
    const list = favourites(movies);
    add(`<h2 class="headline">${pick(['Movie nights', 'Lights off, film on', 'On our screen'])}</h2>
      <p class="lead">${movies.length} ${plural(movies.length, 'screening', 'screenings')}</p>${wall(list.slice(0, 6), 'posters')}`, 8);
    if (list[0].times > 1) {
      add(`<p class="lead">We couldn't get enough of</p><h2 class="headline huge">${esc(list[0].name)}</h2>
        ${list[0].photo ? print(list[0], 'small tilt-2') : ''}<p class="lead">watched ${list[0].times} times</p>`);
    }
  }

  if (dishes.length) {
    const list = favourites(dishes);
    if (list[0].times > 1) {
      add(`<p class="lead">Our dish of the year</p>${list[0].photo ? print(list[0], 'hero tilt-0') : ''}
        <h2 class="headline">${esc(list[0].name)}</h2><p class="lead">on the table ${list[0].times} times</p>`);
    }
    add(`<h2 class="headline">${pick(['On the table', 'What we ate', 'From our kitchen'])}</h2>${wall(list.slice(0, 6), 'plates')}`, 8);
  }
}

export function historyList(history) {
  return HISTORY_KINDS.map(({ id, title, icon }) => {
    const entries = history.filter((entry) => entry.kind === id);
    if (!entries.length) return '';
    return `<h3 class="history-kind">${icon} ${title} (${entries.length})</h3>
      <ul class="history-rows">${entries.map((entry) => `<li>${entry.photo ? photoTag(entry.photo, '') : '<span>❤</span>'}
        <div><strong>${esc(entry.name)}</strong><span class="muted">${dayOf(entry) ? when(entry) : ''}</span></div></li>`).join('')}</ul>`;
  }).join('');
}
