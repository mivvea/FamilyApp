// Memories that share a title or a day are one moment, shown together as an album.
import { dayOf, deck, esc, photoTag, plural, prettyDay } from './story-slides.js';

const PHOTOS_PER_SLIDE = 4;
const MAX_ALBUM_SLIDES = 3;

const unique = (values) => [...new Set(values.filter(Boolean))];

export function groupMemories(items) {
  const parent = items.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const seen = new Map();
  items.forEach((item, i) => {
    const title = String(item.name || '').trim().toLowerCase();
    [title && `title:${title}`, `day:${dayOf(item)}`].filter(Boolean).forEach((key) => {
      if (seen.has(key)) parent[root(i)] = root(seen.get(key));
      else seen.set(key, i);
    });
  });

  const groups = new Map();
  items.forEach((item, i) => {
    const key = root(i);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });

  // Items arrive sorted by date, so each group and the list of groups are too.
  return [...groups.values()].map((members) => {
    const titles = unique(members.map((m) => String(m.name || '').trim()))
      .filter((title, i, list) => list.findIndex((other) => other.toLowerCase() === title.toLowerCase()) === i);
    return {
      items: members,
      date: members[0].date,
      name: titles.length > 2 ? `${titles[0]} and more` : titles.join(' and ') || 'A good day',
    };
  }).sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
}

export function groupWhen(group) {
  const days = unique(group.items.map(dayOf));
  const day = (key) => prettyDay({ date: key });
  if (days.length === 1) return day(days[0]);
  if (days.length === 2) return `${day(days[0])} and ${day(days[1])}`;
  return `${days.length} days, ${day(days[0])} to ${day(days[days.length - 1])}`;
}

const authors = (group) => unique(group.items.map((m) => m.addedBy)).join(' and ') || 'someone';
const notes = (group, max) => unique(group.items.map((m) => m.message)).slice(0, max)
  .map((message) => `<p class="note">${esc(message)}</p>`).join('');

function photos(list, shape) {
  return `<div class="album ${shape} count-${list.length}">${list.map((m, i) => `<figure style="--i:${i}">${photoTag(m.photo, m.name || 'Memory')}</figure>`).join('')}</div>`;
}

export function addAlbumSlides(groups, { add, random }) {
  const nextShape = deck(['dealt', 'tiles', 'film', 'fan'], random);
  return (group) => {
    const withPhoto = group.items.filter((m) => m.photo);
    const heading = `<h2 class="title">${esc(group.name)}</h2><p class="stamp">${groupWhen(group)}</p>`;
    const footer = `<p class="by">${group.items.length} ${plural(group.items.length, 'memory', 'memories')} from ${esc(authors(group))}</p>`;
    if (!withPhoto.length) {
      add(`${heading}${notes(group, 4)}${footer}`, 8);
      return;
    }
    const pages = Math.min(MAX_ALBUM_SLIDES, Math.ceil(withPhoto.length / PHOTOS_PER_SLIDE));
    for (let page = 0; page < pages; page += 1) {
      const list = withPhoto.slice(page * PHOTOS_PER_SLIDE, (page + 1) * PHOTOS_PER_SLIDE);
      const shape = list.length > 1 ? nextShape() : 'dealt';
      add(`${heading}${photos(list, shape)}${notes({ items: page ? list : group.items }, 2)}${footer}`, 6 + list.length);
    }
  };
}

export function albumCard(group) {
  const withPhoto = group.items.filter((m) => m.photo);
  return `<li class="album-card">
    <div class="album-grid count-${Math.min(withPhoto.length, 4)}">${withPhoto.map((m) => photoTag(m.photo, m.name || 'Memory')).join('') || '<span>❤</span>'}</div>
    <strong>${esc(group.name)}</strong><span class="muted">${groupWhen(group)}</span>${group.items.filter((m) => m.message).map((m) => `<p>${esc(m.message)}</p>`).join('')}</li>`;
}
