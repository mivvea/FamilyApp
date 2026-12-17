// Looks and wording for each kind of story. The classic one is romantic; the
// others are for Christmas and birthdays (the greeting emails link to them).

import { esc } from './story-utils.js';

// palettes are [background, text, accent]
const CLASSIC = {
  id: 'classic',
  label: 'Classic',
  icon: '♥',
  glyphs: ['♥', '♥', '♥', '✦'],
  palettes: [
    ['#7a1238', '#fff1f3', '#ff8fab'], ['#ffd6de', '#5c0b2c', '#d6336c'], ['#3b1150', '#fdf0ff', '#ff9ecb'],
    ['#c2185b', '#fff5f8', '#ffd166'], ['#ffe5d4', '#5a1a2b', '#e8556d'], ['#1b1038', '#f3ecff', '#c9a7ff'],
    ['#e8556d', '#2d0614', '#fff1e6'], ['#d9c8ff', '#2e1150', '#c2185b'], ['#4a0d26', '#ffe9dc', '#e8c473'],
    ['#ff9ebb', '#43061f', '#fff7ea'], ['#0f1e4a', '#eef1ff', '#ff8fab'], ['#fff3e2', '#6b1533', '#f0738f'],
  ],
  patterns: ['rings', 'hearts', 'sun', 'petals', 'sparkles', 'bokeh', 'plain'],
  notes: [
    'The best part of these days was you.',
    'Ordinary days felt special with you.',
    'Some moments we get to keep forever.',
    'Wherever we went, we had each other.',
    'I would live this year with you again.',
    'Small moments, very big love.',
  ],
  greeting: (me, together, year) => [`Dear ${me || 'you'},`, `it was a wonderful year${together}. Let's look back at ${year}, one moment at a time.`],
  opening: ({ me, together, pick }) => `<div class="letter"><span class="seal">♥</span>
    <p class="script">${me ? `Dear ${esc(me)},` : 'My dear,'}</p>
    <p>${pick([`What a wonderful year it has been${together}.`, `This year was full of love, shared${together}.`, `Another beautiful year${together}.`])}</p>
    <p>${pick(["Let's fall in love with it all over again.", "Come, let's look back at it, slowly.", "Let's relive our favourite moments."])}</p>
    <button type="button" class="story-cta" data-story="play">Play our year</button></div>`,
  cover: ({ year, pick }) => `<h2 class="mega">${pick([`Our<br>${year}`, `Us,<br>${year}`, `${year}<br>was ours`])}</h2><p class="divider">♥</p>
    <p class="lead">${pick(['A year in photos and little notes.', 'All the days we wanted to keep.', 'Our story, chapter by chapter.'])}</p>`,
  extras: () => [],
  wish: ({ year, pick }) => pick([`Here's to ${year + 1}, together.`, `I can't wait for ${year + 1} with you.`, 'Thank you for this year.']),
  signoff: (me) => `With love${me ? `, ${esc(me)}` : ''}`,
};

