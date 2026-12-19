// Groups: join requests, members, and the badge on the profile button.
import { esc } from './story-utils.js';
import { bannerOccasions, birthdayLabel, describe, dismiss, longDate, upcomingOccasions } from './occasions.js';

let ctx = null;
let session = '';
let data = null;
let error = '';
let notice = '';
let panel = null;
let request = 0;

// Start dates of my groups, like ['2020-06-14'], for the anniversary theme and video
export function getAnniversaries() {
  return data ? data.groups.map((group) => group.anniversary).filter(Boolean) : [];
}

const today = () => new Date().toISOString().slice(0, 10);

export function updateGroupBadge() {
  const link = document.querySelector('.nav-group-link');
  if (!link) return;
  const signedIn = data && session === ctx?.getToken();
  const waiting = signedIn ? data.groups.reduce((sum, group) => sum + group.requests.length, 0) : 0;
  const today = signedIn ? bannerOccasions(data).filter((item) => item.days === 0 && !item.mine).length : 0;
  if (waiting + today) {
    link.dataset.badge = waiting + today;
    link.title = [waiting && `${waiting} waiting to join`, today && `${today} to celebrate today`].filter(Boolean).join(', ');
  } else {
    delete link.dataset.badge;
    link.title = 'Groups';
  }
}

