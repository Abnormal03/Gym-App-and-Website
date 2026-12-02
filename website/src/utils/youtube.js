export function youtubeId(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const id = host === 'youtu.be' ? url.pathname.split('/')[1] : host === 'youtube.com' && url.pathname === '/watch' ? url.searchParams.get('v') : host === 'youtube.com' && url.pathname.startsWith('/shorts/') ? url.pathname.split('/')[2] : null;
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
}
export const youtubeEmbed = (value) => { const id = youtubeId(value); return id ? `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&controls=1` : null; };
