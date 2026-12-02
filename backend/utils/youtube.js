const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function normalizeYouTubeVideoUrl(value) {
  if (typeof value !== 'string' || value.trim().length > 500) return null;
  let url;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  let videoId = null;
  if (host === 'youtu.be') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length === 1) videoId = parts[0];
  } else if (host === 'youtube.com' || host === 'm.youtube.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (url.pathname === '/watch') videoId = url.searchParams.get('v');
    else if (parts.length === 2 && parts[0] === 'shorts') videoId = parts[1];
  }
  return videoId && VIDEO_ID_RE.test(videoId)
    ? `https://www.youtube.com/watch?v=${videoId}`
    : null;
}

module.exports = { normalizeYouTubeVideoUrl };