const CHRISTMAS = {
  id: 'christmas',
  label: 'Christmas',
  icon: '🎄',
  glyphs: ['❄', '❅', '✦', '🎄', '⭐', '❄'],
  palettes: [
    ['#0f3d2e', '#fff7e6', '#e8c473'], ['#8c1c2b', '#fff4e8', '#ffd9a0'], ['#12223f', '#f2f7ff', '#bfe3ff'],
    ['#fff7ec', '#7a1426', '#2f7d4f'], ['#1f5c3f', '#fff1e0', '#ffb3b3'], ['#c8102e', '#fffaf0', '#ffe08a'],
    ['#0b1b33', '#fdf6e3', '#e8c473'], ['#f4fbf6', '#1f4d36', '#c8102e'], ['#3a0f1a', '#ffe9c7', '#7fd1a0'],
  ],
  patterns: ['snow', 'lights', 'pines', 'stars', 'candy', 'ornaments'],
  notes: [
    'Every day with you feels like Christmas.',
    'You are my favourite part of the holidays.',
    'Warm hearts make the best winters.',
    'Home is wherever we are together.',
    'The loveliest gift was the time we shared.',
  ],
  greeting: (me, together, year) => [`Merry Christmas, ${me || 'dear'}! 🎄`, `it was a wonderful year${together}. Come and unwrap ${year}, one moment at a time.`],
  opening: ({ me, together, pick }) => `<div class="letter"><span class="seal">🎄</span>
    <p class="script">Merry Christmas${me ? `, ${esc(me)}` : ''}!</p>
    <p>${pick([`What a year it has been${together}.`, `Our year${together}, wrapped up with a bow.`, `The snow is falling and our memories are glowing${together}.`])}</p>
    <p>${pick(["Let's sit by the lights and remember.", "Grab something warm, let's look back.", "Come, let's unwrap our favourite moments."])}</p>
    <button type="button" class="story-cta" data-story="play">Play our Christmas</button></div>`,
  cover: ({ year, pick }) => `<h2 class="mega">${pick([`Our<br>${year}`, `${year},<br>wrapped`])}</h2><p class="divider">❄</p>
    <p class="lead">${pick(['Little moments, tied with a ribbon.', 'The year, by the light of the tree.', 'Our year, wrapped with love.'])}</p>`,
  extras: ({ add }) => [() => add(`<p class="lead">Something for you</p>
    <button type="button" class="reveal" data-story="reveal" data-after="🎄" aria-label="Open the gift">🎁</button>
    <p class="gift-note">Thank you for every day this year. Merry Christmas, and here's to many more together.</p>`, 7)],
  wish: ({ year, pick }) => pick([`Merry Christmas, and a lovely ${year + 1} together.`, `May ${year + 1} be as warm as this year.`, 'Merry Christmas. I am so glad it is you.']),
  signoff: (me) => `Merry Christmas${me ? `, ${esc(me)}` : ''}`,
};

