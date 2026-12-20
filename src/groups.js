// The family page: who is in the family, who is online, greetings, and the badge and banner that go with it.
// (The server still calls a family a "group".)
import { esc } from './story-utils.js';
import { bannerOccasions, birthdayLabel, describe, dismiss, fullDate, longDate, upcomingOccasions, yearsSince } from './occasions.js';
import { configurePhotos, loadPhotos } from './photos.js';

// The website asks for the family every 30 seconds while it is open
const ONLINE_WITHIN_MS = 90 * 1000;
const GREETINGS = [['anniversary', 'Anniversary 💞'], ['birthday', 'Birthday 🎂'], ['christmas', 'Christmas 🎄']];

let ctx = null;
let session = '';
let data = null;
let error = '';
let notice = '';
let panel = null;
let request = 0;
let editing = false;
const openSenders = new Set();

const today = () => new Date().toISOString().slice(0, 10);
const family = () => data?.groups[0] || null;

// Start dates of my family, like ['2020-06-14'], for the anniversary theme and video
export function getAnniversaries() {
  return data ? data.groups.map((group) => group.anniversary).filter(Boolean) : [];
}

/* ---------- contacts rail (right side, like a chat sidebar) ---------- */

let rail = null;
let railSignature = '';

// Each person's own picked colours, so the bar matches the rest of the app
function railStyle(person) {
  const { background, color } = ctx?.getUserColors?.(person.name) || {};
  const styles = [background && `--media-row-added-background:${background}`, color && `--media-row-added-color:${color}`].filter(Boolean);
  return styles.length ? ` style="${styles.join(';')}"` : '';
}

function drawRail() {
  const current = family();
  const others = current && data ? current.members.filter((person) => person.id !== data.me) : [];
  const show = Boolean(ctx?.getToken()) && others.length > 0;
  document.documentElement.classList.toggle('has-rail', show);
  if (!show) {
    rail?.remove();
    rail = null;
    railSignature = '';
    return;
  }
  if (!rail) {
    rail = document.createElement('aside');
    rail.className = 'family-rail';
    rail.setAttribute('aria-label', 'Family members');
    rail.addEventListener('click', (event) => {
      if (event.target.closest('[data-rail-person]')) window.location.hash = '#/group';
    });
  }
  if (!rail.isConnected) document.body.append(rail);
  const sorted = [...others].sort((a, b) => Number(isOnline(b)) - Number(isOnline(a)) || a.name.localeCompare(b.name));
  const signature = JSON.stringify([current.name, sorted.map((person) => [person.id, person.name, person.photo, isOnline(person), lastSeenText(person), railStyle(person)])]);
  if (signature === railSignature) return;
  railSignature = signature;
  const online = sorted.filter(isOnline).length;
  rail.innerHTML = `<h2>${esc(current.name)} <small>${online ? `${online} online` : 'Nobody online'}</small></h2>
    <ul>${sorted.map((person) => `<li><button type="button" data-rail-person class="${isOnline(person) ? 'online' : ''}"${railStyle(person)}>
      <span class="avatar">${esc(person.name.slice(0, 1).toUpperCase())}${person.photo ? `<img data-photo="${esc(person.photo)}" alt="" />` : ''}</span>
      <span class="rail-text"><strong>${esc(person.name)}</strong><small>${esc(lastSeenText(person))}</small></span>
      <i class="presence-dot" aria-hidden="true"></i></button></li>`).join('')}</ul>`;
  loadPhotos(rail);
}

export function updateGroupBadge() {
  drawRail();
  const link = document.querySelector('.nav-group-link');
  if (!link) return;
  const signedIn = data && session === ctx?.getToken();
  const waiting = signedIn ? data.groups.reduce((sum, group) => sum + group.requests.length, 0) : 0;
  const celebrating = signedIn ? bannerOccasions(data).filter((item) => item.days === 0 && !item.mine).length : 0;
  if (waiting + celebrating) {
    link.dataset.badge = waiting + celebrating;
    link.title = `Family: ${[waiting && `${waiting} waiting to join`, celebrating && `${celebrating} to celebrate today`].filter(Boolean).join(', ')}`;
  } else {
    delete link.dataset.badge;
    link.title = 'Family';
  }
}

