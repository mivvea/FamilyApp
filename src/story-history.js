// Turns calendar history (trips, movies, dishes) into slides and lists.
// Everything with the same name is one item per year, counted in calendar days.
import { MONTHS, deck, esc, photoTag, plural, print } from './story-slides.js';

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
const shortDay = (key) => `${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
export const dayCount = (count) => `${count} ${plural(count, 'day', 'days')}`;

function ranges(days) {
  return days.reduce((list, day) => {
    const open = list[list.length - 1];
    if (open && day === nextDay(open.end)) open.end = day;
    else list.push({ start: day, end: day });
    return list;
  }, []);
}

export function when(entry, max = 3) {
  const text = entry.ranges.slice(0, max).map(({ start, end }) => (start === end ? shortDay(start) : `${shortDay(start)} to ${shortDay(end)}`)).join(', ');
  return entry.ranges.length > max ? `${text} and ${entry.ranges.length - max} more` : text;
}

export function normalizeHistory(entries) {
  const groups = new Map();
  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    const kind = KIND_NAMES[String(entry.type || entry.Type || '').trim().toLowerCase()];
    const start = localDay(entry.dateStart || entry.DateStart);
    if (!kind || !start) return;
    const end = localDay(entry.dateEnd || entry.DateEnd);
    const name = String(entry.name || entry.Name || 'Untitled').trim();
    // A range that crosses New Year counts in both years.
    for (let day = start, i = 0; i === 0 || (day <= end && i < 366); day = nextDay(day), i += 1) {
      const key = `${day.slice(0, 4)}:${kind}:${name.toLowerCase()}`;
      const group = groups.get(key) || { kind, name, photo: '', days: new Set() };
      group.photo = group.photo || entry.photo || entry.Photo || '';
      group.days.add(day);
      groups.set(key, group);
    }
  });

  return [...groups.values()].map(({ kind, name, photo, days }) => {
    const sorted = [...days].sort();
    return { kind, name, photo, dayKeys: sorted, days: sorted.length, ranges: ranges(sorted), date: `${sorted[0]}T12:00:00Z` };
  }).sort((a, b) => a.date.localeCompare(b.date));
}

function wall(list, shape, caption) {
  return `<ul class="wall ${shape}">${list.map((item) => `<li>${item.photo ? photoTag(item.photo, '') : '<span>❤</span>'}<small>${esc(item.name)}</small><small>${caption(item)}</small></li>`).join('')}</ul>`;
}

export function addHistorySlides(history, { year, add, pick, random }) {
  const of = (kind) => history.filter((entry) => entry.kind === kind);
  const trips = of('travel');
  const movies = of('movie');
  const dishes = of('dish');
  if (!history.length) return;

  const tripDays = new Set(trips.flatMap((trip) => trip.dayKeys)).size;
  const movieDays = movies.reduce((sum, movie) => sum + movie.days, 0);
  const counts = [
    [tripDays, plural(tripDays, 'day away together', 'days away together'), '✈️'],
    [movieDays, plural(movieDays, 'day of movies', 'days of movies'), '🎬'],
    [dishes.length, plural(dishes.length, 'dish we loved', 'dishes we loved'), '🍽️'],
  ].filter(([count]) => count);
  add(`<h2 class="headline">${pick([`Our ${year}, side by side`, 'Time well spent', 'Little things, together'])}</h2>
    <ul class="tally">${counts.map(([count, label, icon]) => `<li><span>${icon}</span><b>${count}</b>${label}</li>`).join('')}</ul>`, 7);

  if (trips.length) {
    const nextLook = deck(['card', 'window', 'ticket', 'heart'], random);
    add(`<p class="lead">${pick(['Hand in hand', 'Off we went, you and me', 'Everywhere felt like ours'])}</p>
      <h2 class="giant">${tripDays}</h2>
      <p class="lead">${plural(tripDays, 'day', 'days')} of travel, ${trips.length} ${plural(trips.length, 'place', 'places')}</p>`);
    trips.slice(0, 8).forEach((trip) => {
      const look = trip.photo ? nextLook() : 'ticket';
      const name = `<h2 class="title">${esc(trip.name)}</h2>`;
      const facts = `<p class="stamp">${dayCount(trip.days)}</p><p class="lead">${when(trip)}</p>`;
      if (look === 'card') add(`${print(trip, 'hero tilt-1')}${name}${facts}`);
      else if (look === 'window') add(`${name}<div class="porthole">${photoTag(trip.photo, trip.name)}</div>${facts}`);
      else if (look === 'heart') add(`<div class="heart-photo">${photoTag(trip.photo, trip.name)}</div>${name}${facts}`);
      else add(`<div class="ticket"><span>✈️</span>${name}<b>${dayCount(trip.days)}</b><p>${when(trip, 4)}</p></div>`);
    });
  }

  const byDays = (list) => [...list].sort((a, b) => b.days - a.days);

  if (movies.length) {
    const list = byDays(movies);
    add(`<h2 class="headline">${pick(['Cuddled up for movies', 'Lights low, film on', 'Our nights in'])}</h2>
      <p class="lead">${dayCount(movieDays)} of watching, ${movies.length} ${plural(movies.length, 'film', 'films')}</p>${wall(list.slice(0, 6), 'posters', (m) => dayCount(m.days))}`, 8);
    if (list[0].days > 1) {
      add(`<p class="lead">The one that stayed with us</p><h2 class="headline huge">${esc(list[0].name)}</h2>
        ${list[0].photo ? print(list[0], 'small tilt-2') : ''}<p class="lead">${dayCount(list[0].days)} of watching</p>`);
    }
  }

  if (dishes.length) {
    // A dish's "times" are the separate occasions, not the days.
    const list = [...dishes].sort((a, b) => b.ranges.length - a.ranges.length);
    const times = (dish) => `${dish.ranges.length} ${plural(dish.ranges.length, 'time', 'times')}`;
    if (list[0].ranges.length > 1) {
      add(`<p class="lead">Our dish of the year</p>${list[0].photo ? print(list[0], 'hero tilt-0') : ''}
        <h2 class="headline">${esc(list[0].name)}</h2><p class="lead">shared ${times(list[0])}</p>`);
    }
    add(`<h2 class="headline">${pick(['Dinners for us', 'Made with love', 'At our table'])}</h2>${wall(list.slice(0, 6), 'plates', times)}`, 8);
  }
}

export function historyList(history) {
  return HISTORY_KINDS.map(({ id, title, icon }) => {
    const entries = history.filter((entry) => entry.kind === id);
    if (!entries.length) return '';
    return `<h3 class="history-kind">${icon} ${title} (${entries.length})</h3>
      <ul class="history-rows">${entries.map((entry) => `<li>${entry.photo ? photoTag(entry.photo, '') : '<span>❤</span>'}
        <div><strong>${esc(entry.name)}</strong><span>${dayCount(entry.days)}</span><span class="muted">${when(entry, 6)}</span></div></li>`).join('')}</ul>`;
  }).join('');
}
