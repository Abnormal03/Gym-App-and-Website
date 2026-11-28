import { Link } from 'react-router-dom';
import { ArrowRight, Clock3, Dumbbell, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { packageRestrictions } from '../../components/common/GymParts';

function GymMark({ logoUrl, color, size = 'md' }) {
  const dim = size === 'sm' ? 'h-7 w-7 rounded-md' : 'h-8 w-8 rounded-lg';
  const iconDim = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  if (logoUrl) {
    return <img src={logoUrl} alt="" className={`${dim} shrink-0 object-cover`} />;
  }
  return (
    <span className={`flex ${dim} shrink-0 items-center justify-center text-white`} style={{ backgroundColor: color }}>
      <Dumbbell className={iconDim} aria-hidden="true" />
    </span>
  );
}

function ActionButton({ to, disabled, className = '', style, children }) {
  if (disabled) {
    return (
      <span aria-disabled="true" className={className} style={style}>
        {children}
      </span>
    );
  }
  return (
    <Link to={to} className={className} style={style}>
      {children}
    </Link>
  );
}

export default function GymWebsiteTemplate({ gym, website = {}, packages = [], bookingHref, preview = false }) {
  const color = /^#[0-9a-f]{6}$/i.test(website.primaryColor || '') ? website.primaryColor : '#1D4ED8';
  const photos = Array.isArray(gym.photos) ? gym.photos.filter(Boolean) : [];
  const heroPhoto = photos[0];
  const amenities = Array.isArray(gym.amenities) ? gym.amenities.filter(Boolean) : [];
  const mapHref =
    gym.latitude != null && gym.longitude != null
      ? `https://www.openstreetmap.org/?mlat=${gym.latitude}&mlon=${gym.longitude}#map=16/${gym.latitude}/${gym.longitude}`
      : null;

  const containerCls = preview ? 'mx-auto w-full px-5 sm:px-8' : 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8';

  return (
    <div className="ui-modern bg-white text-slate-900" style={{ '--gym-brand': color }}>
      <div className="border-b border-slate-200/80 bg-white">
        <div className={`${containerCls} flex items-center justify-between gap-4 py-3.5`}>
          <div className="flex min-w-0 items-center gap-3">
            <GymMark logoUrl={website.logoUrl} color={color} />
            <span className="truncate text-base font-bold tracking-tight text-slate-900">{gym.name}</span>
          </div>
          <ActionButton
            to={bookingHref}
            disabled={preview}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 sm:text-sm"
            style={{ backgroundColor: color }}
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            Book this gym
          </ActionButton>
        </div>
      </div>

      <section className="border-b border-slate-200/80 bg-[#F8FAFC]">
        <div
          className={`${containerCls} grid gap-8 py-10 sm:py-14 ${
            heroPhoto ? 'lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12' : ''
          }`}
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em]" style={{ color }}>
              Train at {gym.name}
            </p>
            <h1 className="mt-3 max-w-xl text-4xl font-bold leading-[1.1] tracking-tight text-slate-900 sm:text-[46px]">
              {website.headline?.trim() || `Train at ${gym.name}.`}
            </h1>
            {website.intro?.trim() && (
              <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600">{website.intro}</p>
            )}

            <div className="mt-5 space-y-2.5 text-sm text-slate-600">
              {gym.address && (
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>{gym.address}</span>
                </p>
              )}
              {(gym.openingTime || gym.closingTime) && (
                <p className="flex items-center gap-2.5">
                  <Clock3 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>
                    {gym.openingTime} – {gym.closingTime}
                  </span>
                </p>
              )}
              {mapHref && (
                <p>
                  <a
                    href={mapHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                    style={{ color }}
                  >
                    View location
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </p>
              )}
            </div>

            <div className="mt-6">
              <ActionButton
                to={bookingHref}
                disabled={preview}
                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: color }}
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                Book a session
              </ActionButton>
              <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-slate-500">
                New to Gym Platform? You can create a member account when you book.
              </p>
            </div>
          </div>

          {heroPhoto && (
            <div>
              <img
                src={heroPhoto}
                alt={gym.name}
                referrerPolicy="no-referrer"
                className="h-64 w-full rounded-2xl object-cover shadow-sm sm:h-[340px]"
              />
            </div>
          )}
        </div>
      </section>

      {amenities.length > 0 && (
        <section className="border-b border-slate-200/80 bg-white">
          <div className={`${containerCls} py-10`}>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Facilities and amenities</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {amenities.map((item) => (
                <li
                  key={item}
                  className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 sm:text-sm"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="border-b border-slate-200/80 bg-white">
        <div className={`${containerCls} py-12 sm:py-14`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em]" style={{ color }}>
                Membership
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
                Choose a package
              </h2>
            </div>
            <ActionButton
              to={bookingHref}
              disabled={preview}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 sm:text-sm"
            >
              Continue to booking
            </ActionButton>
          </div>

          {packages.length > 0 ? (
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {packages.map((pkg) => {
                const hasRestrictionFields =
                  pkg.maxVisits !== undefined ||
                  pkg.allowedDays !== undefined ||
                  pkg.allowedPeriods !== undefined ||
                  pkg.maxGroupSize !== undefined;
                const tags = hasRestrictionFields ? packageRestrictions(pkg) : [];

                return (
                  <article
                    key={pkg.id}
                    className="flex flex-col rounded-xl border bg-white p-5 shadow-sm"
                    style={{ borderColor: color }}
                  >
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{pkg.name}</h3>
                      <p className="mt-0.5 text-xs capitalize text-slate-500">
                        {pkg.type ? `${String(pkg.type).toLowerCase()} · ` : ''}
                        {pkg.durationDays} day{pkg.durationDays === 1 ? '' : 's'}
                      </p>
                    </div>

                    <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
                      ETB {Number(pkg.price).toLocaleString()}
                    </p>

                    {tags.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <li
                            key={tag}
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                            style={{ backgroundColor: `${color}14`, color }}
                          >
                            {tag}
                          </li>
                        ))}
                      </ul>
                    )}

                    {pkg.benefits && (
                      <p className="mt-3 text-xs leading-relaxed text-slate-600 sm:text-sm">{pkg.benefits}</p>
                    )}

                    <div className="mt-auto pt-5">
                      <ActionButton
                        to={bookingHref}
                        disabled={preview}
                        className="flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 sm:text-sm"
                        style={{ backgroundColor: color }}
                      >
                        Choose this package
                      </ActionButton>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-6 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm text-slate-600">
              No active packages are available right now.
            </p>
          )}
        </div>
      </section>

      {photos.length > 0 && (
        <section className="bg-white">
          <div className={`${containerCls} py-12 sm:py-14`}>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Gallery</h2>
            <div
              className={`mt-5 grid gap-3 sm:gap-4 ${
                photos.length === 1
                  ? 'grid-cols-1'
                  : photos.length === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {photos.map((photo, index) => (
                <img
                  key={`${photo}-${index}`}
                  src={photo}
                  alt={`${gym.name} facility ${index + 1}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className={`w-full rounded-2xl object-cover ${
                    photos.length >= 4 && index === 0
                      ? 'h-56 sm:h-72 lg:row-span-2 lg:h-full lg:min-h-[20rem]'
                      : photos.length === 1
                        ? 'h-64 sm:h-96'
                        : 'h-40 sm:h-48'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {(website.contactEmail || website.contactPhone) && (
        <footer className="border-t border-slate-200/80 bg-[#F8FAFC]">
          <div className={`${containerCls} flex flex-col gap-3 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:text-sm`}>
            <span className="font-semibold text-slate-900">Contact {gym.name}</span>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {website.contactEmail && (
                <a className="inline-flex items-center gap-2 hover:text-slate-900 hover:underline" href={`mailto:${website.contactEmail}`}>
                  <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {website.contactEmail}
                </a>
              )}
              {website.contactPhone && (
                <a className="inline-flex items-center gap-2 hover:text-slate-900 hover:underline" href={`tel:${website.contactPhone}`}>
                  <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {website.contactPhone}
                </a>
              )}
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
