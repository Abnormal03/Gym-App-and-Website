import { useId, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubmit } from '../../hooks/useSubmit';
import { collect, isEmail, required } from '../../utils/validators';
import Logo from '../../components/layout/Logo';
import { ROLE_HOME } from '../../config/roles';
import { memberAppHref, memberReturnPath } from '../../config/memberApp';

const KINDS = [
  { value: 'admin', label: 'Gym admin' },
  { value: 'superAdmin', label: 'Platform admin' },
  { value: 'provider', label: 'Coach' },
  { value: 'staff', label: 'Gym staff' },
];
const STATS = [
  ['01', 'Gym admin'],
  ['02', 'Providers'],
  ['03', 'Consultants'],
];

function LoginField({ label, error, invalidHighlight, rightSlot, className = '', ...props }) {
  const id = useId();
  const errId = error ? `${id}-err` : undefined;
  const hasBorderError = Boolean(error) || Boolean(invalidHighlight);
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-800">
        {label}
        <span className="text-red-600" aria-hidden="true"> *</span>
      </label>
      <div className="relative">
        <input
          id={id}
          aria-describedby={errId}
          aria-invalid={hasBorderError || undefined}
          required
          className={`block w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
            hasBorderError
              ? 'border-[#DC2626] bg-[#F1F5F9] focus:border-[#DC2626] focus:ring-red-500/20'
              : 'border-slate-200/90 bg-[#F1F5F9] focus:border-[#1649E5] focus:ring-[#1649E5]/20'
          } ${rightSlot ? 'pr-10' : ''}`}
          {...props}
        />
        {rightSlot}
      </div>
      {error && <p id={errId} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default function Login({ platformOnly = false }) {
  const { login, isAuthenticated, home, mustChangePassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { run, pending, error } = useSubmit();
  const [kind, setKind] = useState(() => (
    platformOnly ? 'superAdmin' : location.state?.loginKind === 'provider' || location.state?.from?.startsWith('/trainer-registration') ? 'provider' : 'admin'
  ));
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [show, setShow] = useState(false);

  if (isAuthenticated && !pending) return <Navigate to={mustChangePassword ? '/change-password' : home} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const found = collect({
      email: () => (isEmail(values.email) ? null : 'Enter a valid email address.'),
      password: () => required(values.password, 'Password'),
    });
    setErrors(found);
    if (Object.keys(found).length) return;
    const loginKind = platformOnly ? 'superAdmin' : kind;
    const session = await run(() => login(loginKind, { email: values.email.trim(), password: values.password.trim() }), { silent: true });
    if (!session) return;
    if (session.mustChangePassword) return navigate('/change-password', { replace: true });
    const target = ROLE_HOME[session.role];
    const from = location.state?.from;
    navigate(from && from.startsWith(target) ? from : target, { replace: true });
    return undefined;
  };

  const visibleKinds = platformOnly ? KINDS.filter((k) => k.value === 'superAdmin') : KINDS.filter((k) => k.value !== 'superAdmin');
  const authFailed = Boolean(error);
  const memberLoginHref = memberAppHref('/login', memberReturnPath(location.state?.from));
  const memberRegisterHref = memberAppHref('/signup', memberReturnPath(location.state?.from));

  return (
    <div className="ui-modern min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-2">
      <aside className={`hidden min-h-screen flex-col justify-between p-12 xl:p-16 lg:flex ${platformOnly ? 'bg-[#1649E5] text-white' : 'bg-[#EBF0FF] text-slate-900'}`}>
        <Link to="/" aria-label="Back to home" className="w-fit">
          <Logo variant={platformOnly ? 'onBlue' : 'blue'} />
        </Link>

        <div>
          <p className={`flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.15em] ${platformOnly ? 'text-white/90' : 'text-slate-800'}`}>
            <span aria-hidden="true" className={`h-[2px] w-6 ${platformOnly ? 'bg-white/80' : 'bg-[#1649E5]'}`} />
            {platformOnly ? 'PLATFORM ADMINISTRATION' : 'YOUR FITNESS BUSINESS, CONNECTED'}
          </p>
          <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight xl:text-[48px]">
            {platformOnly ? 'Oversee the whole platform.' : 'Make every session count.'}
          </h1>
          <p className={`mt-4 max-w-md text-base leading-relaxed ${platformOnly ? 'text-white/80' : 'text-slate-600'}`}>
            {platformOnly
              ? 'Supervise gyms, approvals and providers across Gym Platform.'
              : 'One workspace for gym administration, physiotherapists, and nutrition consultants.'}
          </p>
          <dl className={`mt-10 grid max-w-md grid-cols-3 gap-6 border-t pt-6 ${platformOnly ? 'border-white/20' : 'border-slate-300/70'}`}>
            {(platformOnly ? [['01', 'Gyms'], ['02', 'Approvals'], ['03', 'Providers']] : STATS).map(([n, label]) => (
              <div key={n}>
                <dt className="text-2xl font-bold tabular-nums">{n}</dt>
                <dd className={`mt-0.5 text-xs sm:text-sm ${platformOnly ? 'text-white/80' : 'text-slate-600'}`}>{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className={`flex justify-between text-[11px] font-medium uppercase tracking-[0.15em] ${platformOnly ? 'text-white/75' : 'text-slate-500'}`}>
          <span>BUILT FOR MOVEMENT.</span>
          <span>ADDIS ABABA · ETHIOPIA</span>
        </p>
      </aside>

      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <Link to="/" className="mb-6 flex justify-center lg:hidden" aria-label="Back to home">
            <Logo variant="blue" />
          </Link>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-8">
            {platformOnly ? (
              <>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF0FF] text-[#1649E5]" aria-hidden="true">
                  <Shield className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Platform admin</h1>
                <p className="mt-1 text-sm text-slate-500">Restricted to platform administrators.</p>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sign in</h1>
                <p className="mt-1.5 text-sm text-slate-500">
                  Register a gym?{' '}
                  <Link to="/gym-register" className="font-semibold text-[#1649E5] hover:underline">
                    Apply here
                  </Link>
                  {' · Trainer? '}
                  <Link to="/trainer-register" className="font-semibold text-[#1649E5] hover:underline">Register here</Link>
                </p>
                <div className="mt-5">
                  <p className="mb-2 text-xs font-semibold text-slate-800">Sign in as</p>
                  <div role="radiogroup" aria-label="Account type" className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1">
                    {visibleKinds.map((k) => (
                      <button
                        key={k.value}
                        type="button"
                        role="radio"
                        aria-checked={kind === k.value}
                        onClick={() => setKind(k.value)}
                        className={`rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:text-sm ${
                          kind === k.value ? 'bg-[#1649E5] text-white' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {error && (
              <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl bg-[#FDF0EE] px-4 py-3 text-sm text-[#B91C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                <div>
                  <p className="font-semibold">We couldn&apos;t sign you in</p>
                  <p className="mt-0.5 text-xs text-[#B91C1C]/90 sm:text-[13px]">Check your email and password, then try again.</p>
                </div>
              </div>
            )}

            <form onSubmit={submit} noValidate className="mt-5 space-y-4">
              <LoginField
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={values.email}
                onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
                error={errors.email}
                invalidHighlight={authFailed}
              />

              <LoginField
                label="Password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                value={values.password}
                onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
                error={errors.password}
                invalidHighlight={authFailed}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-800"
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              <button
                type="submit"
                disabled={pending}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1649E5] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#123CC2] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Sign in
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-sm text-slate-500">
            {platformOnly ? (
              <>
                Part of a gym team?{' '}
                <Link to="/login" className="font-semibold text-[#1649E5] hover:underline">
                  Use the staff sign in
                </Link>
              </>
            ) : (
              <>
                New to Gym Platform?{' '}
                {memberRegisterHref ? (
                  <a href={memberRegisterHref} className="font-semibold text-[#1649E5] hover:underline">Create a member account</a>
                ) : (
                  <Link to="/register" state={location.state} className="font-semibold text-[#1649E5] hover:underline">Create a member account</Link>
                )}
                {' · '}
                {memberLoginHref && <><a href={memberLoginHref} className="font-semibold text-[#1649E5] hover:underline">Member sign in</a>{' · '}</>}
                Platform administrator?{' '}
                <Link to="/platform-login" className="font-semibold text-[#1649E5] hover:underline">
                  Sign in here
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
