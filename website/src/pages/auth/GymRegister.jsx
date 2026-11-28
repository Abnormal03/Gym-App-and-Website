import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { gymsApi } from '../../api/gyms.api';
import { useSubmit } from '../../hooks/useSubmit';
import MapPicker from '../../components/common/MapPicker';
import GymRegisterSuccess, { GymRegisterHeader } from './GymRegisterSuccess';

const initial = {
  ownerName: '',
  ownerEmail: '',
  password: '',
  name: '',
  address: '',
  latitude: '',
  longitude: '',
  openingTime: '06:00',
  closingTime: '22:00',
  capacity: '',
  photos: '',
  amenities: '',
};

const NEXT_STEPS = [
  ['Submit your application', 'Owner and gym details.'],
  ['We review it', 'Your application is checked before anything goes live.'],
  ['Your gym appears to members', 'Once approved, members can find and book it.'],
];

const INPUT_CLS =
  'block w-full rounded-lg border border-slate-200/90 bg-[#F1F5F9] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1649E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1649E5]/20';

function FormField({ label, required, hint, className = '', as = 'input', ...props }) {
  const id = useId();
  const Control = as;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-800">
        {label}
        {required && <span className="text-red-600" aria-hidden="true"> *</span>}
      </label>
      <Control id={id} required={required} className={INPUT_CLS} {...props} />
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function GymRegister() {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const { run, pending, error: submitError } = useSubmit();

  const set = (key, value) => setForm((v) => ({ ...v, [key]: value }));
  const pick = (latitude, longitude) => setForm((v) => ({ ...v, latitude: String(latitude), longitude: String(longitude) }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    const body = {
      ...form,
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      capacity: Number(form.capacity),
      photos: form.photos.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
      amenities: form.amenities.split(',').map((x) => x.trim()).filter(Boolean),
    };
    const result = await run(() => gymsApi.register(body), { silent: true });
    if (!result) {
      setError('Could not submit the application. Check your details and try again.');
      return;
    }
    setSubmitted(true);
  }

  if (submitted) return <GymRegisterSuccess />;

  const displayError = submitError?.message || error;

  return (
    <div className="ui-modern flex min-h-screen flex-col bg-white text-slate-900">
      <GymRegisterHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Register your gym</h1>
          <p className="mt-1.5 text-sm text-slate-500">Your application will be reviewed before the gym appears to members.</p>
        </div>

        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            {displayError && (
              <p role="alert" className="mb-6 rounded-lg bg-[#FDF0EE] px-4 py-3 text-sm text-[#B91C1C]">
                {displayError}
              </p>
            )}

            <h2 className="border-b border-slate-200 pb-3 text-base font-bold text-slate-900">Owner account</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <FormField
                label="Owner name"
                placeholder="Full name"
                required
                minLength={2}
                maxLength={100}
                value={form.ownerName}
                onChange={(e) => set('ownerName', e.target.value)}
              />
              <FormField
                label="Owner email"
                type="email"
                placeholder="you@example.com"
                required
                value={form.ownerEmail}
                onChange={(e) => set('ownerEmail', e.target.value)}
              />
              <FormField
                label="Password"
                type="password"
                autoComplete="new-password"
                placeholder="Create a password"
                required
                minLength={8}
                maxLength={72}
                hint="At least 8 characters, with a letter and a number."
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
              />
            </div>

            <h2 className="mt-8 border-b border-slate-200 pb-3 text-base font-bold text-slate-900">Gym details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <FormField
                label="Gym name"
                placeholder="Gym name"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
              />
              <FormField
                label="Address"
                placeholder="Street, area"
                required
                minLength={3}
                value={form.address}
                onChange={(e) => set('address', e.target.value)}
              />

              <div className="sm:col-span-2">
                <MapPicker lat={form.latitude} lng={form.longitude} onPick={pick} variant="blue" hideHint />
              </div>

              <FormField
                label="Latitude"
                type="number"
                step="any"
                min="-90"
                max="90"
                placeholder="e.g. 9.03"
                required
                value={form.latitude}
                onChange={(e) => set('latitude', e.target.value)}
              />
              <FormField
                label="Longitude"
                type="number"
                step="any"
                min="-180"
                max="180"
                placeholder="e.g. 38.74"
                required
                value={form.longitude}
                onChange={(e) => set('longitude', e.target.value)}
              />
              <FormField
                label="Opening time"
                type="time"
                required
                value={form.openingTime}
                onChange={(e) => set('openingTime', e.target.value)}
              />
              <FormField
                label="Closing time"
                type="time"
                required
                value={form.closingTime}
                onChange={(e) => set('closingTime', e.target.value)}
              />
              <FormField
                label="Capacity"
                type="number"
                min="1"
                placeholder="People at the same time"
                required
                value={form.capacity}
                onChange={(e) => set('capacity', e.target.value)}
              />
              <FormField
                as="textarea"
                rows={3}
                label="Photo links"
                placeholder="One URL per line"
                value={form.photos}
                onChange={(e) => set('photos', e.target.value)}
              />
              <FormField
                label="Amenities"
                placeholder="Wi-Fi, Parking, Shower"
                hint="Comma separated."
                className="sm:col-span-2"
                value={form.amenities}
                onChange={(e) => set('amenities', e.target.value)}
              />
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-slate-500">
                Already applied?{' '}
                <Link className="font-semibold text-[#1649E5] hover:underline" to="/login">
                  Sign in to check status
                </Link>
              </p>
              <button
                type="submit"
                disabled={pending}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1649E5] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123CC2] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Submit application
              </button>
            </div>
          </form>

          <aside className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">What happens next</h2>
            <ol className="mt-5 space-y-5">
              {NEXT_STEPS.map(([title, desc], i) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EBF0FF] text-xs font-bold text-[#1649E5]">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </main>
    </div>
  );
}
