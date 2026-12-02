export function youtubeVideoId(value: string | null | undefined): string | null {
  if (!value || value.length > 500) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const parts = url.pathname.split('/').filter(Boolean);
    const id = host === 'youtu.be' && parts.length === 1
      ? parts[0]
      : (host === 'youtube.com' || host === 'm.youtube.com') && url.pathname === '/watch'
        ? url.searchParams.get('v')
        : (host === 'youtube.com' || host === 'm.youtube.com') && parts.length === 2 && parts[0] === 'shorts'
          ? parts[1]
          : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const youtubeEmbedUrl = (url: string) => {
  const id = youtubeVideoId(url);
  return id ? `https://www.youtube.com/embed/${id}?playsinline=1&controls=1&enablejsapi=1` : null;
};

export const youtubeThumbnailUrl = (url: string) => {
  const id = youtubeVideoId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
};
