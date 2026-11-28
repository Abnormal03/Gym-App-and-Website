import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from './Logo';

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }) =>
    `rounded-md px-2 py-1.5 text-sm font-medium transition-colors ${isActive ? 'text-[#1649E5]' : 'text-slate-600 hover:text-slate-900'}`;

  return (
    <div className="ui-modern flex min-h-screen flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Gym Platform home">
            <Logo variant="blue" />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            <NavLink to="/" end className={linkCls}>Home</NavLink>
            <NavLink to="/login" className={linkCls}>Sign in</NavLink>
          </nav>
          <button
            type="button"
            className="rounded-md p-2 text-slate-700 hover:bg-slate-100 md:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <nav aria-label="Mobile" className="flex flex-col gap-1 border-t border-slate-200 px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
            <NavLink to="/" end className={linkCls}>Home</NavLink>
            <NavLink to="/login" className={linkCls}>Sign in</NavLink>
          </nav>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 sm:text-sm">
          <Logo variant="blue" className="origin-left scale-90" />
          <p>Prices in ETB. Times shown in Addis Ababa.</p>
        </div>
      </footer>
    </div>
  );
}
