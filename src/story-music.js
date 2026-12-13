// Background music for the story. Tracks live in Uploads/music on the API.
// Without that endpoint, or with an empty folder, the story simply stays silent.

const audio = new Audio();
audio.loop = true;
audio.volume = 0.6;

let tracks = null;
let current = '';
let objectUrl = '';
let request = 0;
let wanted = false;

export const music = {
  get available() { return Boolean(objectUrl); },
  get muted() { return audio.muted; },

  // Picks a random track, different from the last one, and downloads it ahead of
  // the Play tap: phones only start audio directly from a tap.
  async shuffle({ baseUrl, getToken, apiRequest }, onReady) {
    const mine = ++request;
    try {
      tracks = tracks?.length ? tracks : await apiRequest('/Music');
      if (mine !== request || !Array.isArray(tracks) || !tracks.length) return;
      const others = tracks.filter((name) => name !== current);
      const pool = others.length ? others : tracks;
      const name = pool[Math.floor(Math.random() * pool.length)];
      const response = await fetch(`${baseUrl}/Music/${encodeURIComponent(name)}`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!response.ok) return;
      const blob = await response.blob();
      if (mine !== request) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      current = name;
      objectUrl = URL.createObjectURL(blob);
      audio.src = objectUrl;
      if (wanted) this.play();
      onReady();
    } catch {
      tracks = null;
    }
  },
  play() {
    wanted = true;
    if (objectUrl) audio.play().catch(() => {});
  },
  pause() {
    wanted = false;
    audio.pause();
  },
  toggleMute() { audio.muted = !audio.muted; },
  reset() {
    request += 1;
    this.pause();
    audio.removeAttribute('src');
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    current = '';
    tracks = null;
  },
};

// Leaving the page or locking the phone silences the music.
window.addEventListener('hashchange', () => { if (window.location.hash !== '#/love') music.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); });
