// Dates worth a greeting: birthdays and anniversaries of the people in my groups, and Christmas.

const DAY = 86400000;
const DISMISSED_KEY = 'familyapp.dismissedOccasions';

const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// The next time month/day comes around, today included. 29 February counts as the 28th in other years.
function nextOccurrence(month, day, now) {
  const today = midnight(now);
  for (let year = today.getFullYear(); year <= today.getFullYear() + 1; year += 1) {
    const leap = new Date(year, 1, 29).getMonth() === 1;
    const date = new Date(year, month - 1, month === 2 && day === 29 && !leap ? 28 : day);
    if (date >= today) return date;
  }
  return today;
}

const parts = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)), day: Number(iso.slice(8, 10)) } : null);

function occasion(kind, id, date, now, extra) {
  return { kind, date, days: Math.round((date - midnight(now)) / DAY), id: `${kind}-${id}-${date.getFullYear()}`, ...extra };
}

// groups look like the /Groups response: { me, groups: [{ id, name, anniversary, members: [{ id, name, birthday }] }] }
export function upcomingOccasions(data, now = new Date(), within = 60) {
  const found = [];
  const seen = new Set();
  (data?.groups || []).forEach((group) => {
    const since = parts(group.anniversary);
    if (since) {
      const date = nextOccurrence(since.month, since.day, now);
      found.push(occasion('anniversary', group.id, date, now, { name: group.name, groupId: group.id, years: date.getFullYear() - since.year }));
    }
    group.members.forEach((member) => {
      const born = parts(member.birthday);
      if (!born || seen.has(member.id)) return;
      seen.add(member.id);
      const date = nextOccurrence(born.month, born.day, now);
      found.push(occasion('birthday', member.id, date, now, { name: member.name, userId: member.id, mine: member.id === data.me, years: date.getFullYear() - born.year }));
    });
  });
  found.push(occasion('christmas', 'all', nextOccurrence(12, 25, now), now, { name: 'Christmas' }));
  return found.filter((item) => item.days <= within).sort((a, b) => a.days - b.days);
}

const when = (days) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`);

export function describe(item) {
  const timing = when(item.days);
  if (item.kind === 'birthday') {
    if (item.mine) return { icon: '🎂', text: item.days === 0 ? 'Happy birthday! Today is your day' : `Your birthday is ${timing}` };
    return { icon: '🎂', text: item.days === 0 ? `It's ${item.name}'s birthday today` : `${item.name}'s birthday is ${timing}` };
  }
  if (item.kind === 'anniversary') {
    const years = item.years > 0 ? `${item.years} ${item.years === 1 ? 'year' : 'years'} together` : 'start';
    return { icon: '💞', text: `${item.name} anniversary (${years}) is ${timing}` };
  }
  return { icon: '🎄', text: item.days === 0 ? 'Merry Christmas!' : `Christmas is ${timing}` };
}

// "June 1" for 1994-06-01; the year stays private
export const birthdayLabel = (iso) => {
  const born = parts(iso);
  return born ? longDate(new Date(2000, born.month - 1, born.day)) : '';
};

export const longDate = (date) => date.toLocaleDateString('en', { day: 'numeric', month: 'long' });

function dismissedList() {
  try {
    return JSON.parse(window.localStorage.getItem(DISMISSED_KEY) || '[]');
  } catch {
    return [];
  }
}

export const isDismissed = (item) => dismissedList().includes(item.id);

export function dismiss(id) {
  try {
    // Old entries from earlier years are dropped to keep the list short
    const year = String(new Date().getFullYear());
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify([...dismissedList().filter((entry) => entry.endsWith(year)), id]));
  } catch {
    // dismissing is a convenience; without storage it just comes back
  }
}

// What to show as a banner: the next week, minus what was dismissed
export const bannerOccasions = (data, now = new Date()) => upcomingOccasions(data, now, 7).filter((item) => !isDismissed(item)).slice(0, 3);

// "June 14, 2020" for 2020-06-14
export const fullDate = (iso) => (parts(iso) ? new Date(`${iso}T12:00:00`).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

// Whole years from a yyyy-MM-dd date until now
export function yearsSince(iso, now = new Date()) {
  const start = parts(iso);
  if (!start) return 0;
  const passed = now.getMonth() + 1 > start.month || (now.getMonth() + 1 === start.month && now.getDate() >= start.day);
  return Math.max(0, now.getFullYear() - start.year - (passed ? 0 : 1));
}
