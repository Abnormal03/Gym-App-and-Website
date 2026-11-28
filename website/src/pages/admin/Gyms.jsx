import { useRef, useState } from 'react';
import { Clock, Dumbbell, MapPin, Pencil, Plus, PowerOff, Power, Search, Users } from 'lucide-react';

import { gymsApi } from '../../api/gyms.api';
import { useAdminGym } from '../../contexts/AdminGymContext';
import { useSubmit } from '../../hooks/useSubmit';
import { useToast } from '../../contexts/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';

import Modal, { ConfirmDialog } from '../../components/common/Modal';
import Button from '../../components/common/Button';
import { TextField } from '../../components/common/Field';
import ImageUploader from '../../components/common/ImageUploader';
import MapPicker from '../../components/common/MapPicker';
import { ErrorState, SkeletonGrid } from '../../components/common/states';

import { collect, isUrl, numberInRange, required } from '../../utils/validators';
import { splitCsv } from '../../utils/format';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function AdminGyms() {
  const { gyms, loading, error, reload } = useAdminGym();

  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState('all');
  const [form, setForm] = useState(null); // null | 'new' | gym object
  const [changingActivity, setChangingActivity] = useState(null);
  const deactivate = useSubmit();

  const query = search.trim().toLowerCase();
  const filtered = gyms.filter((g) => {
    const matchesQuery = (g.name || '').toLowerCase().includes(query) || (g.address || '').toLowerCase().includes(query);
    const matchesActivity = activityFilter === 'all' || Boolean(g.isActive) === (activityFilter === 'active');
    return matchesQuery && matchesActivity;
  });

  const confirmActivityChange = async () => {
    const nextActive = !changingActivity.isActive;
    const ok = await deactivate.run(() => gymsApi.update(changingActivity.id, { isActive: nextActive }), {
      success: nextActive ? 'Gym reactivated' : 'Gym deactivated',
    });
    if (ok) {
      setChangingActivity(null);
      reload();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl sm:text-4xl">Gyms</h1>
          <p className="mt-1 text-ink-500">Manage gyms, locations, photos and capacity.</p>
        </div>
        <Button icon={Plus} onClick={() => setForm('new')}>New gym</Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="gym-search" className="sr-only">Search gyms</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input id="gym-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search gyms by name or address" className="input pl-9" />
        </div>
        <label className="sr-only" htmlFor="gym-activity-filter">Filter gyms by status</label>
        <select id="gym-activity-filter" value={activityFilter} onChange={(e) => setActivityFilter(e.target.value)} className="input sm:w-48">
          <option value="all">All gyms</option>
          <option value="active">Active gyms</option>
          <option value="inactive">Deactivated gyms</option>
        </select>
      </div>

      {loading && !gyms.length && <SkeletonGrid count={3} />}
      {error && !gyms.length && <ErrorState error={error} onRetry={reload} title="Could not load your gyms" />}

      {!loading && !error && filtered.length === 0 && (
        <div className="card p-10 text-center">
          <Dumbbell className="mx-auto mb-3 h-10 w-10 text-ink-300" aria-hidden="true" />
          <h2 className="text-xl">{search || activityFilter !== 'all' ? 'No matching gyms' : 'No gyms yet'}</h2>
          <p className="mt-1 text-ink-500">{search || activityFilter !== 'all' ? 'Try another search or status filter.' : 'Add your first gym to get started.'}</p>
          {!search && activityFilter === 'all' && <div className="mt-4"><Button icon={Plus} onClick={() => setForm('new')}>New gym</Button></div>}
        </div>
      )}

      {filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((gym) => {
            const photos = Array.isArray(gym.photos) ? gym.photos.filter(Boolean) : [];
            const heroPhoto = photos[0];
            return (
              <article key={gym.id} className="card overflow-hidden">
                {/* Single wide hero photo */}
                {heroPhoto ? (
                  <div className="relative h-44 overflow-hidden bg-ink-100">
                    <img
                      src={heroPhoto}
                      alt={`${gym.name}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-full w-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                    {photos.length > 1 && (
                      <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                        {photos.length} photos
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex h-44 items-center justify-center bg-ink-100">
                    <Dumbbell className="h-12 w-12 text-ink-300" aria-hidden="true" />
                  </div>
                )}

                <div className="space-y-4 p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-semibold">{gym.name}</h2>
                      {gym.approvalStatus && gym.approvalStatus !== 'APPROVED' && (
                        <StatusBadge status={gym.approvalStatus} label={gym.approvalStatus === 'PENDING' ? 'Pending approval' : 'Rejected'} />
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{gym.address || 'No address provided'}</span>
                      <span className="text-ink-300">·</span>
                      <span>{photos.length} photo{photos.length === 1 ? '' : 's'}</span>
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-ink-50 p-3">
                      <div className="flex items-center gap-1.5 text-xs text-ink-500">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Hours
                      </div>
                      <p className="mt-1 text-sm font-semibold">{gym.openingTime || '--:--'} – {gym.closingTime || '--:--'}</p>
                    </div>
                    <div className="rounded-lg bg-ink-50 p-3">
                      <div className="flex items-center gap-1.5 text-xs text-ink-500">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        Capacity
                      </div>
                      <p className="mt-1 text-sm font-semibold">{gym.capacity ?? 'N/A'}</p>
                    </div>
                  </div>

                  {Array.isArray(gym.amenities) && gym.amenities.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {gym.amenities.slice(0, 5).map((a, i) => (
                        <li key={`${a}-${i}`} className="rounded-full border border-ink-200 px-2.5 py-0.5 text-xs font-medium text-ink-600">{a}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-ink-400">No amenities listed</p>
                  )}

                  <div className="flex gap-2 border-t border-ink-100 pt-4">
                    <Button variant="secondary" icon={Pencil} className="flex-1" onClick={() => setForm(gym)}>Edit</Button>
                    <Button variant={gym.isActive ? 'dangerOutline' : 'secondary'} icon={gym.isActive ? PowerOff : Power} onClick={() => setChangingActivity(gym)}>
                      {gym.isActive ? 'Deactivate' : 'Reactivate'}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {form && <GymForm gym={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={reload} />}

      <ConfirmDialog
        open={Boolean(changingActivity)}
        title={`${changingActivity?.isActive ? 'Deactivate' : 'Reactivate'} ${changingActivity?.name}?`}
        message={changingActivity?.isActive
          ? 'Members will no longer see or book this gym. Existing bookings and data are kept.'
          : changingActivity?.approvalStatus === 'APPROVED'
            ? 'This gym will become visible and bookable by members again.'
            : 'This gym will be marked active, but it will remain unavailable to members until platform approval.'}
        confirmLabel={changingActivity?.isActive ? 'Deactivate' : 'Reactivate'}
        danger={Boolean(changingActivity?.isActive)}
        loading={deactivate.pending}
        onConfirm={confirmActivityChange}
        onClose={() => setChangingActivity(null)}
      />
    </div>
  );
}

/* ---------- Create / edit form ---------- */

function GymForm({ gym, onClose, onSaved }) {
  const editing = Boolean(gym);
  const toast = useToast();

  const [v, setV] = useState({
    name: gym?.name || '',
    address: gym?.address || '',
    latitude: gym?.latitude ?? '',
    longitude: gym?.longitude ?? '',
    openingTime: gym?.openingTime || '06:00',
    closingTime: gym?.closingTime || '22:00',
    capacity: gym?.capacity ?? '',
    photos: Array.isArray(gym?.photos) ? gym.photos : [], // always an array of links
    amenities: Array.isArray(gym?.amenities) ? gym.amenities.join(', ') : '',
  });
  const [errors, setErrors] = useState({});
  const { run, pending, error, fieldErrors } = useSubmit();

  const set = (key) => (e) => setV((cur) => ({ ...cur, [key]: e.target.value }));
  const err = (key) => errors[key] || fieldErrors[key];

  // Map click: fill latitude/longitude and a short address ("Piassa, Addis Ababa").
  // The address follows the pin until you type in the Address box yourself.
  const addressTyped = useRef(false);
  const pick = async (lat, lng) => {
    setV((cur) => ({ ...cur, latitude: String(lat), longitude: String(lng) }));
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=en&zoom=18&lat=${lat}&lon=${lng}`);
      const j = await r.json();
      const a = j.address || {};
      const area = a.neighbourhood || a.suburb || a.quarter || a.city_district || a.residential || a.road || j.name;
      const city = a.city || a.town || a.village || a.state;
      const short = [...new Set([area, city].filter(Boolean))].join(', ');
      if (short && !addressTyped.current) setV((cur) => ({ ...cur, address: short }));
    } catch {
      /* the address can be typed by hand */
    }
  };

  const submit = async (e) => {
    e.preventDefault();

    const found = collect({
      name: () => required(v.name, 'Name'),
      address: () => required(v.address, 'Address'),
      latitude: () => numberInRange(v.latitude, { min: -90, max: 90, label: 'Latitude' }),
      longitude: () => numberInRange(v.longitude, { min: -180, max: 180, label: 'Longitude' }),
      openingTime: () => (TIME.test(v.openingTime) ? null : 'Use HH:mm.'),
      closingTime: () => (!TIME.test(v.closingTime) ? 'Use HH:mm.' : v.closingTime <= v.openingTime ? 'Closing must be after opening.' : null),
      capacity: () => numberInRange(v.capacity, { min: 1, integer: true, label: 'Capacity' }),
      photos: () => (v.photos.every(isUrl) ? null : 'Every photo must be a valid http(s) link.'),
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      name: v.name.trim(),
      address: v.address.trim(),
      latitude: Number(v.latitude),
      longitude: Number(v.longitude),
      openingTime: v.openingTime,
      closingTime: v.closingTime,
      capacity: Number(v.capacity),
      photos: v.photos,
      amenities: splitCsv(v.amenities),
    };

    const saved = await run(() => (editing ? gymsApi.update(gym.id, body) : gymsApi.create(body)));
    if (saved) {
      if (saved.approvalStatus === 'PENDING') {
        toast.success('Sent for platform review. Members cannot see or book this gym until it is approved.');
      } else toast.success(editing ? 'Gym updated' : 'Gym created');
      onSaved();
      onClose();
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? `Edit ${gym.name}` : 'New gym'}
      size="lg"
      locked={pending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button type="submit" form="gym-form" loading={pending}>{editing ? 'Save changes' : 'Create gym'}</Button>
        </>
      }
    >
      <form id="gym-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField className="sm:col-span-2" label="Gym name" value={v.name} onChange={set('name')} error={err('name')} required />
        <TextField className="sm:col-span-2" label="Address" value={v.address} onChange={(e) => { addressTyped.current = true; set('address')(e); }} error={err('address')} required />
        <div className="sm:col-span-2">
          <MapPicker lat={v.latitude} lng={v.longitude} onPick={pick} />
        </div>
        <TextField label="Latitude" type="number" step="any" value={v.latitude} onChange={set('latitude')} error={err('latitude')} required />
        <TextField label="Longitude" type="number" step="any" value={v.longitude} onChange={set('longitude')} error={err('longitude')} required />
        <TextField label="Opens" type="time" value={v.openingTime} onChange={set('openingTime')} error={err('openingTime')} required />
        <TextField label="Closes" type="time" value={v.closingTime} onChange={set('closingTime')} error={err('closingTime')} required />
        <TextField className="sm:col-span-2" label="Capacity" type="number" min="1" value={v.capacity} onChange={set('capacity')} error={err('capacity')} hint="People allowed at the same time." required />

        <div className="sm:col-span-2">
          <ImageUploader photos={v.photos} onChange={(photos) => setV((cur) => ({ ...cur, photos }))} />
          {err('photos') && <p role="alert" className="mt-1 text-sm text-red-600">{err('photos')}</p>}
        </div>

        <TextField className="sm:col-span-2" label="Amenities" value={v.amenities} onChange={set('amenities')} hint="Comma separated, e.g. Wi-Fi, Parking, Shower." />

        {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{error.message}</p>}
      </form>
    </Modal>
  );
}
