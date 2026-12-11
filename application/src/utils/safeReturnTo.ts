export const safeReturnTo = (candidate: unknown): string | null => {
  if (typeof candidate !== 'string' || !candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) {
    return null;
  }
  try {
    const parsed = new URL(candidate, 'https://member-app.invalid');
    if (parsed.origin !== 'https://member-app.invalid') return null;
    if (parsed.pathname === '/login' || parsed.pathname === '/signup' || parsed.pathname === '/Signup') return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
};

export const currentInternalPath = (): string | null => {
  if (typeof window === 'undefined') return null;
  return safeReturnTo(`${window.location.pathname}${window.location.search}${window.location.hash}`);
};
