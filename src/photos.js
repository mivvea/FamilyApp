// Photos are protected files: they are downloaded with the sign-in token and shown from memory.
// Put <img data-photo="path"> in the page and call loadPhotos(container).

import { queued } from './media-queue.js';

let settings = { baseUrl: '', getToken: () => '' };
const media = new Map();

// { baseUrl, getToken }, as in the context the pages are mounted with
export function configurePhotos(next) {
  settings = next;
}

// On sign-out: free the downloaded photos
export function clearPhotoCache() {
  media.forEach((pending) => pending.then((url) => URL.revokeObjectURL(url), () => {}));
  media.clear();
}

function photoUrl(path) {
  const clean = String(path).replace(/^\/+/, '');
  return /^File\//i.test(clean) ? `${settings.baseUrl}/${clean}` : `${settings.baseUrl}/File/${encodeURIComponent(path)}`;
}

export function fetchPhoto(path) {
  return queued(async () => {
    const response = await fetch(photoUrl(path), { headers: { Authorization: `Bearer ${settings.getToken()}` } });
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

export function loadPhotos(root) {
  if (!root) return;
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
