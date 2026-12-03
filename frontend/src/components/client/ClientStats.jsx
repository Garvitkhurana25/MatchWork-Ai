import { BadgeCheck, Mail, Phone, CreditCard } from 'lucide-react';
import { formatINR } from '../freelancer/helpers';

// Trust counters shown on the client's own profile and on the public profile freelancers see
export function ClientStatTiles({ stats }) {
  const tiles = [
    ['Projects posted', stats.total_posted],
    ['Completed', stats.total_completed],
    ['Hire rate', stats.hire_rate === null ? '-' : `${stats.hire_rate}%`],
    ['Total spent', Number(stats.total_spent) > 0 ? formatINR(stats.total_spent) : '₹0'],
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {tiles.map(([label, value]) => (
        <div key={label} className="bg-gray-50 rounded-lg p-3 text-center">
          <p className="text-xl font-extrabold text-gray-900">{value}</p>
          <p className="text-xs text-gray-500 mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  );
}

export function VerificationBadges({ verifications }) {
  const items = [
    ['email', 'Email', Mail],
    ['phone', 'Phone', Phone],
    ['payment', 'Payment', CreditCard],
  ];
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(([key, label, Icon]) => {
        const ok = verifications[key];
        return (
          <li
            key={key}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
              ok ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-400 border-gray-200'
            }`}
            title={ok ? `${label} verified` : `${label} not verified yet`}
          >
            {ok ? <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> : <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
            {label} {ok ? 'verified' : 'unverified'}
          </li>
        );
      })}
    </ul>
  );
}

export function ReviewList({ reviews, emptyText }) {
  if (!reviews.length) return <p className="text-sm text-gray-500">{emptyText}</p>;
  return (
    <ul className="divide-y divide-gray-100">
      {reviews.map((r) => (
        <li key={r.id} className="py-3 first:pt-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-gray-900">{r.project_title}</p>
            <span className="text-amber-500 text-sm" aria-label={`${r.score} out of 5`}>
              {'★'.repeat(r.score)}
              <span className="text-gray-300">{'★'.repeat(5 - r.score)}</span>
            </span>
          </div>
          {r.review_text && <p className="text-sm text-gray-700 mt-1">{r.review_text}</p>}
          <p className="text-xs text-gray-500 mt-1">{r.rated_by_name}</p>
        </li>
      ))}
    </ul>
  );
}

export function ClientLogo({ name, logo, size = 'w-16 h-16 text-2xl' }) {
  return logo ? (
    <img src={logo} alt="" className={`${size} rounded-xl object-cover bg-gray-100 shrink-0`} />
  ) : (
    <span className={`${size} rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0`} aria-hidden="true">
      {(name || '?').charAt(0).toUpperCase()}
    </span>
  );
}
