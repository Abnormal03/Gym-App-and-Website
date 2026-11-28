import { Link } from 'react-router-dom';
import { Apple, ArrowRight, Building2, User } from 'lucide-react';
import { PERIODS, WEEKDAYS_SHORT, WEEK_ORDER } from '../../utils/format';

// Decorative pattern: which cells are "lit" in the hero timetable.
const LIT = new Set(['1-MORNING', '1-EVENING', '2-AFTERNOON', '3-MORNING', '3-EVENING', '4-EVENING', '5-MORNING', '6-AFTERNOON', '0-AFTERNOON']);

function TimetablePlate() {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.1)] sm:p-7" aria-hidden="true">
      <div className="grid grid-cols-[2.75rem_repeat(3,1fr)] gap-2 text-center">
        <span />
        {PERIODS.map((p) => (
          <span key={p.value} className="pb-1.5 text-xs font-semibold text-slate-900">
            {p.label}
            <span className="mt-0.5 block text-[11px] font-normal text-slate-400">{p.hours}</span>
          </span>
        ))}
        {WEEK_ORDER.map((d) => (
          <div key={d} className="contents">
            <span className="self-center pr-2 text-right text-xs font-medium text-slate-500">{WEEKDAYS_SHORT[d]}</span>
            {PERIODS.map((p) => (
              <span
                key={p.value}
                className={`h-9 rounded-md sm:h-10 ${LIT.has(`${d}-${p.value}`) ? 'bg-[#1649E5]' : 'bg-[#E8EEFE]'}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const AUDIENCES = [
  { icon: Building2, title: 'Gym admins', text: 'Run packages, bookings, attendance, staff and payout requests for your gym.', to: '/login', cta: 'Admin sign in' },
  { icon: User, title: 'Trainers and physiotherapists', text: 'Publish your weekly availability and packages, run sessions, and request payouts.', to: '/login', cta: 'Coach sign in' },
  { icon: Apple, title: 'Nutrition consultants', text: 'Offer a consultation plan, chat with clients across gyms, and track earnings per gym.', to: '/login', cta: 'Consultant sign in' },
];

export default function Landing() {
  return (
    <div className="bg-white">
      <section className="border-b border-slate-200/80 bg-[#F8FAFC]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.08fr_0.92fr] md:gap-14 md:py-20 lg:px-8">
          <div>
            <h1 className="text-4xl font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-[46px] lg:text-[48px]">
              Book the floor, the coach and the meal plan in one checkout.
            </h1>
            <p className="mt-5 max-w-[460px] text-base leading-relaxed text-slate-600 sm:text-[17px]">
              Reserve gym time in Addis Ababa, add a trainer or physiotherapist for the same window, and unlock chat with a nutrition consultant, all paid in ETB.
            </p>
            <div className="mt-7">
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-lg bg-[#1649E5] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#123CC2]"
              >
                Sign in
              </Link>
            </div>
          </div>
          <TimetablePlate />
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">One platform, three ways in</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {AUDIENCES.map(({ icon: Icon, title, text, to, cta }) => (
              <article key={title} className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EBF0FF] text-[#1649E5]" aria-hidden="true">
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <h3 className="mt-5 text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{text}</p>
                <Link to={to} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1649E5] hover:underline">
                  {cta}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