// The banner under the top bar: birthdays, anniversaries and Christmas in the next week
export function updateOccasionBanner() {
  const slot = document.querySelector('[data-occasions]');
  if (!slot) return;
  // The family page lists these already
  const onFamilyPage = window.location.hash === '#/group';
  const items = data && session === ctx?.getToken() && !onFamilyPage ? bannerOccasions(data) : [];
  slot.innerHTML = items.map((item) => {
    const { icon, text } = describe(item);
    return `<div class="occasion ${item.days === 0 ? 'today' : ''}" role="status"><span class="occasion-icon">${icon}</span><span class="occasion-text">${esc(text)}</span>
      ${item.mine ? '' : '<a class="button ghost" href="#/group">Send greeting</a>'}
      <button type="button" class="occasion-close" data-dismiss-occasion="${esc(item.id)}" aria-label="Dismiss">✕</button></div>`;
  }).join('');
}

document.addEventListener('click', (event) => {
  const close = event.target.closest('[data-dismiss-occasion]');
  if (!close) return;
  dismiss(close.dataset.dismissOccasion);
  updateOccasionBanner();
  updateGroupBadge();
});

/* ---------- loading ---------- */

const membership = (value) => JSON.stringify(value?.groups.map((group) => [group.id, group.members.map((m) => m.id).sort()]).sort() || []);

// Presence changes every poll, so it is left out when deciding whether the page must be redrawn
const withoutPresence = (value) => JSON.stringify(value, (key, item) => (key === 'lastSeen' ? undefined : item));

export async function refreshGroups(context) {
  ctx = context;
  configurePhotos(context);
  const token = ctx.getToken();
  if (token !== session) {
    session = token;
    data = null;
    notice = '';
    panel = null;
    editing = false;
    openSenders.clear();
  }
  if (!token) return;

  const mine = ++request;
  try {
    const next = await ctx.apiRequest('/Groups');
    if (mine !== request || token !== ctx.getToken()) return;
    // Someone joined or left, so what we are allowed to see has changed.
    const changed = data && membership(data) !== membership(next);
    const different = withoutPresence(data) !== withoutPresence(next) || error;
    data = next;
    error = '';
    if (different) draw();
    else updatePresence();
    updateGroupBadge();
    updateOccasionBanner();
    if (different) ctx.onGroupsChange?.();
    if (changed) ctx.onMembershipChange();
  } catch (failure) {
    if (mine !== request) return;
    error = `Your family isn't available. ${failure.message}`;
    draw();
  }
}

/* ---------- presence ---------- */

const isOnline = (person) => Boolean(person.lastSeen) && Date.now() - Date.parse(person.lastSeen) < ONLINE_WITHIN_MS;

