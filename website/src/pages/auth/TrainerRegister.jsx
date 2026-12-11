import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ImagePlus, X } from 'lucide-react';
import { authApi } from '../../api/auth.api';
import { useSubmit } from '../../hooks/useSubmit';
import { TextArea, TextField } from '../../components/common/Field';
import Button from '../../components/common/Button';
import Logo from '../../components/layout/Logo';
import { cloudinaryReady, uploadImage } from '../../utils/cloudinary';

const CERTIFICATE_MAX_BYTES = 2 * 1024 * 1024;
const initial = { name: '', email: '', phone: '', password: '', experienceYears: '', bio: '', specializations: '', certifications: [] };

export default function TrainerRegister() {
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [certificateError, setCertificateError] = useState('');
  const [uploadingCertificates, setUploadingCertificates] = useState(false);
  const certificateInput = useRef(null);
  const { run, pending, error } = useSubmit();
  const set = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));

  async function addCertificates(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    setCertificateError('');
    if (!files.length) return;
    if (form.certifications.length + files.length > 2) {
      setCertificateError('You can upload up to 2 certificate images.');
      return;
    }
    const invalid = files.find((file) => !file.type.startsWith('image/') || file.size >= CERTIFICATE_MAX_BYTES);
    if (invalid) {
      setCertificateError(!invalid.type.startsWith('image/') ? 'Certificates must be image files.' : 'Each certificate image must be smaller than 2 MB.');
      return;
    }
    setUploadingCertificates(true);
    try {
      for (const file of files) {
        const url = await uploadImage(file, { maxSizeBytes: CERTIFICATE_MAX_BYTES });
        setForm((current) => ({ ...current, certifications: [...current.certifications, url] }));
      }
    } catch (error) {
      setCertificateError(error?.message || 'Certificate upload failed. Please try again.');
    } finally {
      setUploadingCertificates(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const body = {
      name: form.name.trim(), email: form.email.trim(), password: form.password,
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      ...(form.bio.trim() ? { bio: form.bio.trim() } : {}),
      ...(form.experienceYears !== '' ? { experienceYears: Number(form.experienceYears) } : {}),
      specializations: form.specializations.split(',').map((item) => item.trim()).filter(Boolean),
      certifications: form.certifications,
    };
    const result = await run(() => authApi.registerTrainer(body), { silent: true });
    if (result) setSubmitted(true);
  }

  return <div className="ui-modern min-h-screen bg-[#F8FAFC] px-4 py-10 text-slate-900">
    <div className="mx-auto w-full max-w-2xl">
      <Link to="/" className="mb-7 flex justify-center" aria-label="Back to home"><Logo /></Link>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {submitted ? <div className="py-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="mt-4 text-2xl font-bold">Application submitted</h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">A super-admin will review your trainer profile. Sign in to check your application status; publishing tools unlock after approval.</p>
          <Link to="/login" state={{ loginKind: 'provider' }} className="mt-6 inline-flex font-semibold text-[#1649E5] hover:underline">Sign in to track your application</Link>
        </div> : <>
          <h1 className="text-2xl font-bold">Register as an independent trainer</h1>
          <p className="mt-1.5 text-sm text-slate-600">Your profile stays private until a super-admin reviews and approves your application.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Full name" autoComplete="name" value={form.name} onChange={set('name')} minLength={2} maxLength={100} required />
              <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
              <TextField label="Phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
              <TextField label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} minLength={8} maxLength={72} hint="At least 8 characters, including a letter and number." required />
              <TextField label="Years of experience" type="number" min="0" max="60" step="1" value={form.experienceYears} onChange={set('experienceYears')} />
              <TextField label="Specializations" value={form.specializations} onChange={set('specializations')} hint="Comma separated, e.g. Strength, Mobility" />
            </div>
            <TextArea label="About you" rows={4} maxLength={2000} value={form.bio} onChange={set('bio')} />
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-sm font-medium text-ink-700">Certificate images <span className="font-normal text-ink-500">(optional, up to 2)</span></p>
                <p className="mb-3 text-xs text-ink-500">Upload an image of each certificate. Each file must be smaller than 2 MB.</p>
                {form.certifications.length > 0 && <div className="mb-3 flex flex-wrap gap-3">
                  {form.certifications.map((url, index) => <div key={url} className="relative h-24 w-24 overflow-hidden rounded-lg border border-slate-200">
                    <img src={url} alt={`Certificate ${index + 1} preview`} className="h-full w-full object-cover" />
                    <button type="button" onClick={() => setForm((current) => ({ ...current, certifications: current.certifications.filter((_, item) => item !== index) }))} className="absolute right-1 top-1 rounded-full bg-white p-1 text-red-600 shadow" aria-label={`Remove certificate ${index + 1}`}><X size={14} /></button>
                  </div>)}
                </div>}
                <input ref={certificateInput} type="file" accept="image/*" multiple className="sr-only" onChange={addCertificates} aria-label="Upload certificate images" />
                <Button type="button" variant="secondary" size="sm" icon={ImagePlus} loading={uploadingCertificates} disabled={!cloudinaryReady || uploadingCertificates || form.certifications.length >= 2} onClick={() => certificateInput.current?.click()}>
                  {form.certifications.length ? 'Add certificate image' : 'Upload certificate images'}
                </Button>
                {!cloudinaryReady && <p className="mt-1 text-xs text-amber-700">Image upload is not configured.</p>}
                {certificateError && <p role="alert" className="mt-1 text-sm text-red-600">{certificateError}</p>}
              </div>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error.message || 'Could not submit your application.'}</p>}
            <Button type="submit" size="lg" className="w-full" loading={pending}>Submit for review</Button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-600">Already registered? <Link to="/login" state={{ loginKind: 'provider' }} className="font-semibold text-[#1649E5] hover:underline">Sign in</Link></p>
        </>}
      </section>
    </div>
  </div>;
}
