// Memories: the "add memory" page (#/memories) and the year-in-review story (#/love).
// Each page keeps one DOM node alive, so form input and story position survive
// the app's full re-renders.

import { buildSlides } from './story-slides.js';
import { dayOf, listNames, esc, photoTag, plural, prettyDay, print } from './story-utils.js';
import { music } from './story-music.js';
import { albumCard, groupMemories } from './story-groups.js';
import { burstHearts, playEffects, setGlyphs } from './story-effects.js';
import { THEMES, isDark, suggestTheme, themeOf } from './story-themes.js';
import { linked } from './deep-link.js';
import { queued } from './media-queue.js';
import { historyList, normalizeHistory } from './story-history.js';

let ctx = null;
let session = '';
let data = { items: [], history: [], me: '', myBirthday: '', others: [], loaded: false, loading: false, error: '' };
const media = new Map();
const pages = {};
const newSeed = () => Math.floor(Math.random() * 2 ** 32);
const story = { year: 0, index: 0, playing: false, elapsed: 0, timer: 0, slides: [], seed: newSeed(), tab: 'memories', theme: '' }; // theme is only set by an emailed link
const form = { id: '', filterYear: 0, preview: '' };

const yearOf = (item) => Number(dayOf(item).slice(0, 4));

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function years() {
  return [...new Set(data.items.map(yearOf))].sort((a, b) => b - a);
}

// The story also covers years that only have calendar history.
function storyYears() {
  return [...new Set([...data.items, ...data.history].map(yearOf))].sort((a, b) => b - a);
}

const historyIn = (year) => data.history.filter((entry) => yearOf(entry) === year);

function memoriesIn(year) {
  return data.items.filter((item) => yearOf(item) === year);
}

/* ---------- protected photos ---------- */

function photoUrl(path) {
  const clean = String(path).replace(/^\/+/, '');
  return /^File\//i.test(clean) ? `${ctx.baseUrl}/${clean}` : `${ctx.baseUrl}/File/${encodeURIComponent(path)}`;
}

function fetchPhoto(path) {
  return queued(async () => {
    const response = await fetch(photoUrl(path), { headers: { Authorization: `Bearer ${ctx.getToken()}` } });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.blob();
  });
}

// Photos in long lists load when they scroll close to the screen; story photos load at once.
const nearScreen = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      nearScreen.unobserve(entry.target);
      showPhoto(entry.target);
    });
  }, { rootMargin: '400px 0px' })
  : null;

function loadPhotos(root) {
  root.querySelectorAll('img[data-photo]').forEach((img) => {
    if (nearScreen && !img.closest('.stage')) nearScreen.observe(img);
    else showPhoto(img);
  });
}

function showPhoto(img) {
  const path = img.dataset.photo;
  if (/^(data:|blob:|https?:\/\/)/i.test(path)) {
    img.src = path;
    return;
  }
  if (!media.has(path)) {
    media.set(path, fetchPhoto(path).then((blob) => URL.createObjectURL(blob)));
  }
  media.get(path).then(
    (url) => { img.src = url; },
    () => {
      media.delete(path);
      img.classList.add('photo-missing');
    },
  );
}

/* ---------- data ---------- */

async function loadMemories() {
  data.loading = true;
  data.error = '';
  try {
    // History is a bonus: memories still show if it can't be loaded.
    const [result, history, groups, profile] = await Promise.all([
      ctx.apiRequest('/Memories'),
      ctx.apiRequest('/History').catch(() => []),
      ctx.apiRequest('/Groups').catch(() => null),
      ctx.apiRequest('/User/me').catch(() => null),
    ]);
    data.myBirthday = profile?.birthday || '';
    // Everyone who shares a group with me, for the greeting.
    const people = new Map((groups?.groups || []).flatMap((group) => group.members).map((person) => [person.id, person.name]));
    data.me = people.get(groups?.me) || ctx.getName();
    people.delete(groups?.me);
    data.others = [...people.values()];
    data.history = normalizeHistory(history);
    data.items = (Array.isArray(result) ? result : [])
      .filter((item) => /^\d{4}-\d{2}-\d{2}/.test(item.date || ''))
      .sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
    data.loaded = true;
  } catch (error) {
    data.error = `Couldn't load memories. ${error.message}`;
  }
  data.loading = false;
  refresh();
}

function refresh() {
  if (pages.love) drawLove();
  if (pages.memories) drawList();
}

/* ---------- year in review ---------- */

