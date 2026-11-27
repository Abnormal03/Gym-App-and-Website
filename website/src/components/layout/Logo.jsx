export default function Logo({ light = false, variant = 'default', className = '' }) {
  if (variant === 'blue' || variant === 'onBlue') {
    const onBlue = variant === 'onBlue';
    return (
      <span className={`inline-flex items-center gap-2.5 ${className}`}>
        <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill={onBlue ? 'rgba(255,255,255,0.18)' : '#1649E5'} />
          <rect x="9" y="14.75" width="14" height="2.5" rx="1.25" fill="#fff" />
          <rect x="9.5" y="11" width="2.5" height="10" rx="1.25" fill="#fff" />
          <rect x="20" y="11" width="2.5" height="10" rx="1.25" fill="#fff" />
        </svg>
        <span className={`text-[17px] font-bold tracking-tight ${onBlue ? 'text-white' : 'text-slate-900'}`}>Gym Platform</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill={light ? '#fff' : '#101B18'} />
        <rect x="5" y="14" width="22" height="4" rx="2" fill="#E8590C" />
        <rect x="7" y="9" width="3" height="14" rx="1.5" fill={light ? '#101B18' : '#fff'} />
        <rect x="22" y="9" width="3" height="14" rx="1.5" fill={light ? '#101B18' : '#fff'} />
      </svg>
      <span className={`font-display text-xl font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>Gym Platform</span>
    </span>
  );
}