const BIRTHDAY = {
  id: 'birthday',
  label: 'Birthday',
  icon: '🎂',
  glyphs: ['🎉', '🎈', '✨', '🎂', '🎊', '✦'],
  palettes: [
    ['#5b1a8b', '#fff4fb', '#ffd166'], ['#ff5d8f', '#fff8e1', '#ffe066'], ['#ffe066', '#4a1a6b', '#ff5d8f'],
    ['#1b1464', '#fdf2ff', '#ff9ecb'], ['#00b8a9', '#fff8e8', '#ff5d8f'], ['#ff9e2c', '#3b0a45', '#fff3d6'],
    ['#fff0f6', '#6a1b5c', '#ff6f91'], ['#3a1c71', '#ffe8f3', '#ffd6a5'],
  ],
  patterns: ['confetti', 'balloons', 'bunting', 'sparkles'],
  notes: [
    'Another year, and you only get better.',
    'Birthdays are for the people we are glad exist.',
    'This day is yours. Enjoy every minute.',
    'Here is to you, today and always.',
    'You make every year brighter.',
  ],
  greeting: (me, together, year) => [`Happy birthday, ${me || 'you'}! 🎂`, `today is all yours. Here is our ${year}${together}, one moment at a time.`],
  opening: ({ me, together, pick }) => `<div class="letter"><span class="seal">🎂</span>
    <p class="script">Happy birthday${me ? `, ${esc(me)}` : ''}!</p>
    <p>${pick([`Today is all about you.`, `The day has finally come.`, `Let's celebrate you properly.`])}</p>
    <p>${pick([`Here are our best moments${together}.`, `A look back at the year${together}.`])}</p>
    <button type="button" class="story-cta" data-story="play">Start the party</button></div>`,
  cover: ({ year, pick }) => `<h2 class="mega">${pick([`Our<br>${year}`, `Your<br>year`])}</h2><p class="divider">🎈</p>
    <p class="lead">${pick(['All the days worth celebrating.', 'The moments that led to today.', 'A year of reasons to smile.'])}</p>`,
  extras: ({ add, age, year, currentYear }) => {
    const slides = [];
    if (age > 0 && age < 120 && year === currentYear) {
      slides.push(() => add(`<p class="lead">Today you are</p><h2 class="giant">${age}</h2><p class="lead">and every year with you is a gift</p>`, 6));
    }
    slides.push(() => add(`<p class="lead">Make a wish</p>
      <button type="button" class="reveal" data-story="reveal" data-after="🎉" aria-label="Blow out the candles">🎂</button>
      <p class="gift-note">Wish made. May it come true this year. Happy birthday!</p>`, 7));
    return slides;
  },
  wish: ({ pick }) => pick(['Happy birthday. Thank you for being you.', 'Here is to another wonderful year of you.', 'Happy birthday, and many more.']),
  signoff: (me) => `Happy birthday${me ? `, ${esc(me)}` : ''}`,
};

const long = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const ANNIVERSARY = {
  id: 'anniversary',
  label: 'Anniversary',
  icon: '💞',
  glyphs: ['♥', '💞', '♥', '✦', '🌹'],
  palettes: [
    ['#7a1238', '#fff1f3', '#ff8fab'], ['#2a0a1f', '#ffe9ef', '#e8c473'], ['#ffd6de', '#5c0b2c', '#d6336c'],
    ['#4a0d26', '#ffe9dc', '#e8c473'], ['#c2185b', '#fff5f8', '#ffd166'], ['#fff0f3', '#7a1238', '#c2185b'],
    ['#1b1038', '#f3ecff', '#ff8fab'], ['#3b1150', '#fdf0ff', '#ff9ecb'],
  ],
  patterns: ['hearts', 'petals', 'rings', 'sparkles', 'bokeh'],
  notes: [
    'I would choose you again, every single day.',
    'Look how much life we have packed into one year.',
    'Home is wherever you are.',
    'Every chapter is better with you in it.',
    'Thank you for being my favourite person.',
  ],
  greeting: (me, together, year) => [`Happy anniversary, ${me || 'love'}! 💞`, `look how far we have come${together}. Here is ${year}, one moment at a time.`],
  opening: ({ me, together, pick }) => `<div class="letter"><span class="seal">💞</span>
    <p class="script">Happy anniversary${me ? `, ${esc(me)}` : ''}!</p>
    <p>${pick([`Another year of us${together}.`, `Every year${together} is my favourite.`])}</p>
    <p>${pick(["Let's remember what we have built.", "Come, let's walk through it again.", "Let's relive the moments we kept."])}</p>
    <button type="button" class="story-cta" data-story="play">Play our story</button></div>`,
  cover: ({ year, pick }) => `<h2 class="mega">${pick([`Our<br>${year}`, `Us,<br>${year}`])}</h2><p class="divider">💞</p>
    <p class="lead">${pick(['The days we chose to keep.', 'A year of us.', 'Our story, one more chapter.'])}</p>`,
  extras: ({ add, since, year, currentYear }) => {
    const slides = [];
    const start = /^\d{4}-\d{2}-\d{2}$/.test(since || '') ? Date.parse(`${since}T12:00:00Z`) : NaN;
    if (!Number.isNaN(start)) {
      const days = Math.floor((Date.now() - start) / 86400000);
      const years = year - Number(since.slice(0, 4));
      if (days > 0) {
        slides.push(() => add(`<p class="lead">Together since</p><h2 class="headline huge">${long(since)}</h2>
          <p class="lead">${years > 0 && year === currentYear ? `${years} ${years === 1 ? 'year' : 'years'}, and counting` : 'where it all began'}</p>`, 6));
        if (year === currentYear) slides.push(() => add(`<h2 class="giant">${days}</h2><p class="lead">days of us</p>`, 6));
      }
    }
    slides.push(() => add(`<p class="lead">A little something</p>
      <button type="button" class="reveal" data-story="reveal" data-after="💞" aria-label="Open">💌</button>
      <p class="gift-note">Every one of these days was worth it. Happy anniversary, I love you.</p>`, 7));
    return slides;
  },
  wish: ({ pick }) => pick(['Here is to every year still ahead of us.', 'Happy anniversary. Always you.', 'Thank you for every day.']),
  signoff: (me) => `Happy anniversary${me ? `, ${esc(me)}` : ''}`,
};

export const THEMES = { classic: CLASSIC, christmas: CHRISTMAS, birthday: BIRTHDAY, anniversary: ANNIVERSARY };
export const themeOf = (id) => THEMES[id] || CLASSIC;

const sameDay = (iso, now) => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && Number(iso.slice(5, 7)) === now.getMonth() + 1 && Number(iso.slice(8, 10)) === now.getDate();

// The theme that fits today, used when the profile says "automatic".
export function suggestTheme(now, birthday, anniversaries = []) {
  if (sameDay(birthday, now)) return 'birthday';
  if (anniversaries.some((date) => sameDay(date, now))) return 'anniversary';
  if (now.getMonth() === 11 && now.getDate() <= 26) return 'christmas';
  return 'classic';
}

// Light backgrounds need darker flakes than dark ones
export function isDark(hex) {
  const value = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
}