// A new edit: other colours and layouts, and another track.
function remix() {
  story.seed = newSeed();
  story.index = 0;
  music.shuffle(ctx, paintSound);
}

function paintSound() {
  const button = pages.love?.querySelector('[data-story="sound"]');
  if (!button) return;
  button.hidden = !music.available;
  button.textContent = music.muted ? '🔇' : '🔊';
  button.setAttribute('aria-label', music.muted ? 'Turn music on' : 'Turn music off');
}

function stopTimer() {
  clearInterval(story.timer);
  story.timer = 0;
}

function startTimer() {
  stopTimer();
  story.timer = setInterval(() => {
    const root = pages.love;
    if (!root || !root.isConnected) {
      story.playing = false;
      stopTimer();
      music.pause();
      return;
    }
    story.elapsed += 100;
    if (story.elapsed >= story.slides[story.index].seconds * 1000) {
      showSlide(story.index + 1);
    } else {
      paintProgress();
    }
  }, 100);
}

function setPlaying(playing) {
  story.playing = playing;
  if (playing) { startTimer(); music.play(); } else { stopTimer(); music.pause(); }
  const button = pages.love?.querySelector('[data-story="toggle"]');
  if (button) {
    button.textContent = playing ? '❚❚' : '►';
    button.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
}

// Full screen uses a fixed layer, which also works on iPhone. Where the browser
// supports it, the address bar is hidden too.
function setFull(full) {
  story.full = full;
  pages.love?.querySelector('.stage')?.classList.toggle('is-full', full);
  document.documentElement.classList.toggle('story-open', full);
  if (full && !document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else if (!full && document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && story.full) setFull(false); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && story.full) setFull(false); });
window.addEventListener('hashchange', () => { if (story.full && window.location.hash !== '#/love') setFull(false); });

// Only the current bar moves while playing; the others are settled when the slide changes.
function paintProgress(all = false) {
  const bars = pages.love.querySelectorAll('.progress i');
  const share = story.playing ? story.elapsed / (story.slides[story.index].seconds * 1000) : 1;
  if (!all) {
    if (bars[story.index]) bars[story.index].style.transform = `scaleX(${share})`;
    return;
  }
  bars.forEach((bar, i) => {
    bar.style.transform = `scaleX(${i < story.index ? 1 : i > story.index ? 0 : share})`;
  });
}

function showSlide(index) {
  const last = story.slides.length - 1;
  story.index = Math.max(0, Math.min(last, index));
  story.elapsed = 0;
  if (index >= last && story.playing) { setPlaying(false); music.play(); }
  const slide = story.slides[story.index];
  const stage = pages.love.querySelector('.stage');
  const [bg, ink, pop] = slide.colors;
  stage.style.setProperty('--flake', isDark(bg) ? '#ffffff' : '#9db8d8');
  stage.style.setProperty('--bg', bg);
  stage.style.setProperty('--ink', ink);
  stage.style.setProperty('--pop', pop);
  stage.querySelector('.slide').className = `slide pattern-${slide.pattern}`;
  stage.querySelector('.slide').innerHTML = slide.html;
  loadPhotos(stage);
  paintProgress(true);
  playEffects(stage, story.index);
}

// The profile setting decides; "auto" follows the date (Christmas season, birthday, anniversary).
// An emailed link overrides it once.
let drawnTheme = '';

function currentThemeId() {
  const chosen = ctx.getStoryTheme?.();
  return story.theme || (THEMES[chosen] ? chosen : suggestTheme(new Date(), data.myBirthday, ctx.getAnniversaries?.()));
}

// The setting, birthday or group dates can arrive after the story was drawn
export function refreshTheme() {
  if (pages.love?.isConnected && data.loaded && !story.full && !story.playing && currentThemeId() !== drawnTheme) drawLove();
}

