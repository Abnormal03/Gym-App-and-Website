import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  Dumbbell,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Pencil,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { packagesApi } from '../../api/packages.api';
import { asList } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { useAdminGym } from '../../contexts/AdminGymContext';
import { ErrorState, SkeletonList } from '../../components/common/states';
import Modal from '../../components/common/Modal';
import { cloudinaryReady, uploadImage } from '../../utils/cloudinary';
import GymWebsiteTemplate from '../public/GymWebsiteTemplate';

const emptySettings = {
  logoUrl: '',
  primaryColor: '#1D4ED8',
  headline: '',
  intro: '',
  contactEmail: '',
  contactPhone: '',
};

const COLOR_SWATCHES = ['#1D4ED8', '#EA580C', '#0B7A4B', '#7C3AED', '#B91C1C', '#334155'];

const INPUT_CLS =
  'mt-1.5 block w-full rounded-lg border border-slate-200/90 bg-[#F1F5F9] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1649E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1649E5]/20';

function toFormState(website) {
  return {
    ...emptySettings,
    ...website,
    logoUrl: website?.logoUrl || '',
    primaryColor: /^#[0-9a-f]{6}$/i.test(website?.primaryColor || '') ? website.primaryColor.toUpperCase() : '#1D4ED8',
    headline: website?.headline || '',
    intro: website?.intro || '',
    contactEmail: website?.contactEmail || '',
    contactPhone: website?.contactPhone || '',
  };
}

