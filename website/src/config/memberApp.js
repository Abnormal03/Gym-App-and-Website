const configuredMemberAppUrl = String(import.meta.env.VITE_MEMBER_APP_URL || '')
  .trim()
  .replace(/\/+$/, '');

export const memberAppIsConfigured = Boolean(configuredMemberAppUrl);

export function memberAppHref(route = '/login', returnTo = '/') {
  if (!configuredMemberAppUrl) return null;
  let base;
  try {
    base = new URL(configuredMemberAppUrl);
    if (base.protocol !== 'https:' && base.hostname !== 'localhost') return null;
  } catch {
    return null;
  }

  const safeRoute = route.startsWith('/') && !route.startsWith('//') && !route.includes('\\')
    ? route
    : '/login';
  const safeReturnTo = typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//') && !returnTo.includes('\\')
    ? returnTo
    : '/';
  const target = new URL(safeRoute, base);
  target.searchParams.set('returnTo', safeReturnTo);
  return target.toString();
}

export function memberReturnPath(portalPath) {
  if (typeof portalPath !== 'string' || !portalPath.startsWith('/') || portalPath.startsWith('//') || portalPath.includes('\\')) return '/';
  const gym = portalPath.match(/^\/app\/gyms\/(\d+)(?:[/?#]|$)/);
  if (gym) return `/gym/${gym[1]}`;
  if (portalPath.startsWith('/app/')) return '/';
  return portalPath;
}
