// The Christmas and birthday emails link to /?theme=christmas&year=2026#/love.
// The page reads that once at load; the story clears "pending" when it has used it.

const params = new URLSearchParams(window.location.search);

export const linked = {
  theme: params.get('theme') || '',
  year: Number(params.get('year')) || 0,
  pending: params.has('theme'),
};