function relativeLuminance(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const channels = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastWithWhite(hex) {
  const lum = relativeLuminance(hex);
  if (lum === null) return null;
  return (1 + 0.05) / (lum + 0.05);
}

function PreviewModal({ gym, website, packages, onClose }) {
  if (!gym) return null;
  return (
    <Modal open onClose={onClose} title={`Preview · ${gym.name}`} size="xl">
      <div className="max-h-[78vh] overflow-auto rounded-xl border border-slate-200">
        <GymWebsiteTemplate
          gym={gym}
          website={website}
          packages={packages}
          bookingHref={`/app/gyms/${gym.id}/book`}
          preview
        />
      </div>
    </Modal>
  );
}

export default function AdminWebsite() {
  const { gym: activeGym, selectGym } = useAdminGym();
  const state = useAsync(() => adminApi.website(), []);
  const gyms = state.data?.gyms || [];

  const [step, setStep] = useState('edit'); // 'edit' | 'publish'
  const [initializedStep, setInitializedStep] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState(emptySettings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [publishingId, setPublishingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [previewModalGym, setPreviewModalGym] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const logoInputRef = useRef(null);

  useEffect(() => {
    if (!gyms.length) return;
    if (activeGym && gyms.some((g) => String(g.id) === String(activeGym.id))) {
      setSelectedId(String(activeGym.id));
    } else if (!gyms.some((g) => String(g.id) === String(selectedId))) {
      setSelectedId(String(gyms[0].id));
    }
  }, [gyms, activeGym, selectedId]);

  useEffect(() => {
    if (!state.data?.website) return;
    setForm(toFormState(state.data.website));
    if (!initializedStep) {
      setStep(state.data.website.headline?.trim() ? 'publish' : 'edit');
      setInitializedStep(true);
    }
  }, [state.data?.website, initializedStep]);

  const gym = gyms.find((item) => String(item.id) === String(selectedId)) || gyms[0] || null;
  const previewTarget = previewModalGym || gym;

  const packagesState = useAsync(
    () => packagesApi.adminList({ gymId: previewTarget?.id, isActive: true }),
    [previewTarget?.id],
    { enabled: Boolean(previewTarget?.id) },
  );
  const packages = asList(packagesState.data, 'packages').filter((item) => item.isActive !== false);

  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const brandColor = /^#[0-9a-f]{6}$/i.test(form.primaryColor) ? form.primaryColor : '#1D4ED8';
  const whiteContrast = contrastWithWhite(brandColor);
  const readableWhiteText = whiteContrast === null ? true : whiteContrast >= 4.5;

  async function handleLogoUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setLogoError('');
    setUploadingLogo(true);
    try {
      const url = await uploadImage(file);
      setForm((current) => ({ ...current, logoUrl: url }));
    } catch (reason) {
      setLogoError(reason?.message || 'Logo upload failed. Please try again.');
    } finally {
      setUploadingLogo(false);
    }
  }

  async function saveTemplate(event) {
    event.preventDefault();
    if (!form.headline.trim()) {
      setError('Add a headline before continuing.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const saved = await adminApi.updateWebsite({
        logoUrl: form.logoUrl.trim() || null,
        headline: form.headline.trim(),
        primaryColor: brandColor,
        intro: form.intro.trim() || null,
        contactEmail: form.contactEmail.trim() || null,
        contactPhone: form.contactPhone.trim() || null,
      });
      setForm(toFormState(saved));
      state.setData((current) => ({ ...current, website: saved }));
      setMessage('Website template saved. Choose which gyms to publish below.');
      setStep('publish');
    } catch (reason) {
      setError(reason.message || 'Could not save website template.');
    } finally {
      setSaving(false);
    }
  }

  async function togglePublication(targetGym) {
    if (!targetGym) return;
    setPublishingId(targetGym.id);
    setError('');
    setMessage('');
    try {
      const updated = await adminApi.publishWebsite(targetGym.id, !targetGym.websitePublished);
      state.setData((current) => ({
        ...current,
        gyms: current.gyms.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
      }));
      setMessage(
        updated.websitePublished
          ? `${targetGym.name} is now live at /gyms/${targetGym.id}.`
          : `${targetGym.name} website has been unpublished.`,
      );
    } catch (reason) {
      setError(reason.message || 'Could not update publication.');
    } finally {
      setPublishingId(null);
    }
  }

  async function copyLink(gymId) {
    const url = `${window.location.origin}/gyms/${gymId}`;
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedId(gymId);
      setTimeout(() => setCopiedId((cur) => (cur === gymId ? null : cur)), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  if (state.loading && !state.data) {
    return (
      <div className="ui-modern space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Gym website</h1>
        <SkeletonList rows={4} />
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="ui-modern space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Gym website</h1>
        <ErrorState error={state.error} onRetry={state.reload} />
      </div>
    );
  }

  if (step === 'publish') {
    const savedWebsite = toFormState(state.data?.website);
    return (
      <div className="ui-modern space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Gym websites</h1>
              <span className="rounded-full bg-[#EBF0FF] px-2.5 py-0.5 text-xs font-semibold text-[#1649E5]">
                Template ready
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Publish your saved website template to the gyms you want live, or edit the template anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMessage('');
              setError('');
              setForm(savedWebsite);
              setStep('edit');
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1649E5] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123CC2]"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit template
          </button>
        </div>

        {message && (
          <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-[#FDF0EE] px-4 py-3 text-sm text-[#B91C1C]">
            {error}
          </p>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {savedWebsite.logoUrl ? (
                <img
                  src={savedWebsite.logoUrl}
                  alt="Website logo"
                  className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 object-cover"
                />
              ) : (
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: savedWebsite.primaryColor }}
                >
                  <Dumbbell className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-base font-bold text-slate-900">
                    {savedWebsite.headline || 'Shared website template'}
                  </h2>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: savedWebsite.primaryColor }} />
                    {savedWebsite.primaryColor}
                  </span>
                </div>
                <p className="mt-1 truncate text-sm text-slate-500">
                  {savedWebsite.intro || 'No additional intro text set.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessage('');
                setError('');
                setForm(savedWebsite);
                setStep('edit');
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit template
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Choose gyms to publish</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Only approved, active gyms can go live with your template.
              </p>
            </div>
          </div>

          {gyms.length === 0 ? (
            <p className="rounded-lg bg-[#F8FAFC] p-4 text-sm text-slate-600">
              Add a gym under Gyms before publishing its website.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {gyms.map((item) => {
                const eligible = item.approvalStatus === 'APPROVED' && item.isActive;
                const statusLabel =
                  item.approvalStatus === 'APPROVED'
                    ? 'Approved'
                    : item.approvalStatus === 'PENDING'
                      ? 'Pending approval'
                      : 'Rejected';
                const publicUrl = `${window.location.origin}/gyms/${item.id}`;

                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.websitePublished
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.websitePublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                        {item.address} · {statusLabel} · {item.isActive ? 'Active' : 'Deactivated'}
                      </p>
                      {item.websitePublished && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Link
                            to={`/gyms/${item.id}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 break-all text-xs font-semibold text-[#1649E5] hover:underline sm:text-sm"
                          >
                            {publicUrl}
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => copyLink(item.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(String(item.id));
                          selectGym?.(item.id);
                          setPreviewModalGym(item);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Preview
                      </button>

                      {item.websitePublished ? (
                        <button
                          type="button"
                          disabled={publishingId === item.id}
                          onClick={() => togglePublication(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:text-sm"
                        >
                          {publishingId === item.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Unpublish
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={publishingId === item.id || !eligible || !savedWebsite.headline.trim()}
                          onClick={() => togglePublication(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1649E5] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#123CC2] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                        >
                          {publishingId === item.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Publish
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <p className="flex items-start gap-2 text-xs text-slate-500 sm:text-sm">
          <Globe className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          Only approved, active, and published gym pages are visible to the public.
        </p>

        <PreviewModal
          gym={previewModalGym}
          website={savedWebsite}
          packages={packages}
          onClose={() => setPreviewModalGym(null)}
        />
      </div>
    );
  }

  return (
    <div className="ui-modern space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Gym website</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                gym?.websitePublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {gym?.websitePublished ? 'Published' : 'Draft'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Customize and publish the public page{gym ? ` for ${gym.name}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {gym && (
            <button
              type="button"
              onClick={() => setPreviewModalGym(gym)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              Preview
            </button>
          )}
          {state.data?.website?.headline?.trim() && (
            <button
              type="button"
              onClick={() => setStep('publish')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Publish gyms
            </button>
          )}
          <button
            type="submit"
            form="website-template-form"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1649E5] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123CC2] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            Save &amp; continue
          </button>
        </div>
      </div>

      {message && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-[#FDF0EE] px-4 py-3 text-sm text-[#B91C1C]">
          {error}
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)] 2xl:grid-cols-[420px_minmax(0,1fr)]">
        <form id="website-template-form" onSubmit={saveTemplate} className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">Branding</h2>

            <div className="mt-4">
              <p className="text-xs font-semibold text-slate-800">Logo</p>
              <div className="mt-2 flex items-center gap-3.5">
                {form.logoUrl ? (
                  <img
                    src={form.logoUrl}
                    alt="Gym logo"
                    className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                  />
                ) : (
                  <span
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    <Dumbbell className="h-6 w-6" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!cloudinaryReady || uploadingLogo}
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                    >
                      {uploadingLogo ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="h-4 w-4" aria-hidden="true" />
                      )}
                      {uploadingLogo ? 'Uploading...' : 'Upload logo'}
                    </button>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((current) => ({ ...current, logoUrl: '' }))}
                        aria-label="Remove logo"
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp,image/*"
                    className="sr-only"
                    onChange={handleLogoUpload}
                    aria-label="Upload logo"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">Square PNG or SVG, at least 256 px.</p>
                  {!cloudinaryReady && (
                    <p className="mt-1 text-xs text-amber-700">
                      Upload is not configured. Add Cloudinary settings to your .env file.
                    </p>
                  )}
                  {logoError && (
                    <p role="alert" className="mt-1 text-xs text-red-600">
                      {logoError}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-800">Primary color</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                {COLOR_SWATCHES.map((swatch) => {
                  const active = brandColor.toUpperCase() === swatch.toUpperCase();
                  return (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, primaryColor: swatch }))}
                      aria-label={`Select color ${swatch}`}
                      aria-pressed={active}
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform ${
                        active ? 'ring-2 ring-slate-900 ring-offset-2' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch }}
                    >
                      {active && <Check className="h-4 w-4 text-white" strokeWidth={2.5} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={form.primaryColor}
                  onChange={set('primaryColor')}
                  pattern="#[0-9A-Fa-f]{6}"
                  aria-label="Hex color code"
                  className="w-28 rounded-lg border border-slate-200/90 bg-[#F1F5F9] px-3 py-2 text-xs font-medium uppercase text-slate-900 focus:border-[#1649E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1649E5]/20 sm:text-sm"
                />
                {readableWhiteText ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    White text is easy to read
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Choose a darker color for white text readability
                  </span>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">Content</h2>
            <div className="mt-4 space-y-4">
              <label className="block text-xs font-semibold text-slate-800">
                Headline
                <input
                  type="text"
                  value={form.headline}
                  onChange={set('headline')}
                  maxLength={120}
                  placeholder={gym ? `Train at ${gym.name}.` : 'Train at your gym.'}
                  required
                  className={INPUT_CLS}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-800">
                Additional info
                <textarea
                  value={form.intro}
                  onChange={set('intro')}
                  rows={3}
                  maxLength={500}
                  placeholder="A welcoming gym with showers, parking and 24/7 support."
                  className={INPUT_CLS}
                />
                <span className="mt-1.5 block text-xs font-normal text-slate-500">Shown under the headline.</span>
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">Contact info</h2>
            <div className="mt-4 space-y-4">
              <label className="block text-xs font-semibold text-slate-800">
                Email
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={set('contactEmail')}
                  placeholder="gym@example.com"
                  className={INPUT_CLS}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-800">
                Phone
                <input
                  type="tel"
                  value={form.contactPhone}
                  onChange={set('contactPhone')}
                  maxLength={40}
                  placeholder="0911000000"
                  className={INPUT_CLS}
                />
              </label>
            </div>
          </section>

          <div className="flex items-start gap-3 rounded-xl bg-[#EBF0FF] px-4 py-3.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1649E5]" aria-hidden="true" />
            <p>
              <strong className="font-semibold text-slate-900">Filled in from your gym profile:</strong> name, address,
              hours, amenities, photos and packages. Edit them under Gyms and Gym packages.
            </p>
          </div>
        </form>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2.5 border-b border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs text-slate-500">
            <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate font-medium">
              gymplatform.app/gyms/{gym ? gym.id : '[id]'}
            </span>
          </div>

          {gym ? (
            packagesState.loading && !packagesState.data ? (
              <div className="p-6">
                <SkeletonList rows={3} />
              </div>
            ) : packagesState.error ? (
              <div className="p-6">
                <ErrorState error={packagesState.error} onRetry={packagesState.reload} title="Could not load packages for preview" />
              </div>
            ) : (
              <div className="max-h-[86vh] overflow-auto">
                <GymWebsiteTemplate
                  gym={gym}
                  website={{ ...form, primaryColor: brandColor }}
                  packages={packages}
                  bookingHref={`/app/gyms/${gym.id}/book`}
                  preview
                />
              </div>
            )
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              Add a gym under Gyms to preview your website template.
            </div>
          )}
        </section>
      </div>

      <PreviewModal
        gym={previewModalGym}
        website={{ ...form, primaryColor: brandColor }}
        packages={packages}
        onClose={() => setPreviewModalGym(null)}
      />
    </div>
  );
}
