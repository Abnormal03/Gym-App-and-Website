import { useState } from 'react';
import { Award, Pencil, Play } from 'lucide-react';
import { meApi } from '../../api/me.api';
import { providersApi } from '../../api/providers.api';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import { useAuth } from '../../contexts/AuthContext';
import { AsyncView, EmptyState } from '../../components/common/states';
import { Avatar, Stars } from '../../components/common/Layout';
import { TextArea, TextField } from '../../components/common/Field';
import Button from '../../components/common/Button';
import ImageUploader from '../../components/common/ImageUploader';
import { collect, isUrl, numberInRange } from '../../utils/validators';
import { formatDate, splitCsv } from '../../utils/format';
import { ROLE_LABEL } from '../../config/roles';
import { youtubeEmbed } from '../../utils/youtube';

function EditProfile({ profile, onCancel, onSaved }) {
  const { user, updateUser } = useAuth();
  const p = profile?.provider || profile || {};
  const [v, setV] = useState({
    name: p.name || user.name || '',
    bio: p.bio || '',
    specializations: (p.specializations || []).join(', '),
    experienceYears: p.experienceYears ?? '',
    certifications: (p.certifications || []).join(', '),
    photoUrl: p.photoUrl || user.photoUrl || '',
    introVideoUrl: p.introVideoUrl || '',
  });
  const [errors, setErrors] = useState({});
  const { run, pending, fieldErrors } = useSubmit();
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  const err = (k) => errors[k] || fieldErrors[k];

  const submit = async (e) => {
    e.preventDefault();
    const found = collect({
      name: () => (v.name.trim().length < 2 || v.name.trim().length > 100 ? 'Name must be between 2 and 100 characters.' : null),
      experienceYears: () => (v.experienceYears === '' ? null : numberInRange(v.experienceYears, { min: 0, max: 60, integer: true, label: 'Experience' })),
      photoUrl: () => (v.photoUrl && !isUrl(v.photoUrl) ? 'Enter a full http(s) link.' : null),
      bio: () => (v.bio.length > 1000 ? 'Keep the bio under 1000 characters.' : null),
      introVideoUrl: () => (v.introVideoUrl.trim() && !/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=[\w-]{11}|shorts\/[\w-]{11})|youtu\.be\/[\w-]{11})(?:[?&][^\s]*)?$/.test(v.introVideoUrl.trim()) ? 'Enter a YouTube watch, youtu.be, or Shorts video link.' : null),
    });
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      name: v.name.trim(),
      bio: v.bio.trim(),
      specializations: splitCsv(v.specializations),
      certifications: splitCsv(v.certifications),
      ...(v.experienceYears !== '' ? { experienceYears: Number(v.experienceYears) } : {}),
      ...(v.photoUrl.trim() ? { photoUrl: v.photoUrl.trim() } : {}),
      introVideoUrl: v.introVideoUrl.trim() || null,
    };
    const result = await run(() => meApi.updateProfile(body), { success: 'Profile saved' });
    if (result) {
      updateUser({ name: body.name, ...(body.photoUrl ? { photoUrl: body.photoUrl } : {}) });
      onSaved();
    }
  };

  return (
    <section className="card">
      <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-3">
        <h2 className="text-xl">Edit profile</h2>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
      <form onSubmit={submit} noValidate className="space-y-4 p-5">
        <TextField label="Name" value={v.name} onChange={set('name')} error={err('name')} />
        <TextArea label="About" rows={4} value={v.bio} onChange={set('bio')} error={err('bio')} hint="Shown to members when they choose you." />
        <TextField label="Specialties" value={v.specializations} onChange={set('specializations')} hint="Comma separated, e.g. Strength, Mobility." />
        <TextField label="Certifications" value={v.certifications} onChange={set('certifications')} hint="Comma-separated certification names." />
        <TextField label="Years of experience" type="number" min="0" value={v.experienceYears} onChange={set('experienceYears')} error={err('experienceYears')} />
        <TextField label="Intro video (YouTube link)" value={v.introVideoUrl} onChange={set('introVideoUrl')} error={err('introVideoUrl')} hint="Leave blank to remove the video." />
        <ImageUploader label="Profile photo" name={v.name} value={v.photoUrl} onChange={(url) => setV((x) => ({ ...x, photoUrl: url }))} />
        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" loading={pending}>Save profile</Button>
          <Button variant="secondary" onClick={onCancel} disabled={pending}>Cancel</Button>
        </div>
      </form>
    </section>
  );
}

