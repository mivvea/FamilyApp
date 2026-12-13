// Memories: the "add memory" page (#/memories) and the year-in-review story (#/love).
// Each page keeps one DOM node alive, so form input and story position survive
// the app's full re-renders.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SLIDE_MS = 6000;
const MAX_MEMORY_SLIDES = 24;

let ctx = null;
let session = '';
let data = { items: [], loaded: false, loading: false, error: '' };
const media = new Map();
const pages = {};
const story = { year: 0, index: 0, playing: false, elapsed: 0, timer: 0, slides: [] };
const form = { id: '', filterYear: 0, preview: '' };

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Dates are saved at 12:00 UTC, so the first ten characters are the calendar day.
const dayOf = (item) => String(item.date || '').slice(0, 10);
const yearOf = (item) => Number(dayOf(item).slice(0, 4));
const monthOf = (item) => Number(dayOf(item).slice(5, 7)) - 1;
const prettyDay = (item) => `${Number(dayOf(item).slice(8, 10))} ${MONTHS[monthOf(item)]}`;
const plural = (count, one, many) => (count === 1 ? one : many);

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function years() {
  return [...new Set(data.items.map(yearOf))].sort((a, b) => b - a);
}

function memoriesIn(year) {
  return data.items.filter((item) => yearOf(item) === year);
}

/* ---------- protected photos ---------- */

function photoUrl(path) {
  const clean = String(path).replace(/^\/+/, '');
  return /^File\//i.test(clean) ? `${ctx.baseUrl}/${clean}` : `${ctx.baseUrl}/File/${encodeURIComponent(path)}`;
}

async function fetchPhoto(path) {
  const response = await fetch(photoUrl(path), { headers: { Authorization: `Bearer ${ctx.getToken()}` } });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.blob();
}

function loadPhotos(root) {
  root.querySelectorAll('img[data-photo]').forEach((img) => {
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
  });
}

function photoTag(path, alt) {
  return `<img data-photo="${esc(path)}" alt="${esc(alt)}" />`;
}

/* ---------- data ---------- */

async function loadMemories() {
  data.loading = true;
  data.error = '';
  try {
    const result = await ctx.apiRequest('/Memories');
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

function sample(items, max) {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.round((i * (items.length - 1)) / (max - 1))]);
}

function print(item, extraClass = '') {
  return `<figure class="print ${extraClass}">${item.photo ? photoTag(item.photo, item.name || 'Memory') : '<span class="print-blank">❤</span>'}</figure>`;
}

function buildSlides(year) {
  const items = memoriesIn(year);
  const withPhoto = items.filter((item) => item.photo);
  const perMonth = MONTHS.map((_, month) => items.filter((item) => monthOf(item) === month).length);
  const top = Math.max(...perMonth);
  const busiest = perMonth.indexOf(top);
  const authors = Object.entries(items.reduce((acc, item) => {
    const name = item.addedBy || 'Someone';
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);

  const slides = [{
    tone: 'cobalt',
    html: `<div class="ring ring-a"></div><div class="ring ring-b"></div>
      <h2 class="mega">Our<br>${year}</h2>
      <p class="lead">The year in photos and little notes.</p>
      <button type="button" class="story-cta" data-story="play">Play our year</button>`,
  }, {
    tone: 'tomato',
    html: `<div class="collage">${sample(withPhoto, 4).map((item, i) => print(item, `tilt-${i}`)).join('')}</div>
      <h2 class="giant">${items.length}</h2>
      <p class="lead">${plural(items.length, 'memory', 'memories')} saved in ${year}</p>`,
  }, {
    tone: 'marigold',
    html: `<h2 class="headline">${MONTHS[busiest]} was our fullest month</h2>
      <p class="lead">${top} ${plural(top, 'memory', 'memories')}</p>
      <ol class="months">${perMonth.map((count, month) => `<li class="${count === top ? 'best' : ''}" title="${MONTHS[month]}: ${count}">
        <span style="height:${(count / top) * 100}%"></span><small>${MONTHS[month][0]}</small></li>`).join('')}</ol>`,
  }, {
    tone: 'plum',
    html: `<h2 class="headline">Our memory keepers</h2>
      <ul class="keepers">${authors.slice(0, 4).map(([name, count]) => {
        const avatar = ctx.getUserPhoto(name);
        return `<li><span class="face">${avatar ? photoTag(avatar, '') : esc(name.slice(0, 1).toUpperCase())}</span>
          <strong>${esc(name)}</strong><b>${count}</b></li>`;
      }).join('')}</ul>`,
  }];

  sample(items, MAX_MEMORY_SLIDES).forEach((item, i) => {
    slides.push({
      tone: ['mint', 'pink', 'cobalt', 'marigold'][i % 4],
      html: `<p class="stamp">${prettyDay(item)}</p>
        ${print(item, i % 2 ? 'hero tilt-1' : 'hero tilt-0')}
        <h2 class="title">${esc(item.name || 'A good day')}</h2>
        ${item.message ? `<p class="note">${esc(item.message)}</p>` : ''}
        <p class="by">Saved by ${esc(item.addedBy || 'someone')}</p>`,
    });
  });

  slides.push({
    tone: 'tomato',
    html: `<div class="bookends">${print(items[0], 'tilt-0')}${print(items[items.length - 1], 'tilt-1')}</div>
      <h2 class="headline">From ${prettyDay(items[0])} to ${prettyDay(items[items.length - 1])}</h2>
      <p class="lead">Here's to ${year + 1}.</p>
      <button type="button" class="story-cta" data-story="restart">Watch again</button>`,
  });
  return slides;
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
      return;
    }
    story.elapsed += 100;
    if (story.elapsed >= SLIDE_MS) {
      showSlide(story.index + 1);
    } else {
      paintProgress();
    }
  }, 100);
}

