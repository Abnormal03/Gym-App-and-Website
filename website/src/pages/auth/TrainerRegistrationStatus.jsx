import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { providersApi } from '../../api/providers.api';
import { useAuth } from '../../contexts/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader, Card } from '../../components/common/Layout';
import { ErrorState, SkeletonList } from '../../components/common/states';
import Button from '../../components/common/Button';
import { formatDate } from '../../utils/format';

export default function TrainerRegistrationStatus() {
  const { role, logout, refreshSession } = useAuth();
  const state = useAsync(() => providersApi.registrationStatus(), []);
  const registration = state.data?.registration;
  const approved = registration?.status === 'APPROVED';
  const rejected = registration?.status === 'REJECTED';

  useEffect(() => {
    if (approved && role === 'TRAINER_PENDING') refreshSession().catch(() => {});
  }, [approved, role, refreshSession]);

  if (state.loading && !state.data) return <main className="mx-auto max-w-2xl p-6"><SkeletonList rows={3} /></main>;
  if (state.error) return <main className="mx-auto max-w-2xl p-6"><ErrorState error={state.error} onRetry={state.reload} /></main>;

  return <main className="mx-auto max-w-2xl space-y-5 p-6">
    <PageHeader title="Trainer application status" subtitle="Your trainer profile must be approved before you can publish services or appear to members." />
    <Card>
      <div className="flex items-start gap-4">
        <span className={`rounded-full p-3 ${approved ? 'bg-emerald-50 text-emerald-600' : rejected ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
          {approved ? <CheckCircle2 /> : rejected ? <XCircle /> : <Clock3 />}
        </span>
        <div>
          <h2 className="text-xl font-semibold">{registration.name}</h2>
          <p className="mt-1 font-medium">{approved ? 'Application approved' : rejected ? 'Application rejected' : 'Waiting for review'}</p>
          <p className="mt-2 text-sm text-ink-500">Submitted {formatDate(registration.submittedAt)}</p>
          {!approved && !rejected && <p className="mt-3 max-w-lg text-sm text-ink-600">You can check this page while we review your application. Your trainer dashboard and publishing tools will be available after approval.</p>}
          {registration.decisionReason && <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800"><strong>Reason:</strong> {registration.decisionReason}</p>}
          {rejected && <p className="mt-3 text-sm text-ink-600">Contact platform support if you need help with this application.</p>}
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        {approved && role === 'TRAINER' && <Link to="/trainer" className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90">Open trainer portal</Link>}
        <Button variant="secondary" onClick={logout}>Sign out</Button>
      </div>
    </Card>
    <Link to="/" className="block text-center text-sm text-brand hover:underline">Back to home</Link>
  </main>;
}