function drawLove() {
  const root = pages.love;
  stopTimer();
  story.playing = false;
  music.pause();

  if (!data.loaded) {
    root.innerHTML = `<div class="panel"><p class="muted">${esc(data.error || 'Loading your memories...')}</p>
      ${data.error ? '<button type="button" class="button primary" data-action="retry">Try again</button>' : ''}</div>`;
    return;
  }

  const available = storyYears();
  if (!available.length) {
    root.innerHTML = `<div class="panel"><h1>No memories yet</h1>
      <p class="muted">Add your first photo and note, and your year in review appears here.</p>
      <a class="button primary" href="#/memories">Add a memory</a></div>`;
    return;
  }

  if (!available.includes(story.year)) {
    const current = new Date().getFullYear();
    story.year = available.includes(current) ? current : available[0];
    remix();
  }
  // An emailed link picks the theme and year once; after that the viewer decides.
  if (linked.pending) {
    if (THEMES[linked.theme]) story.theme = linked.theme;
    if (available.includes(linked.year)) story.year = linked.year;
    linked.pending = false;
  }
  const theme = themeOf(currentThemeId());
  drawnTheme = theme.id;
  setGlyphs(theme.glyphs);
  const birthYear = Number(String(data.myBirthday).slice(0, 4));
  story.slides = buildSlides(story.year, memoriesIn(story.year), {
    seed: story.seed, getUserPhoto: ctx.getUserPhoto, history: historyIn(story.year), me: data.me, others: data.others,
    theme: theme.id, age: birthYear ? story.year - birthYear : 0, since: ctx.getAnniversaries?.()[0] || '',
  });
  const items = memoriesIn(story.year);

  const together = data.others.length ? ` with ${esc(listNames(data.others))}` : ' together';
  const [greetingTitle, greetingText] = theme.greeting(esc(data.me), together, story.year);
  root.innerHTML = `
    <header class="love-greeting">
      <h1>${greetingTitle}</h1>
      <p>${greetingText}</p>
    </header>
    <div class="year-picker">${available.map((year) => `<button type="button" class="chip ${year === story.year ? 'active' : ''}" data-year="${year}">${year}</button>`).join('')}</div>
    <div class="stage" data-theme="${theme.id}" tabindex="0" aria-label="Year in review. Use the arrow keys to move.">
      <div class="ambient" aria-hidden="true"></div>
      <div class="progress">${story.slides.map(() => '<span><i></i></span>').join('')}</div>
      <button type="button" class="toggle" data-story="toggle" aria-label="Play">►</button>
      <button type="button" class="full" data-story="full" aria-label="Full screen">⛶</button>
      <button type="button" class="close" data-story="close" aria-label="Close full screen">✕</button>
      <button type="button" class="sound" data-story="sound" hidden>🔊</button>
      <button type="button" class="tap tap-back" data-story="back" aria-label="Previous"></button>
      <button type="button" class="tap tap-next" data-story="next" aria-label="Next"></button>
      <div class="slide" aria-live="polite"></div>
    </div>
    <div class="year-picker shelf-tabs">${[['memories', `Memories (${items.length})`], ['history', `History (${historyIn(story.year).length})`]].map(([id, label]) => `<button type="button" class="chip ${story.tab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`).join('')}</div>
    <div data-panel="history" ${story.tab === 'history' ? '' : 'hidden'}>${historyList(historyIn(story.year)) || '<p class="muted">Nothing in the history calendar this year.</p>'}</div>
    <ul class="shelf" data-panel="memories" ${story.tab === 'memories' ? '' : 'hidden'}>${groupMemories(items).map((group) => {
      if (group.items.length > 1) return albumCard(group);
      const [item] = group.items;
      return `<li>${print(item)}<strong>${esc(item.name || 'Untitled')}</strong>
        <span class="muted">${prettyDay(item)}</span>${item.message ? `<p>${esc(item.message)}</p>` : ''}</li>`;
    }).join('')}</ul>`;
  loadPhotos(root.querySelector('.shelf'));
  loadPhotos(root.querySelector('[data-panel="history"]'));
  root.querySelector('.stage').classList.toggle('is-full', Boolean(story.full));
  showSlide(Math.min(story.index, story.slides.length - 1));
  paintSound();
}

function onLoveClick(event) {
  if (event.target.closest('[data-action="retry"]')) {
    loadMemories();
    return;
  }
  const tab = event.target.closest('[data-tab]');
  if (tab) {
    story.tab = tab.dataset.tab;
    pages.love.querySelectorAll('[data-tab]').forEach((node) => node.classList.toggle('active', node === tab));
    pages.love.querySelectorAll('[data-panel]').forEach((node) => { node.hidden = node.dataset.panel !== story.tab; });
    return;
  }
  const year = event.target.closest('[data-year]');
  if (year) {
    story.year = Number(year.dataset.year);
    music.pause();
    remix();
    drawLove();
    return;
  }
  const action = event.target.closest('[data-story]')?.dataset.story;
  if (action === 'next') showSlide(story.index + 1);
  if (action === 'back') showSlide(story.index - 1);
  if (action === 'toggle') { setPlaying(!story.playing); paintProgress(true); }
  if (action === 'play') { setFull(true); setPlaying(true); showSlide(1); }
  if (action === 'full') setFull(true);
  if (action === 'close') { setFull(false); setPlaying(false); paintProgress(true); }
  if (action === 'reveal') {
    const stage = pages.love.querySelector('.stage');
    stage.querySelector('.slide').classList.add('opened');
    const button = event.target.closest('[data-story="reveal"]');
    if (button?.dataset.after) button.textContent = button.dataset.after;
    burstHearts(stage, 50, 45, 28);
  }
  if (action === 'restart') { music.pause(); remix(); drawLove(); }
  if (action === 'sound') { music.toggleMute(); paintSound(); }
}

function onLoveKey(event) {
  if (!event.target.closest('.stage')) return;
  if (event.key === 'ArrowRight') showSlide(story.index + 1);
  if (event.key === 'ArrowLeft') showSlide(story.index - 1);
}

/* ---------- add and edit ---------- */

function setStatus(message, isError = false) {
  const node = pages.memories.querySelector('[data-status]');
  node.textContent = message;
  node.className = message ? `message ${isError ? 'error' : 'success'}` : '';
}

function clearPreview() {
  if (form.preview) URL.revokeObjectURL(form.preview);
  form.preview = '';
}

function showPreview(path) {
  const box = pages.memories.querySelector('[data-preview]');
  box.innerHTML = path ? photoTag(path, 'Selected photo') : '';
  box.hidden = !path;
  loadPhotos(box);
}

function resetForm() {
  const root = pages.memories;
  form.id = '';
  clearPreview();
  root.querySelector('form').reset();
  root.querySelector('[name="date"]').value = today();
  root.querySelector('[data-form-title]').textContent = 'Add a memory';
  root.querySelector('[type="submit"]').textContent = 'Save memory';
  root.querySelector('[data-action="cancel"]').hidden = true;
  showPreview('');
}

function editMemory(item) {
  resetForm();
  const root = pages.memories;
  form.id = item.id;
  root.querySelector('[name="name"]').value = item.name || '';
  root.querySelector('[name="date"]').value = dayOf(item);
  root.querySelector('[name="message"]').value = item.message || '';
  root.querySelector('[data-form-title]').textContent = 'Edit memory';
  root.querySelector('[type="submit"]').textContent = 'Save changes';
  root.querySelector('[data-action="cancel"]').hidden = false;
  showPreview(item.photo);
  setStatus('');
  root.querySelector('form').scrollIntoView({ block: 'start' });
}

async function uploadPhoto(blob, name) {
  const body = new FormData();
  body.append('file', blob, name);
  const result = await ctx.apiRequest('/File/upload', { method: 'POST', body });
  return result.filePath;
}

async function onSubmit(event) {
  event.preventDefault();
  const formElement = event.target;
  const fields = new FormData(formElement);
  const file = fields.get('photoFile');
  const editing = data.items.find((item) => item.id === form.id);
  const button = formElement.querySelector('[type="submit"]');
  button.disabled = true;
  setStatus('Saving...');

  try {
    let photo = editing?.photo || '';
    if (file && file.size > 0) {
      photo = await uploadPhoto(file, file.name);
    } else if (photo && !/^https?:\/\//i.test(photo)) {
      // The API deletes the old file on every edit, so send a fresh copy of it.
      const extension = photo.match(/\.[a-z0-9]+$/i)?.[0] || '.jpg';
      photo = await uploadPhoto(await fetchPhoto(photo), `photo${extension}`);
    }

    const body = {
      name: String(fields.get('name')).trim(),
      message: String(fields.get('message')).trim(),
      date: `${fields.get('date')}T12:00:00Z`,
      photo,
    };
    await ctx.apiRequest(editing ? `/Memories/${editing.id}` : '/Memories', {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    });

    resetForm();
    form.filterYear = Number(body.date.slice(0, 4));
    setStatus(editing ? 'Changes saved.' : 'Memory saved.');
    await loadMemories();
  } catch (error) {
    setStatus(`Couldn't save the memory. ${error.message}`, true);
  }
  button.disabled = false;
}