// The banner under the top bar: birthdays, anniversaries and Christmas in the next week
export function updateOccasionBanner() {
  const slot = document.querySelector('[data-occasions]');
  if (!slot) return;
  const items = data && session === ctx?.getToken() ? bannerOccasions(data) : [];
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

const membership = (value) => JSON.stringify(value?.groups.map((group) => [group.id, group.members.map((m) => m.id).sort()]).sort() || []);

export async function refreshGroups(context) {
  ctx = context;
  const token = ctx.getToken();
  if (token !== session) {
    session = token;
    data = null;
    notice = '';
    panel = null;
  }
  if (!token) return;

  const mine = ++request;
  try {
    const next = await ctx.apiRequest('/Groups');
    if (mine !== request || token !== ctx.getToken()) return;
    // Someone joined or left, so what we are allowed to see has changed.
    const changed = data && membership(data) !== membership(next);
    const different = JSON.stringify(data) !== JSON.stringify(next) || error;
    data = next;
    error = '';
    if (different) draw();
    updateGroupBadge();
    updateOccasionBanner();
    if (different) ctx.onGroupsChange?.();
    if (changed) ctx.onMembershipChange();
  } catch (failure) {
    if (mine !== request) return;
    error = `Groups aren't available. ${failure.message}`;
    draw();
  }
}

function draw() {
  if (!panel) return;
  const body = panel.querySelector('[data-groups-body]');
  panel.querySelector('[data-groups-status]').textContent = notice;
  if (!data) {
    body.innerHTML = `<p class="muted">${esc(error || 'Loading your groups...')}</p>`;
    return;
  }

  const occasions = upcomingOccasions(data, new Date(), 60);
  const coming = occasions.length ? `<section class="coming-up"><h3>Coming up</h3><ul>${occasions.map((item) => {
    const { icon, text } = describe(item);
    return `<li class="${item.days === 0 ? 'today' : ''}"><span>${icon}</span><span>${esc(text)}</span><small>${longDate(item.date)}</small></li>`;
  }).join('')}</ul></section>` : '';

  // Which greeting fits this person right now
  const defaultKind = (member, group) => {
    const near = (kind, test) => occasions.some((item) => item.kind === kind && item.days <= 14 && test(item));
    if (near('birthday', (item) => item.userId === member.id)) return 'birthday';
    if (near('anniversary', (item) => item.groupId === group.id)) return 'anniversary';
    return near('christmas', () => true) ? 'christmas' : 'anniversary';
  };
  const kinds = [['anniversary', 'Anniversary 💞'], ['birthday', 'Birthday 🎂'], ['christmas', 'Christmas 🎄']];

  const member = (person, group) => {
    const mine = person.id === data.me;
    const kind = defaultKind(person, group);
    return `<li class="member" data-user="${esc(person.id)}" data-group="${esc(group.id)}">
      <span class="face">${esc(person.name.slice(0, 1).toUpperCase())}</span>
      <div class="member-info"><strong>${esc(person.name)}</strong>${mine ? ' (you)' : ''}
        <small>${person.birthday ? `🎂 ${esc(birthdayLabel(person.birthday))}` : 'No birthday yet'} · ${person.hasEmail ? '✉️ email saved' : 'no email yet'}</small></div>
      <div class="greeting-sender">
        <select data-greeting-kind aria-label="Which greeting">${kinds.map(([value, label]) => `<option value="${value}" ${value === kind ? 'selected' : ''}>${label}</option>`).join('')}</select>
        <input data-greeting-note type="text" maxlength="300" placeholder="Add a note (optional)" aria-label="Personal note" />
        <button type="button" class="button ghost" data-send-greeting ${person.hasEmail ? '' : 'disabled title="They have not added an email yet"'}>${mine ? 'Send me a test' : 'Send email'}</button>
      </div>
    </li>`;
  };

  const groups = data.groups.map((group) => `
    <li class="group">
      <div class="group-head"><h3>${esc(group.name)}</h3>
        <button type="button" class="button ghost" data-leave="${esc(group.id)}" data-name="${esc(group.name)}">Leave</button></div>
      <form class="anniversary-form" data-group="${esc(group.id)}">
        <label>Together since <input name="anniversary" type="date" max="${today()}" value="${esc(group.anniversary || '')}" /></label>
        <button type="submit" class="button ghost">Save date</button>
      </form>
      <ul class="members">${group.members.map((person) => member(person, group)).join('')}</ul>
      ${group.requests.map((person) => `<div class="join-request"><span><strong>${esc(person.name)}</strong> wants to join</span>
        <button type="button" class="button primary" data-approve="${esc(person.id)}" data-group="${esc(group.id)}">Approve</button>
        <button type="button" class="button ghost" data-decline="${esc(person.id)}" data-group="${esc(group.id)}">Decline</button></div>`).join('')}
    </li>`).join('');

  const pending = data.pending.map((group) => `<div class="join-request"><span>Waiting for approval to join <strong>${esc(group.name)}</strong></span>
    <button type="button" class="button ghost" data-decline="${esc(data.me)}" data-group="${esc(group.id)}">Cancel request</button></div>`).join('');

  body.innerHTML = `${coming}${data.groups.length ? `<ul class="groups">${groups}</ul>` : '<p class="muted">You are not in a group yet, so only you can see what you add.</p>'}${pending}`;
}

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

// Emails a greeting to a group member (or a test to myself); it is signed with my name
async function sendGreeting(row) {
  const userId = row.dataset.user;
  const groupId = row.dataset.group;
  const kind = row.querySelector('[data-greeting-kind]').value;
  const note = row.querySelector('[data-greeting-note]').value.trim();
  const query = `kind=${kind}&groupId=${encodeURIComponent(groupId)}${note ? `&note=${encodeURIComponent(note)}` : ''}`;
  const path = userId === data.me ? `/Greetings/test?${query}` : `/Greetings/send?userId=${encodeURIComponent(userId)}&${query}`;
  const status = panel.querySelector('[data-groups-status]');
  const button = row.querySelector('[data-send-greeting]');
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
  node.className = 'panel groups-panel';
  node.innerHTML = `
    <h2>Your groups</h2>
    <p class="muted">People in the same group see each other's lists, history and memories. Send them a greeting email from here.</p>
    <div data-groups-body></div>
    <form class="group-form">
      <label>Group name <input name="name" type="text" maxlength="40" required /></label>
      <label>Together since <input name="since" type="date" max="${today()}" /></label>
      <button type="submit" class="button primary" value="join">Ask to join</button>
      <button type="submit" class="button ghost" value="create">Create group</button>
    </form>
    <p class="muted" data-groups-status role="status"></p>`;

  node.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    if (form.matches('.anniversary-form')) {
      send(`/Groups/${form.dataset.group}/anniversary`, 'PUT', { anniversary: form.elements.anniversary.value }, 'Date saved.');
      return;
    }
    const name = form.elements.name.value.trim();
    if (!name) return;
    const create = event.submitter?.value === 'create';
    const ok = await send(create ? '/Groups' : '/Groups/join', 'POST', create ? { name, anniversary: form.elements.since.value } : { name },
      create ? 'Group created.' : 'Request sent. A member needs to approve it.');
    if (ok) form.reset();
  });

  node.addEventListener('click', (event) => {
    const button = event.target.closest('button[type="button"]');
    if (!button) return;
    if ('sendGreeting' in button.dataset) {
      sendGreeting(button.closest('.member'));
      return;
    }
    const { approve, decline, group, leave, name } = button.dataset;
    if (approve) send(`/Groups/${group}/requests/${approve}/approve`, 'POST', null, 'Added to the group.');
    if (decline) send(`/Groups/${group}/requests/${decline}`, 'DELETE', null, 'Request removed.');
    if (leave && window.confirm(`Leave "${name}"? You will stop seeing what its members add.`)) {
      send(`/Groups/${leave}/leave`, 'POST', null, 'You left the group.');
    }
  });
  return node;
}

export function mountGroups(slot, context) {
  ctx = context;
  if (context.getToken() !== session) {
    refreshGroups(context);
  }
  if (!panel) panel = createPanel();
  slot.replaceWith(panel);
  draw();
}