function setPlaying(playing) {
  story.playing = playing;
  if (playing) startTimer(); else stopTimer();
  const button = pages.love?.querySelector('[data-story="toggle"]');
  if (button) {
    button.textContent = playing ? '❚❚' : '►';
    button.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
}

function paintProgress() {
  pages.love.querySelectorAll('.progress i').forEach((bar, i) => {
    const share = i < story.index ? 1 : i > story.index ? 0 : story.playing ? story.elapsed / SLIDE_MS : 1;
    bar.style.width = `${share * 100}%`;
  });
}

function showSlide(index) {
  const last = story.slides.length - 1;
  story.index = Math.max(0, Math.min(last, index));
  story.elapsed = 0;
  if (index >= last) setPlaying(false);
  const slide = story.slides[story.index];
  const stage = pages.love.querySelector('.stage');
  stage.className = `stage tone-${slide.tone}`;
  stage.querySelector('.slide').innerHTML = slide.html;
  loadPhotos(stage);
  paintProgress();
}

function drawLove() {
  const root = pages.love;
  stopTimer();
  story.playing = false;

  if (!data.loaded) {
    root.innerHTML = `<div class="panel"><p class="muted">${esc(data.error || 'Loading your memories...')}</p>
      ${data.error ? '<button type="button" class="button primary" data-action="retry">Try again</button>' : ''}</div>`;
    return;
  }

  const available = years();
  if (!available.length) {
    root.innerHTML = `<div class="panel"><h1>No memories yet</h1>
      <p class="muted">Add your first photo and note, and your year in review appears here.</p>
      <a class="button primary" href="#/memories">Add a memory</a></div>`;
    return;
  }

  if (!available.includes(story.year)) {
    const current = new Date().getFullYear();
    story.year = available.includes(current) ? current : available[0];
    story.index = 0;
  }
  story.slides = buildSlides(story.year);
  const items = memoriesIn(story.year);

  root.innerHTML = `
    <div class="year-picker">${available.map((year) => `<button type="button" class="chip ${year === story.year ? 'active' : ''}" data-year="${year}">${year}</button>`).join('')}</div>
    <div class="stage" tabindex="0" aria-label="Year in review. Use the arrow keys to move.">
      <div class="progress">${story.slides.map(() => '<span><i></i></span>').join('')}</div>
      <button type="button" class="toggle" data-story="toggle" aria-label="Play">►</button>
      <button type="button" class="tap tap-back" data-story="back" aria-label="Previous"></button>
      <button type="button" class="tap tap-next" data-story="next" aria-label="Next"></button>
      <div class="slide" aria-live="polite"></div>
    </div>
    <h2 class="shelf-title">All of ${story.year}</h2>
    <ul class="shelf">${items.map((item) => `<li>${print(item)}<strong>${esc(item.name || 'Untitled')}</strong>
      <span class="muted">${prettyDay(item)}</span>${item.message ? `<p>${esc(item.message)}</p>` : ''}</li>`).join('')}</ul>`;
  loadPhotos(root.querySelector('.shelf'));
  showSlide(Math.min(story.index, story.slides.length - 1));
}

function onLoveClick(event) {
  if (event.target.closest('[data-action="retry"]')) {
    loadMemories();
    return;
  }
  const year = event.target.closest('[data-year]');
  if (year) {
    story.year = Number(year.dataset.year);
    story.index = 0;
    drawLove();
    return;
  }
  const action = event.target.closest('[data-story]')?.dataset.story;
  if (action === 'next') showSlide(story.index + 1);
  if (action === 'back') showSlide(story.index - 1);
  if (action === 'toggle') { setPlaying(!story.playing); paintProgress(); }
  if (action === 'play') { setPlaying(true); showSlide(1); }
  if (action === 'restart') { showSlide(0); }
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
  clearPreview();
  media.forEach((pending) => pending.then((url) => URL.revokeObjectURL(url), () => {}));
  media.clear();
  delete pages.love;
  delete pages.memories;
  data = { items: [], loaded: false, loading: false, error: '' };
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
  if (isNew) {
    if (kind === 'love') drawLove(); else { resetForm(); drawList(); }
  }
  if (arriving && !data.loading) loadMemories();
}