function drawList() {
  const root = pages.memories;
  const list = root.querySelector('[data-list]');
  if (!data.loaded) {
    list.innerHTML = `<p class="muted">${esc(data.error || 'Loading your memories...')}</p>
      ${data.error ? '<button type="button" class="button primary" data-action="retry">Try again</button>' : ''}`;
    return;
  }
  const available = years();
  if (!available.length) {
    list.innerHTML = '<div class="empty-state">No memories yet. Your first one will show up here.</div>';
    return;
  }
  if (!available.includes(form.filterYear)) form.filterYear = available[0];

  list.innerHTML = `
    <div class="year-picker">${available.map((year) => `<button type="button" class="chip ${year === form.filterYear ? 'active' : ''}" data-year="${year}">${year}</button>`).join('')}</div>
    <ul class="memory-rows">${memoriesIn(form.filterYear).reverse().map((item) => `<li>
      ${print(item)}
      <div><strong>${esc(item.name || 'Untitled')}</strong>
        <span class="muted">${prettyDay(item)}, by ${esc(item.addedBy || 'someone')}</span>
        <div class="row-actions">
          <button type="button" class="button secondary" data-edit="${esc(item.id)}">Edit</button>
          <button type="button" class="button danger" data-delete="${esc(item.id)}">Delete</button>
        </div>
      </div></li>`).join('')}</ul>`;
  loadPhotos(list);
}

