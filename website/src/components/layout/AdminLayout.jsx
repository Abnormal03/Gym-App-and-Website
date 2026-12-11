import { useEffect, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, MapPin } from 'lucide-react';
import AppShell from './AppShell';
import { AdminGymProvider, useAdminGym } from '../../contexts/AdminGymContext';
import { ADMIN_NAV } from '../../config/navigation';

function gymStatusLabel(g) {
  if (g.approvalStatus === 'PENDING') return 'Pending';
  if (g.approvalStatus === 'REJECTED') return 'Rejected';
  return g.isActive ? 'Active' : 'Inactive';
}

function gymStatusTone(g) {
  if (g.approvalStatus === 'PENDING') return 'bg-amber-50 text-amber-700';
  if (g.approvalStatus === 'REJECTED') return 'bg-red-50 text-red-700';
  return g.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600';
}

function GymSwitcher() {
  const { gyms, gym, selectGym, loading } = useAdminGym();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (loading) {
    return (
      <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-400">
        <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Loading gyms...</span>
      </div>
    );
  }
  if (!gyms.length) {
    return (
      <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">
        <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>No gym yet</span>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative inline-block max-w-full">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Switch active gym"
        onClick={() => setOpen((cur) => !cur)}
        className={`inline-flex h-9 max-w-[14rem] items-center gap-2 rounded-lg border bg-white px-3 text-sm font-medium text-slate-800 shadow-sm transition-colors sm:max-w-xs ${
          open ? 'border-[#1649E5] ring-2 ring-[#1649E5]/15' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        <Building2 className="h-4 w-4 shrink-0 text-[#1649E5]" aria-hidden="true" />
        <span className="truncate">{gym?.name || 'Select gym'}</span>
        <ChevronDown
          className={`ml-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${open ? 'rotate-180 text-slate-600' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Managed gyms"
          className="absolute left-0 z-50 mt-2 w-72 origin-top-left rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg ring-1 ring-black/5 sm:w-80"
        >
          <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Your gyms ({gyms.length})
          </p>
          <div className="max-h-72 space-y-0.5 overflow-y-auto">
            {gyms.map((g) => {
              const selected = String(g.id) === String(gym?.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    selectGym(g.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    selected ? 'bg-[#EBF0FF] text-[#1649E5]' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`truncate text-sm ${selected ? 'font-semibold' : 'font-medium'}`}>{g.name}</span>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${gymStatusTone(g)}`}>
                        {gymStatusLabel(g)}
                      </span>
                    </div>
                    {g.address && (
                      <p className={`mt-0.5 flex items-center gap-1 truncate text-xs ${selected ? 'text-[#1649E5]/80' : 'text-slate-500'}`}>
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{g.address}</span>
                      </p>
                    )}
                  </div>
                  {selected && <Check className="h-4 w-4 shrink-0 text-[#1649E5]" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminLayout() {
  return (
    <AdminGymProvider>
      <AppShell nav={ADMIN_NAV} portal="Gym administration" headerExtra={<GymSwitcher />} />
    </AdminGymProvider>
  );
}
