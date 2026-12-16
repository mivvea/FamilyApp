// Small helpers shared by the story modules.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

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

export function randomFrom(seed) {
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

export function sample(items, max) {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.round((i * (items.length - 1)) / (max - 1))]);
}

export function listNames(names) {
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} others`] : names;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}` : shown[0] || '';
}