async function onMemoriesClick(event) {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.action === 'retry') loadMemories();
  if (target.dataset.action === 'cancel') { resetForm(); setStatus(''); }
  if (target.dataset.year) { form.filterYear = Number(target.dataset.year); drawList(); }
  if (target.dataset.edit) {
    const item = data.items.find((entry) => entry.id === target.dataset.edit);
    if (item) editMemory(item);
  }
  if (target.dataset.delete) {
    const item = data.items.find((entry) => entry.id === target.dataset.delete);
    if (!item || !window.confirm(`Delete "${item.name || 'this memory'}"? Its photo is deleted too.`)) return;
    try {
      await ctx.apiRequest(`/Memories/${item.id}`, { method: 'DELETE' });
      if (form.id === item.id) resetForm();
      setStatus('Memory deleted.');
      await loadMemories();
    } catch (error) {
      setStatus(`Couldn't delete the memory. ${error.message}`, true);
    }
  }
}

function createMemoriesPage() {
  const root = document.createElement('div');
  root.className = 'memories-page';
  root.innerHTML = `
    <section class="panel">
      <h1 data-form-title>Add a memory</h1>
      <form class="stack">
        <label>Title <input name="name" type="text" maxlength="80" placeholder="First day at the sea" required /></label>
        <label>Date <input name="date" type="date" required /></label>
        <label>Message <textarea name="message" rows="4" maxlength="500" placeholder="What do you want to remember?"></textarea></label>
        <label>Photo <input name="photoFile" type="file" accept="image/*" /></label>
        <div class="upload-preview" data-preview hidden></div>
        <p data-status role="status"></p>
        <div class="row-actions">
          <button type="submit" class="button primary">Save memory</button>
          <button type="button" class="button ghost" data-action="cancel" hidden>Cancel</button>
        </div>
      </form>
    </section>
    <section class="panel" data-list></section>`;
  root.querySelector('form').addEventListener('submit', onSubmit);
  root.addEventListener('click', onMemoriesClick);
  root.querySelector('[name="photoFile"]').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    clearPreview();
    if (file) form.preview = URL.createObjectURL(file);
    showPreview(form.preview || data.items.find((item) => item.id === form.id)?.photo || '');
  });
  return root;
}

/* ---------- entry point ---------- */

function reset() {
  stopTimer();
  setFull(false);
  music.reset();
  clearPreview();
  media.forEach((pending) => pending.then((url) => URL.revokeObjectURL(url), () => {}));
  media.clear();
  delete pages.love;
  delete pages.memories;
  data = { items: [], history: [], me: '', others: [], loaded: false, loading: false, error: '' };
  Object.assign(story, { year: 0, index: 0, playing: false, slides: [] });
  Object.assign(form, { id: '', filterYear: 0 });
}

export function mountMemories(slot, kind, context) {
  ctx = context;
  if (session !== ctx.getToken()) {
    reset();
    session = ctx.getToken();
  }

  const isNew = !pages[kind];
  if (isNew) {
    if (kind === 'love') {
      const root = document.createElement('div');
      root.className = 'love-page';
      root.addEventListener('click', onLoveClick);
      root.addEventListener('keydown', onLoveKey);
      pages.love = root;
    } else {
      pages.memories = createMemoriesPage();
    }
  }
  // Coming back to a page after being elsewhere picks up what others have added.
  const arriving = !slot.dataset.keep;
  slot.replaceWith(pages[kind]);
  if (kind === 'love' && arriving) remix();
  if (isNew) {
    if (kind === 'love') drawLove(); else { resetForm(); drawList(); }
  }
  if (arriving && !data.loading) loadMemories();
}
