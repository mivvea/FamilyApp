// Builds the year-in-review slides. Colours, layouts and wording are drawn from a
// seeded random generator: a new seed gives a new edit of the same year.

import { addHistorySlides } from './story-history.js';
import { addAlbumSlides, groupMemories } from './story-groups.js';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SEASONS = [['Winter', '❄️', [11, 0, 1]], ['Spring', '🌷', [2, 3, 4]], ['Summer', '☀️', [5, 6, 7]], ['Autumn', '🍂', [8, 9, 10]]];
const MAX_MEMORY_SLIDES = 36;

// [background, text, accent]
const PALETTES = [
  ['#7a1238', '#fff1f3', '#ff8fab'], ['#ffd6de', '#5c0b2c', '#d6336c'], ['#3b1150', '#fdf0ff', '#ff9ecb'],
  ['#c2185b', '#fff5f8', '#ffd166'], ['#ffe5d4', '#5a1a2b', '#e8556d'], ['#1b1038', '#f3ecff', '#c9a7ff'],
  ['#e8556d', '#2d0614', '#fff1e6'], ['#d9c8ff', '#2e1150', '#c2185b'], ['#4a0d26', '#ffe9dc', '#e8c473'],
  ['#ff9ebb', '#43061f', '#fff7ea'], ['#0f1e4a', '#eef1ff', '#ff8fab'], ['#fff3e2', '#6b1533', '#f0738f'],
];
const PATTERNS = ['rings', 'hearts', 'sun', 'petals', 'sparkles', 'bokeh', 'plain'];
// Short lines shown between chapters.
const LOVE_NOTES = [
  'The best part of these days was you.',
  'Ordinary days felt special with you.',
  'Some moments we get to keep forever.',
  'Wherever we went, we had each other.',
  'I would live this year with you again.',
  'Small moments, very big love.',
];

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
  heart: (m) => `<div class="heart-photo">${photoTag(m.photo, m.name || 'Memory')}</div><h2 class="title">${title(m)}</h2>${stamp(m)}${note(m)}`,
  locket: (m) => `<p class="divider">♥</p><div class="locket">${photoTag(m.photo, m.name || 'Memory')}</div><h2 class="title">${title(m)}</h2>${stamp(m)}${note(m)}`,
  moonlight: (m) => `<div class="moon">${photoTag(m.photo, m.name || 'Memory')}</div><h2 class="title">${title(m)}</h2>${note(m)}${stamp(m)}`,
  hanging: (m) => `<div class="hanging">${print(m, 'card-photo')}</div><h2 class="title">${title(m)}</h2>${stamp(m)}${note(m)}`,
  loveLetter: (m) => `<div class="letter"><span class="seal">♥</span><p class="script">${title(m)}</p><p class="diary">${esc(m.message)}</p>
    <p>${prettyDay(m)}, with love from ${esc(m.addedBy || 'someone')}</p></div>${m.photo ? print(m, 'small tilt-1') : ''}`,
};

export function listNames(names) {
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} others`] : names;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}` : shown[0] || '';
}

export function buildSlides(year, items, { seed, getUserPhoto, history = [], me = '', others = [] }) {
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
      if (['fullBleed', 'porthole', 'arch', 'heart', 'locket', 'moonlight', 'hanging'].includes(name)) return Boolean(m.photo);
      if (name === 'quote' || name === 'loveLetter') return Boolean(m.message);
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

  const together = others.length ? ` with ${esc(listNames(others))}` : ' together';
  add(`<div class="letter"><span class="seal">♥</span>
    <p class="script">${me ? `Dear ${esc(me)},` : 'My dear,'}</p>
    <p>${pick([`What a wonderful year it has been${together}.`, `This year was full of love, shared${together}.`, `Another beautiful year${together}.`])}</p>
    <p>${pick(["Let's fall in love with it all over again.", "Come, let's look back at it, slowly.", "Let's relive our favourite moments."])}</p>
    <button type="button" class="story-cta" data-story="play">Play our year</button></div>`, 8);
  const loveNote = deck(LOVE_NOTES, random);
  add(`<h2 class="mega">${pick([`Our<br>${year}`, `Us,<br>${year}`, `${year}<br>was ours`])}</h2><p class="divider">♥</p>
    <p class="lead">${pick(['A year in photos and little notes.', 'All the days we wanted to keep.', 'Our story, chapter by chapter.'])}</p>`, 5);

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
  const shown = sample(groupMemories(items), MAX_MEMORY_SLIDES);
  const album = addAlbumSlides(shown, { add, random });
  MONTHS.forEach((monthName, month) => {
    const list = shown.filter((m) => monthOf(m) === month);
    if (!list.length) return;
    const photos = perMonth[month].filter((m) => m.photo).slice(0, 3);
    add(`<h2 class="headline huge">${monthName}</h2>
      <div class="${pick(['pile', 'strip', 'collage'])}">${photos.map((m, i) => print(m, `tilt-${i}`)).join('')}</div>
      <p class="lead">${perMonth[month].length} ${plural(perMonth[month].length, 'memory', 'memories')}</p>`, 4);
    list.forEach((group) => (group.items.length > 1 ? album(group) : memory(group.items[0])));
    if (random() < 0.45) stat();
    if (random() < 0.3) add(`<p class="divider">♥</p><p class="script">${loveNote()}</p>`, 5);
  });
  const signature = `With love${me ? `, ${esc(me)}` : ''}`;
  if (!items.length) {
    add(`<h2 class="headline">That was ${year}</h2><p class="script">${signature}</p>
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
    <p class="lead">${pick([`Here's to ${year + 1}, together.`, `I can't wait for ${year + 1} with you.`, 'Thank you for this year.'])}</p>
    <p class="script">${signature}</p>
    <button type="button" class="story-cta" data-story="restart">Watch a new mix</button>`);
  return slides;
}
