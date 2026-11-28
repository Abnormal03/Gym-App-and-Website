import { Link } from 'react-router-dom';
import { CalendarCheck, CreditCard, Users, Wallet, UserCog, Gauge } from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { bookingsApi } from '../../api/bookings.api';
import { providersApi } from '../../api/providers.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useAdminGym } from '../../contexts/AdminGymContext';
import GymGate from '../../components/common/GymGate';
import { PageHeader, StatCard } from '../../components/common/Layout';
import { EmptyState, ErrorState, SkeletonList } from '../../components/common/states';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDate, formatRange } from '../../utils/format';
import { initials } from '../../utils/format';

function BookingRow({ b }) {
  const start = b.slotStart ? new Date(b.slotStart) : null;
  const end = b.slotEnd ? new Date(b.slotEnd) : null;
  const dateStr = start
    ? start.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
    : '—';
  const timeStr =
    start && end
      ? `${start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} – ${end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
      : '—';
  const name = b.user?.name || 'Member';
  return (
    <tr className="border-b border-ink-100 last:border-0">
      <td className="py-3 pr-4">
        <div className="flex items-center gap-3">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand"
            aria-hidden="true"
          >
            {initials(name)}
          </span>
          <span className="font-medium text-slate-900">{name}</span>
        </div>
      </td>
      <td className="py-3 pr-4 text-sm text-ink-600">{dateStr}</td>
      <td className="py-3 pr-4 text-sm text-ink-600">{timeStr}</td>
      <td className="py-3 pr-4 text-sm text-ink-600">{b.package?.name || '—'}</td>
      <td className="py-3">
        <StatusBadge status={b.status} />
      </td>
    </tr>
  );
}

function Content({ gym }) {
  const totals = useAsync(() => adminApi.dashboard(gym.id), [gym.id]);
  const stats = useAsync(() => bookingsApi.stats(gym.id), [gym.id]);
  const providers = useAsync(() => providersApi.adminList({ gymId: gym.id, limit: 1 }), [gym.id]);
  const payouts = useAsync(() => adminApi.payouts('PENDING'), []);
  const bookings = useAsync(() => bookingsApi.forGym(gym.id), [gym.id]);

  const t = totals.data || {};
  const s = stats.data || {};
  const pending = payouts.data ? asList(payouts.data, 'payouts').length : null;
  const recent = [...(bookings.data || [])]
    .sort((a, b) => new Date(b.slotStart) - new Date(a.slotStart))
    .slice(0, 8);

  return (
    <>
      <PageHeader title="Overview" subtitle={`Booking and provider details are for ${gym.name}.`} />
      {totals.error && !totals.data ? (
        <ErrorState error={totals.error} onRetry={totals.reload} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Gyms on the platform"
            value={t.totalGyms ?? '—'}
            icon={Gauge}
            loading={totals.loading && !totals.data}
          />
          <StatCard
            label="Members"
            value={t.totalUsers}
            icon={Users}
            loading={totals.loading && !totals.data}
          />
          <StatCard
            label="Bookings"
            value={t.totalBookings}
            hint={stats.data ? `${s.confirmed ?? 0} confirmed · ${s.pending ?? 0} waiting payment` : undefined}
            icon={CalendarCheck}
            loading={totals.loading && !totals.data}
          />
          <StatCard
            label="Payments"
            value={t.totalPayments}
            icon={CreditCard}
            loading={totals.loading && !totals.data}
          />
          <StatCard
            label="Trainers and physios here"
            value={providers.data?.total ?? '—'}
            icon={UserCog}
            loading={providers.loading && !providers.data}
          />
          {pending !== null && (
            <StatCard label="Payout requests waiting" value={pending} icon={Wallet} />
          )}
        </div>
      )}

      {/* Latest bookings table */}
      <div className="mt-6 card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <h2 className="text-xl font-semibold">Latest bookings at {gym.name}</h2>
          <Link to="/admin/bookings" className="text-sm font-medium text-brand hover:underline">
            All bookings
          </Link>
        </div>
        <div className="overflow-x-auto">
          {bookings.loading && !bookings.data ? (
            <div className="p-5"><SkeletonList rows={4} /></div>
          ) : bookings.error ? (
            <div className="p-5"><ErrorState error={bookings.error} onRetry={bookings.reload} /></div>
          ) : recent.length === 0 ? (
            <div className="p-5"><EmptyState title="No bookings yet" /></div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-ink-100 bg-ink-50">
                  <th className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-ink-500">Member</th>
                  <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wider text-ink-500">Date</th>
                  <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wider text-ink-500">Time</th>
                  <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wider text-ink-500">Package</th>
                  <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wider text-ink-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 px-5">
                {recent.map((b) => (
                  <tr key={b.id} className="border-b border-ink-100 last:border-0">
                    <td className="px-5 py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand" aria-hidden="true">
                          {initials(b.user?.name || 'M')}
                        </span>
                        <span className="font-medium text-slate-900">{b.user?.name || 'Member'}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-sm text-ink-600">
                      {b.slotStart ? new Date(b.slotStart).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '—'}
                    </td>
                    <td className="py-3 pr-4 text-sm text-ink-600">
                      {b.slotStart && b.slotEnd
                        ? `${new Date(b.slotStart).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} – ${new Date(b.slotEnd).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
                        : '—'}
                    </td>
                    <td className="py-3 pr-4 text-sm text-ink-600">{b.package?.name || '—'}</td>
                    <td className="py-3 pr-4"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

export default function AdminDashboard() {
  useAdminGym();
  return <GymGate>{(gym) => <Content gym={gym} />}</GymGate>;
}
