// One layout per way of showing a memory. Layouts return the slide's inner HTML.

import { MONTHS, dayOf, esc, monthOf, photoTag, prettyDay, print } from './story-utils.js';

export const title = (item) => esc(item.name || 'A good day');
export const saved = (item) => `<p class="by">Saved by ${esc(item.addedBy || 'someone')}</p>`;
export const note = (item) => (item.message ? `<p class="note">${esc(item.message)}</p>` : '');
export const stamp = (item) => `<p class="stamp">${prettyDay(item)}</p>`;

// Each layout shows one memory in its own way.
export const LAYOUTS = {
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

// Layouts that need a photo or a message to look right.
const NEEDS_PHOTO = ['fullBleed', 'porthole', 'arch', 'heart', 'locket', 'moonlight', 'hanging'];
const NEEDS_MESSAGE = ['quote', 'loveLetter'];

export function layoutFits(name, memory) {
  if (NEEDS_PHOTO.includes(name)) return Boolean(memory.photo);
  if (NEEDS_MESSAGE.includes(name)) return Boolean(memory.message);
  if (name === 'words') return !memory.photo;
  return true;
}
