// Builds the year-in-review slides. Colours, layouts and wording are drawn from a
// seeded random generator: a new seed gives a new edit of the same year.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SEASONS = [['Winter', '❄️', [11, 0, 1]], ['Spring', '🌷', [2, 3, 4]], ['Summer', '☀️', [5, 6, 7]], ['Autumn', '🍂', [8, 9, 10]]];
const MAX_MEMORY_SLIDES = 36;

// [background, text, accent]
const PALETTES = [
  ['#2438e8', '#fff7ea', '#ffc22e'], ['#ff4b33', '#25062e', '#fff7ea'], ['#ffc22e', '#25062e', '#2438e8'],
  ['#3b1150', '#fff7ea', '#ff8fc7'], ['#7be0b0', '#10233f', '#2438e8'], ['#ff8fc7', '#3b1150', '#fff7ea'],
  ['#0f4c45', '#f2ffe9', '#c6f45d'], ['#c6f45d', '#14310f', '#6a2cff'], ['#6a2cff', '#fbf6ff', '#c6f45d'],
  ['#8fd3ff', '#0b2147', '#ff4b33'], ['#7a1230', '#ffeede', '#ffb08a'], ['#ffd9c2', '#4a1608', '#e8462a'],
  ['#101a5c', '#eef1ff', '#5ff2e0'], ['#ff7a1a', '#2a0f02', '#fff7ea'],
];
const PATTERNS = ['rings', 'dots', 'stripes', 'hearts', 'checks', 'sun', 'plain'];

import { addHistorySlides } from './story-history.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const dayOf = (item) => String(item.date || '').slice(0, 10);
export const monthOf = (item) => Number(dayOf(item).slice(5, 7)) - 1;
export const prettyDay = (item) => `${Number(dayOf(item).slice(8, 10))} ${MONTHS[monthOf(item)]}`;
export const plural = (count, one, many) => (count === 1 ? one : many);

export function photoTag(path, alt) {
  return `<img data-photo="${esc(path)}" alt="${esc(alt)}" />`;
}

export function print(item, extraClass = '') {
  return `<figure class="print ${extraClass}">${item.photo ? photoTag(item.photo, item.name || 'Memory') : '<span class="print-blank">❤</span>'}</figure>`;
}

function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deals the options in random order and reshuffles only once all have been used.
export function deck(options, random) {
  let cards = [];
  return (fits = () => true) => {
    let at = cards.findIndex(fits);
    if (at < 0) {
      const fresh = [...options];
      for (let i = fresh.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
      }
      cards = cards.concat(fresh);
      at = cards.findIndex(fits);
    }
    return cards.splice(at, 1)[0];
  };
}

function sample(items, max) {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.round((i * (items.length - 1)) / (max - 1))]);
}

const title = (item) => esc(item.name || 'A good day');
const saved = (item) => `<p class="by">Saved by ${esc(item.addedBy || 'someone')}</p>`;
const note = (item) => (item.message ? `<p class="note">${esc(item.message)}</p>` : '');
const stamp = (item) => `<p class="stamp">${prettyDay(item)}</p>`;

// Each layout shows one memory in its own way.
const LAYOUTS = {
  polaroid: (m, r) => `${stamp(m)}${print(m, `hero tilt-${Math.floor(r() * 4)}`)}<h2 class="title">${title(m)}</h2>${note(m)}${saved(m)}`,
  fullBleed: (m) => `<div class="bleed">${photoTag(m.photo, m.name || 'Memory')}</div>
    <div class="caption">${stamp(m)}<h2 class="title">${title(m)}</h2>${note(m)}</div>`,
  quote: (m) => `<p class="quote-mark">“</p><blockquote>${esc(m.message)}</blockquote>
    ${m.photo ? `<div class="bubble">${photoTag(m.photo, '')}</div>` : ''}<h2 class="title">${title(m)}</h2><p class="by">${prettyDay(m)}, ${esc(m.addedBy || 'someone')}</p>`,
  porthole: (m) => `<h2 class="headline">${title(m)}</h2><div class="porthole">${photoTag(m.photo, m.name || 'Memory')}</div>${stamp(m)}${note(m)}`,
  arch: (m) => `<div class="arch">${photoTag(m.photo, m.name || 'Memory')}</div><h2 class="title">${title(m)}</h2>${stamp(m)}${note(m)}`,
  postcard: (m) => `<div class="postcard">${print(m, 'card-photo')}<p class="hand">${esc(m.message || m.name || '')}</p><p class="by">${prettyDay(m)}, ${esc(m.addedBy || 'someone')}</p></div>
    <h2 class="title">${title(m)}</h2>`,
  bigDate: (m) => `<h2 class="giant">${Number(dayOf(m).slice(8, 10))}</h2><p class="headline">${MONTHS[monthOf(m)]}</p>
    ${m.photo ? print(m, 'small tilt-1') : ''}<h3 class="title">${title(m)}</h3>${note(m)}`,
  words: (m) => `${stamp(m)}<h2 class="headline huge">${title(m)}</h2>${note(m)}${saved(m)}`,
};