function lastSeenText(person) {
  if (isOnline(person)) return 'Online now';
  if (!person.lastSeen) return 'Not seen yet';
  const minutes = Math.max(1, Math.round((Date.now() - Date.parse(person.lastSeen)) / 60000));
  if (minutes < 60) return `Active ${minutes} min ago`;
  if (minutes < 60 * 24) return `Active ${Math.round(minutes / 60)} h ago`;
  const days = Math.round(minutes / 1440);
  return `Active ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

// Updates the dots and texts in place, so nothing the person is typing gets lost
function updatePresence() {
  const current = family();
  if (!panel || !current) return;
  current.members.forEach((person) => {
    const card = panel.querySelector(`.member-card[data-user="${CSS.escape(person.id)}"]`);
    if (!card) return;
    card.classList.toggle('online', isOnline(person));
    card.querySelector('[data-presence-text]').textContent = lastSeenText(person);
  });
  const count = current.members.filter(isOnline).length;
  const label = panel.querySelector('[data-online-count]');
  if (label) label.textContent = count ? `${count} online` : 'Nobody online';
}

/* ---------- page ---------- */

// Which greeting fits this person right now
function defaultKind(person, group, occasions) {
  const near = (kind, test) => occasions.some((item) => item.kind === kind && item.days <= 14 && test(item));
  if (near('birthday', (item) => item.userId === person.id)) return 'birthday';
  if (near('anniversary', (item) => item.groupId === group.id)) return 'anniversary';
  return near('christmas', () => true) ? 'christmas' : 'anniversary';
}

function memberCard(person, group, occasions) {
  const mine = person.id === data.me;
  const kind = defaultKind(person, group, occasions);
  const open = openSenders.has(person.id);
  return `<li class="member-card" data-user="${esc(person.id)}" data-group="${esc(group.id)}"${railStyle(person)}>
    <div class="avatar"><span class="avatar-fallback">${esc(person.name.slice(0, 1).toUpperCase())}</span>${person.photo ? `<img data-photo="${esc(person.photo)}" alt="" />` : ''}<i class="presence-dot"></i></div>
    <h3>${esc(person.name)}${mine ? ' <span class="tag">You</span>' : ''}</h3>
    <p class="presence-text" data-presence-text></p>
    <p class="member-meta">${person.birthday ? `🎂 ${esc(birthdayLabel(person.birthday))}` : 'No birthday yet'}<span>${person.hasEmail ? '✉️ Email saved' : 'No email yet'}</span></p>
    <button type="button" class="button primary member-send-toggle" data-open-sender aria-expanded="${open}">${mine ? 'Send me a test' : 'Send greeting'}</button>
    <div class="greeting-sender" ${open ? '' : 'hidden'}>
      <select data-greeting-kind aria-label="Which greeting">${GREETINGS.map(([value, label]) => `<option value="${value}" ${value === kind ? 'selected' : ''}>${label}</option>`).join('')}</select>
      <input data-greeting-note type="text" maxlength="300" placeholder="Add a note (optional)" aria-label="Personal note" />
      <button type="button" class="button ghost" data-send-greeting ${person.hasEmail ? '' : 'disabled title="They have not added an email yet"'}>${person.hasEmail ? 'Send email' : 'No email yet'}</button>
    </div>
  </li>`;
}

function familyView(group) {
  const occasions = upcomingOccasions(data, new Date(), 60);
  const years = yearsSince(group.anniversary);
  const since = group.anniversary ? `Together since ${fullDate(group.anniversary)}${years ? ` · ${years} ${years === 1 ? 'year' : 'years'}` : ''}` : 'Add the day your family began';
  const coming = occasions.length ? `<section class="coming-up" aria-label="Coming up"><ul>${occasions.slice(0, 6).map((item) => {
    const { icon, text } = describe(item);
    return `<li class="${item.days === 0 ? 'today' : ''}"><span>${icon}</span><span>${esc(text)}</span><small>${longDate(item.date)}</small></li>`;
  }).join('')}</ul></section>` : '';

  const requests = group.requests.map((person) => `<div class="join-request"><span><strong>${esc(person.name)}</strong> wants to join your family</span>
    <button type="button" class="button primary" data-approve="${esc(person.id)}" data-group="${esc(group.id)}">Approve</button>
    <button type="button" class="button ghost" data-decline="${esc(person.id)}" data-group="${esc(group.id)}">Decline</button></div>`).join('');

  const edit = editing ? `<form class="family-edit-form" data-group="${esc(group.id)}">
      <label>Family name <input name="name" type="text" maxlength="40" required value="${esc(group.name)}" /></label>
      <label>Together since <input name="anniversary" type="date" max="${today()}" value="${esc(group.anniversary || '')}" /></label>
      <div class="form-actions">
        <button type="submit" class="button primary">Save</button>
        <button type="button" class="button ghost" data-cancel-edit>Cancel</button>
        <button type="button" class="button danger" data-leave="${esc(group.id)}" data-name="${esc(group.name)}">Leave family</button>
      </div>
    </form>` : '';

  return `<header class="family-head">
      <div><h2>${esc(group.name)}</h2><p class="muted">${esc(since)} · <span data-online-count></span></p></div>
      ${editing ? '' : '<button type="button" class="button ghost" data-edit-family>Edit family</button>'}
    </header>
    ${edit}${requests}${coming}
    <ul class="members-grid">${group.members.map((person) => memberCard(person, group, occasions)).join('')}</ul>`;
}

function emptyView() {
  const pending = data.pending.map((group) => `<div class="join-request"><span>Waiting for approval to join <strong>${esc(group.name)}</strong></span>
    <button type="button" class="button ghost" data-decline="${esc(data.me)}" data-group="${esc(group.id)}">Cancel request</button></div>`).join('');
  return `<header class="family-head"><div><h2>Family</h2><p class="muted">You are not in a family yet.</p></div></header>
    ${pending}
    <div class="family-start">
      <form class="create-form"><h3>Start a family</h3>
        <label>Family name <input name="name" type="text" maxlength="40" required /></label>
        <label>Together since <input name="since" type="date" max="${today()}" /></label>
        <button type="submit" class="button primary">Create family</button></form>
      <form class="join-form"><h3>Join a family</h3>
        <label>Family name <input name="name" type="text" maxlength="40" required /></label>
        <button type="submit" class="button primary">Ask to join</button></form>
    </div>`;
}

function draw() {
  if (!panel) return;
  const body = panel.querySelector('[data-groups-body]');
  panel.querySelector('[data-groups-status]').textContent = notice;
  if (!data) {
    body.innerHTML = `<p class="muted">${esc(error || 'Loading your family...')}</p>`;
    return;
  }
  const group = family();
  body.innerHTML = group ? familyView(group) : emptyView();
  updatePresence();
  loadPhotos(body);
}

/* ---------- actions ---------- */

async function send(path, method, body, done) {
  try {
    await ctx.apiRequest(path, { method, body: body ? JSON.stringify(body) : undefined });
    notice = done;
    await refreshGroups(ctx);
    draw();
    return true;
  } catch (failure) {
    notice = failure.message;
    draw();
    return false;
  }
}

// Emails a greeting to a family member (or a test to myself); it is signed with my name
async function sendGreeting(card) {
  const userId = card.dataset.user;
  const kind = card.querySelector('[data-greeting-kind]').value;
  const note = card.querySelector('[data-greeting-note]').value.trim();
  const query = `kind=${kind}&groupId=${encodeURIComponent(card.dataset.group)}${note ? `&note=${encodeURIComponent(note)}` : ''}`;
  const path = userId === data.me ? `/Greetings/test?${query}` : `/Greetings/send?userId=${encodeURIComponent(userId)}&${query}`;
  const status = panel.querySelector('[data-groups-status]');
  const button = card.querySelector('[data-send-greeting]');
  button.disabled = true;
  status.textContent = 'Sending...';
  try {
    const result = await ctx.apiRequest(path, { method: 'POST' });
    notice = result?.message || 'Email sent.';
  } catch (failure) {
    notice = `Unable to send the email. ${failure.message}`;
  }
  button.disabled = false;
  status.textContent = notice;
}

function createPanel() {
  const node = document.createElement('section');
  node.className = 'panel family-page';
  node.innerHTML = '<p class="family-notice" data-groups-status role="status" aria-live="polite"></p><div data-groups-body></div>';

  node.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    if (form.matches('.family-edit-form')) {
      const ok = await send(`/Groups/${form.dataset.group}`, 'PUT', { name: form.elements.name.value.trim(), anniversary: form.elements.anniversary.value }, 'Family saved.');
      if (ok) {
        editing = false;
        draw();
      }
      return;
    }
    const name = form.elements.name.value.trim();
    if (!name) return;
    if (form.matches('.create-form')) {
      await send('/Groups', 'POST', { name, anniversary: form.elements.since.value }, 'Family created.');
    } else {
      await send('/Groups/join', 'POST', { name }, 'Request sent. A family member needs to approve it.');
    }
  });

  node.addEventListener('click', (event) => {
    const button = event.target.closest('button[type="button"]');
    if (!button) return;
    const card = button.closest('.member-card');
    if ('openSender' in button.dataset) {
      const box = card.querySelector('.greeting-sender');
      box.hidden = !box.hidden;
      button.setAttribute('aria-expanded', String(!box.hidden));
      if (box.hidden) openSenders.delete(card.dataset.user);
      else openSenders.add(card.dataset.user);
      return;
    }
    if ('sendGreeting' in button.dataset) {
      sendGreeting(card);
      return;
    }
    if ('editFamily' in button.dataset || 'cancelEdit' in button.dataset) {
      editing = 'editFamily' in button.dataset;
      draw();
      return;
    }
    const { approve, decline, group, leave, name } = button.dataset;
    if (approve) send(`/Groups/${group}/requests/${approve}/approve`, 'POST', null, 'Added to the family.');
    if (decline) send(`/Groups/${group}/requests/${decline}`, 'DELETE', null, 'Request removed.');
    if (leave && window.confirm(`Leave "${name}"? You will stop seeing what its members add.`)) {
      editing = false;
      send(`/Groups/${leave}/leave`, 'POST', null, 'You left the family.');
    }
  });
  return node;
}

export function mountGroups(slot, context) {
  ctx = context;
  configurePhotos(context);
  if (context.getToken() !== session) {
    refreshGroups(context);
  }
  if (!panel) panel = createPanel();
  slot.replaceWith(panel);
  draw();
}
