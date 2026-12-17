// Builds the year-in-review slides. Colours, layouts and wording are drawn from a
// seeded random generator: a new seed gives a new edit of the same year.

import { addHistorySlides } from './story-history.js';
import { addAlbumSlides, groupMemories } from './story-groups.js';
import { LAYOUTS, layoutFits, stamp, title } from './story-layouts.js';
import { statSlides } from './story-stats.js';
import { themeOf } from './story-themes.js';
import { MONTHS, deck, esc, listNames, monthOf, photoTag, plural, prettyDay, print, randomFrom, sample } from './story-utils.js';

const MAX_MEMORY_SLIDES = 36;

export function buildSlides(year, items, { seed, getUserPhoto, history = [], me = '', others = [], theme: themeId = 'classic', age = 0, since = '' }) {
  const theme = themeOf(themeId);
  const random = randomFrom(seed);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const nextPalette = deck(theme.palettes, random);
  const nextPattern = deck(theme.patterns, random);
  const nextLayout = deck(Object.keys(LAYOUTS), random);
  const slides = [];
  const add = (html, seconds = 6) => {
    const previous = slides[slides.length - 1];
    slides.push({ html, seconds, colors: nextPalette((p) => p[0] !== previous?.colors[0]), pattern: nextPattern() });
  };
  const memory = (m) => {
    const layout = nextLayout((name) => layoutFits(name, m));
    add(LAYOUTS[layout](m, random), (m.message || '').length > 120 ? 9 : 6);
  };

  const withPhoto = items.filter((m) => m.photo);
  const shuffled = deck(withPhoto, random);
  const somePhotos = (count) => Array.from({ length: Math.min(count, withPhoto.length) }, () => shuffled());
  const first = items[0];
  const last = items[items.length - 1];
  const signature = theme.signoff(me);

  const together = others.length ? ` with ${esc(listNames(others))}` : ' together';
  add(theme.opening({ me, together, pick }), 8);
  add(theme.cover({ year, pick }), 5);
  theme.extras({ add, age, since, year, currentYear: new Date().getFullYear() }).forEach((addExtra) => addExtra());

  const loveNote = deck(theme.notes, random);
  if (items.length) add(`<div class="collage">${somePhotos(4).map((m, i) => print(m, `tilt-${i}`)).join('')}</div>
    <h2 class="giant">${items.length}</h2><p class="lead">${plural(items.length, 'memory', 'memories')} saved in ${year}</p>`);

  const { stats, perMonth } = items.length ? statSlides(items, { add, getUserPhoto }) : { stats: [], perMonth: [] };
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
    if (random() < 0.3) add(`<p class="divider">${theme.glyphs[0]}</p><p class="script">${loveNote()}</p>`, 5);
  });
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
    <p class="lead">${theme.wish({ year, pick })}</p>
    <p class="script">${signature}</p>
    <button type="button" class="story-cta" data-story="restart">Watch a new mix</button>`);
  return slides;
}