export function buildSlides(year, items, { seed, getUserPhoto, history = [] }) {
  const random = randomFrom(seed);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const nextPalette = deck(PALETTES, random);
  const nextPattern = deck(PATTERNS, random);
  const nextLayout = deck(Object.keys(LAYOUTS), random);
  const slides = [];
  const add = (html, seconds = 6) => {
    const previous = slides[slides.length - 1];
    slides.push({ html, seconds, colors: nextPalette((p) => p[0] !== previous?.colors[0]), pattern: nextPattern() });
  };
  const memory = (m) => {
    const layout = nextLayout((name) => {
      if (['fullBleed', 'porthole', 'arch'].includes(name)) return Boolean(m.photo);
      if (name === 'quote') return Boolean(m.message);
      if (name === 'words') return !m.photo;
      return true;
    });
    add(LAYOUTS[layout](m, random), (m.message || '').length > 120 ? 9 : 6);
  };

  const withPhoto = items.filter((m) => m.photo);
  const shuffled = deck(withPhoto, random);
  const somePhotos = (count) => Array.from({ length: Math.min(count, withPhoto.length) }, () => shuffled());
  const perMonth = MONTHS.map((_, month) => items.filter((m) => monthOf(m) === month));
  const top = Math.max(...perMonth.map((list) => list.length));
  const busiest = perMonth.findIndex((list) => list.length === top);
  const first = items[0];
  const last = items[items.length - 1];

  add(`<h2 class="mega">${pick([`Our<br>${year}`, `Hello,<br>${year}`, `${year}<br>was ours`, `All of<br>${year}`])}</h2>
    <p class="lead">${pick(['The year in photos and little notes.', 'Press play and look back.', 'All the days we wanted to keep.'])}</p>
    <button type="button" class="story-cta" data-story="play">Play our year</button>`, 6);

  if (items.length) add(`<div class="collage">${somePhotos(4).map((m, i) => print(m, `tilt-${i}`)).join('')}</div>
    <h2 class="giant">${items.length}</h2><p class="lead">${plural(items.length, 'memory', 'memories')} saved in ${year}</p>`);

  const stats = [];
  stats.push(() => add(`<h2 class="headline">${MONTHS[busiest]} was our fullest month</h2><p class="lead">${top} ${plural(top, 'memory', 'memories')}</p>
    <ol class="months">${perMonth.map((list, month) => `<li class="${list.length === top ? 'best' : ''}" title="${MONTHS[month]}: ${list.length}"><span style="height:${(list.length / top) * 100}%"></span><small>${MONTHS[month][0]}</small></li>`).join('')}</ol>`));

  const authors = Object.entries(items.reduce((acc, m) => {
    const name = m.addedBy || 'Someone';
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);
  stats.push(() => add(`<h2 class="headline">Our memory keepers</h2><ul class="keepers">${authors.slice(0, 4).map(([name, count]) => {
    const avatar = getUserPhoto(name);
    return `<li><span class="face">${avatar ? photoTag(avatar, '') : esc(name.slice(0, 1).toUpperCase())}</span><strong>${esc(name)}</strong><b>${count}</b></li>`;
  }).join('')}</ul>`));

  const seasons = SEASONS.map(([name, icon, months]) => [name, icon, items.filter((m) => months.includes(monthOf(m))).length]);
  const bestSeason = [...seasons].sort((a, b) => b[2] - a[2])[0];
  stats.push(() => add(`<h2 class="headline">${bestSeason[0]} had the most to tell</h2><ul class="seasons">${seasons.map(([name, icon, count]) => `<li class="${name === bestSeason[0] ? 'best' : ''}"><span>${icon}</span><b>${count}</b>${name}</li>`).join('')}</ul>`));

  const perDay = WEEKDAYS.map((_, day) => items.filter((m) => new Date(`${dayOf(m)}T12:00:00Z`).getUTCDay() === day).length);
  const favourite = perDay.indexOf(Math.max(...perDay));
  if (perDay[favourite] > 1) {
    stats.push(() => add(`<p class="lead">Our lucky day was</p><h2 class="headline huge">${WEEKDAYS[favourite]}</h2><p class="lead">${perDay[favourite]} memories happened on one</p>`));
  }

  const words = items.reduce((sum, m) => sum + String(m.message || '').split(/\s+/).filter(Boolean).length, 0);
  if (words > 10) {
    stats.push(() => add(`<p class="lead">We wrote</p><h2 class="giant">${words}</h2><p class="lead">words to each other in our notes</p>`));
  }

  if (items.length > 2) {
    const gaps = items.slice(1).map((m, i) => ({ from: items[i], to: m, days: Math.round((Date.parse(dayOf(m)) - Date.parse(dayOf(items[i]))) / 86400000) }));
    const gap = gaps.sort((a, b) => b.days - a.days)[0];
    if (gap.days > 20) {
      stats.push(() => add(`<p class="lead">Our quietest stretch lasted</p><h2 class="giant">${gap.days}</h2><p class="lead">days, until “${title(gap.to)}”</p>`));
    }
  }

  const nextStat = deck(stats, random);
  let statsLeft = stats.length;
  const stat = () => { if (statsLeft > 0) { statsLeft -= 1; nextStat()(); } };
  if (items.length) { stat(); stat(); }

  addHistorySlides(history, { year, add, pick, random });

  if (items.length) add(`<p class="lead">It started with</p>${print(first, 'hero tilt-0')}<h2 class="title">${title(first)}</h2>${stamp(first)}`);

  // Month by month, with the remaining numbers slipped in between.
  const shown = sample(items, MAX_MEMORY_SLIDES);
  MONTHS.forEach((monthName, month) => {
    const list = shown.filter((m) => monthOf(m) === month);
    if (!list.length) return;
    const photos = perMonth[month].filter((m) => m.photo).slice(0, 3);
    add(`<h2 class="headline huge">${monthName}</h2>
      <div class="${pick(['pile', 'strip', 'collage'])}">${photos.map((m, i) => print(m, `tilt-${i}`)).join('')}</div>
      <p class="lead">${perMonth[month].length} ${plural(perMonth[month].length, 'memory', 'memories')}</p>`, 4);
    list.forEach(memory);
    if (random() < 0.45) stat();
  });
  if (!items.length) {
    add(`<h2 class="headline">That was ${year}</h2>
      <p class="lead">Add some memories to see photos and notes here too.</p>
      <button type="button" class="story-cta" data-story="restart">Watch a new mix</button>`);
    return slides;
  }
  while (statsLeft > 0) stat();

  const flashback = pick(withPhoto.length ? withPhoto : items);
  add(`<p class="headline">${pick(['One more time', 'Remember this?', 'Worth a second look'])}</p>${print(flashback, 'hero tilt-2')}<h2 class="title">${title(flashback)}</h2>${stamp(flashback)}`);
  if (withPhoto.length > 3) {
    add(`<h2 class="headline">Our ${year}, all together</h2><div class="mosaic">${somePhotos(12).map((m) => `<div>${photoTag(m.photo, m.name || 'Memory')}</div>`).join('')}</div>`, 8);
  }
  add(`<div class="bookends">${print(first, 'tilt-0')}${print(last, 'tilt-1')}</div>
    <h2 class="headline">From ${prettyDay(first)} to ${prettyDay(last)}</h2>
    <p class="lead">${pick([`Here's to ${year + 1}.`, `See you in ${year + 1}.`, 'Thank you for this year.'])}</p>
    <button type="button" class="story-cta" data-story="restart">Watch a new mix</button>`);
  return slides;
}
