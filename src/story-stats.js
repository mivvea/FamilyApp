// The "by the numbers" slides. Each returns a function that adds its slide.

import { MONTHS, dayOf, esc, monthOf, photoTag, plural } from './story-utils.js';
import { title } from './story-layouts.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SEASONS = [['Winter', '❄️', [11, 0, 1]], ['Spring', '🌷', [2, 3, 4]], ['Summer', '☀️', [5, 6, 7]], ['Autumn', '🍂', [8, 9, 10]]];

export function statSlides(items, { add, getUserPhoto }) {
  const perMonth = MONTHS.map((_, month) => items.filter((m) => monthOf(m) === month));
  const top = Math.max(...perMonth.map((list) => list.length));
  const busiest = perMonth.findIndex((list) => list.length === top);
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
    const gaps = items.slice(1).map((m, i) => ({ to: m, days: Math.round((Date.parse(dayOf(m)) - Date.parse(dayOf(items[i]))) / 86400000) }));
    const gap = gaps.sort((a, b) => b.days - a.days)[0];
    if (gap.days > 20) {
      stats.push(() => add(`<p class="lead">Our quietest stretch lasted</p><h2 class="giant">${gap.days}</h2><p class="lead">days, until “${title(gap.to)}”</p>`));
    }
  }
  return { stats, perMonth };
}
