import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../../contexts/AuthContext';
import { ROLE_LABEL } from '../../config/roles';
import { Avatar } from '../common/Layout';

const PROFILE_PATH = {
  MEMBER: '/app/profile',
  GYM_ADMIN: '/admin/profile',
  SUPER_ADMIN: '/platform/profile',
  TRAINER: '/trainer/profile',
  PHYSIOTHERAPIST: '/physio/profile',
  NUTRITION_CONSULTANT: '/nutrition/profile',
  GYM_STAFF: '/staff/account',
};
function NavList({ items, onNavigate, adminMode = false }) {
  return (
    <nav aria-label="Main" className="space-y-0.5 px-3">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
              adminMode
                ? isActive
                  ? 'bg-[#EBF0FF] font-semibold text-[#1649E5]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                : isActive
                  ? 'bg-brand-50 font-semibold text-brand'
                  : 'text-ink-600 hover:bg-ink-50 hover:text-ink'
            }`
          }
        >
          <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Dark sidebar on desktop, slide-over drawer on tablet/phone. */
export default function AppShell({ nav, headerExtra, portal }) {
  const { user, role, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const adminMode = role === 'GYM_ADMIN';
  const sidebar = (onNavigate) => (
    <div className="flex h-full flex-col border-r border-ink-200 bg-white py-5">
      <div className="px-6 pb-7"><Logo variant={adminMode ? 'blue' : 'default'} /></div>
      <p className="px-6 pb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">{portal || ROLE_LABEL[role]}</p>
      <div className="flex-1 overflow-y-auto pb-4"><NavList items={nav} onNavigate={onNavigate} adminMode={adminMode} /></div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar()}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-sheet-in">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 z-10 rounded p-1 text-ink-300 hover:text-white">
              <X className="h-5 w-5" />
            </button>
            {sidebar(() => setOpen(false))}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-ink-100 bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="rounded p-1.5 text-ink-600 hover:bg-ink-50 lg:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">{headerExtra}</div>
        <div className="flex items-center gap-3">
<Link
  to={PROFILE_PATH[role] || '/'}
  aria-label="Open my profile"
  className="flex items-center gap-3 rounded-md px-2 py-1 hover:bg-ink-50"
>
  <div className="hidden text-right sm:block">
    <p className="text-sm font-medium leading-tight">{user?.name}</p>
    <p className="text-xs text-ink-500">{ROLE_LABEL[role]}</p>
  </div>
  <Avatar name={user?.name} src={user?.photoUrl} size="sm" />
</Link>
          <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-ink-600 hover:bg-ink-50">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
            <span className="sr-only sm:hidden">Sign out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
