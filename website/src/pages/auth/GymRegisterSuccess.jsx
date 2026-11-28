import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import Logo from '../../components/layout/Logo';

const STEPS = [
  {
    status: 'done',
    title: 'Application submitted',
    description: 'We have received your details.',
  },
  {
    status: 'current',
    title: 'Under review',
    description: 'We check the application. Nothing goes live yet.',
  },
  {
    status: 'upcoming',
    title: 'Gym visible to members',
    description: 'After approval, members can find and book your gym.',
  },
];

export function GymRegisterHeader() {
  return (
    <header className="border-b border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" aria-label="Gym Platform home">
          <Logo variant="blue" />
        </Link>
        <Link to="/login" className="text-sm font-semibold text-[#1649E5] hover:underline">
          Sign in
        </Link>
      </div>
    </header>
  );
}

function StepCircle({ status }) {
  if (status === 'done') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]" aria-hidden="true">
        <Check className="h-4 w-4" strokeWidth={2.4} />
      </span>
    );
  }
  if (status === 'current') {
    return <span className="h-8 w-8 shrink-0 rounded-full bg-[#1649E5]" aria-hidden="true" />;
  }
  return <span className="h-8 w-8 shrink-0 rounded-full border border-slate-200 bg-[#F1F5F9]" aria-hidden="true" />;
}

export default function GymRegisterSuccess() {
  return (
    <div className="ui-modern flex min-h-screen flex-col bg-white text-slate-900">
      <GymRegisterHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <section className="w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]" aria-hidden="true">
            <Check className="h-6 w-6" strokeWidth={2.2} />
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Application submitted</h1>
          <p className="mt-2 text-sm text-slate-500">Your application will be reviewed before the gym appears to members.</p>

          <span className="mt-4 inline-flex items-center rounded-full bg-[#EBF0FF] px-3.5 py-1 text-xs font-semibold text-[#1649E5]">
            Pending review
          </span>

          <div className="my-7 border-t border-slate-200/80" />

          <ol className="space-y-5 text-left">
            {STEPS.map((step) => (
              <li key={step.title} className="flex items-start gap-3.5">
                <StepCircle status={step.status} />
                <div>
                  <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>

          <Link
            to="/login"
            className="mt-8 flex w-full items-center justify-center rounded-lg bg-[#1649E5] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#123CC2]"
          >
            Sign in to check status
          </Link>
        </section>
      </main>
    </div>
  );
}