function ProfilePreview({ profile, reviews }) {
  const name = profile.name || 'Provider';
  const role = ROLE_LABEL[profile.type] || 'Provider';
  const video = youtubeEmbed(profile.introVideoUrl);
  const specialties = profile.specializations || [];
  const certifications = profile.certifications || [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={name} src={isUrl(profile.photoUrl) ? profile.photoUrl : null} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold text-ink">{name}</h1>
            <p className="text-sm text-ink-500">
              {role}{profile.experienceYears > 0 ? ` · ${profile.experienceYears} years experience` : ''}
            </p>
            {profile.ratingCount > 0 && <div className="mt-1"><Stars value={profile.ratingAvg} count={profile.ratingCount} /></div>}
          </div>
        </div>
        <Button icon={Pencil} onClick={() => profile.onEdit()}>Edit profile</Button>
      </header>

      <section aria-label="Intro video" className="relative flex aspect-video max-h-[360px] items-center justify-center overflow-hidden rounded-2xl bg-slate-900">
        {video ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={video}
            title={`${name} intro video`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-center text-white/70">
            <Play className="h-10 w-10" aria-hidden="true" />
            <p>No intro video added</p>
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-medium text-brand">Intro video</span>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Specialties</h2>
        {specialties.length ? (
          <ul className="flex flex-wrap gap-2">
            {specialties.map((specialty, index) => <li key={`${specialty}-${index}`} className="rounded-full bg-brand-50 px-3 py-1 text-sm text-brand">{specialty}</li>)}
          </ul>
        ) : <p className="text-sm text-ink-500">Add your specialties to help clients find you.</p>}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">About</h2>
        <div className="card min-h-14 p-4 text-ink-700">{profile.bio || <span className="text-ink-500">Add a short introduction about your services.</span>}</div>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Certifications</h2>
        {certifications.length ? (
          <ul className="space-y-2">
            {certifications.map((certification, index) => (
              <li key={`${certification}-${index}`} className="card flex items-center gap-3 p-4">
                <Award className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                {isUrl(certification) ? (
                  <a className="font-medium text-brand underline" href={certification} target="_blank" rel="noreferrer">View certificate {index + 1}</a>
                ) : <span className="font-medium">{certification}</span>}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-500">Add your certifications to your profile.</p>}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Client reviews</h2>
        <div className="card p-4">
          <AsyncView
            state={reviews}
            skeleton={<div role="status" className="py-4 text-center text-sm text-ink-500">Loading reviews…</div>}
            isEmpty={(data) => (data?.items || []).length === 0}
            empty={<p className="py-4 text-center text-sm text-ink-500">No reviews yet.</p>}
          >
            {(data) => (
              <ul className="divide-y divide-ink-100">
                {(data.items || []).map((review) => (
                  <li key={review.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Stars value={review.rating} />
                      <time className="text-sm text-ink-500" dateTime={review.createdAt}>{formatDate(review.createdAt)}</time>
                    </div>
                    {review.comment && <p className="text-ink-700">{review.comment}</p>}
                    <p className="text-sm text-ink-500">{review.reviewerFirstName || 'Member'}</p>
                  </li>
                ))}
              </ul>
            )}
          </AsyncView>
        </div>
      </section>
    </div>
  );
}

export default function ProviderProfile() {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const profile = useAsync(() => meApi.profile(), []);
  const reviews = useAsync(() => providersApi.reviews(user.id, { limit: 20 }), [user.id]);

  return (
    <AsyncView state={profile} isEmpty={(data) => !data} empty={<EmptyState title="Profile unavailable" />}>
      {(data) => editing
        ? <EditProfile profile={data} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); profile.reload(); }} />
        : <ProfilePreview profile={{ ...(data.provider || data), onEdit: () => setEditing(true) }} reviews={reviews} />}
    </AsyncView>
  );
}
