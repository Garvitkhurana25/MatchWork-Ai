import { useEffect, useState } from 'react';
import { Globe, Loader2, MapPin, X } from 'lucide-react';
import api from '../store/api';
import { RatingBadge } from './Stars';
import { ClientLogo, ClientStatTiles, ReviewList, VerificationBadges } from './client/ClientStats';
import { apiErrorMessage, formatINR, timeAgo } from './freelancer/helpers';

const STATUS = { open: 'Open', in_progress: 'In progress', completed: 'Completed' };

// Public client profile a freelancer checks before applying or accepting work
export default function ClientProfileModal({ clientId, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/clients/${clientId}/profile/`).then((r) => setData(r.data)).catch((e) => setError(apiErrorMessage(e)));
  }, [clientId]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Client profile" className="relative bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        {error ? (
          <p className="p-8 text-red-700">{error}</p>
        ) : !data ? (
          <div className="flex items-center gap-2 p-8 text-gray-500"><Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> Loading...</div>
        ) : (
          <div className="p-6 space-y-6">
            <div className="flex gap-4 pr-10">
              <ClientLogo name={data.display_name} logo={data.logo} />
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-gray-900">{data.display_name}</h2>
                <p className="text-sm text-gray-600">{[data.industry, `Member since ${new Date(data.member_since).getFullYear()}`].filter(Boolean).join(', ')}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500 mt-1">
                  {(data.city || data.country) && (
                    <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" aria-hidden="true" />{[data.city, data.country].filter(Boolean).join(', ')}</span>
                  )}
                  {data.website && (
                    <a href={data.website} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1 text-blue-600 hover:underline">
                      <Globe className="w-3.5 h-3.5" aria-hidden="true" />{new URL(data.website).hostname}
                    </a>
                  )}
                </div>
                <RatingBadge avg={data.rating_avg} count={data.rating_count} className="mt-2" />
              </div>
            </div>
            <VerificationBadges verifications={data.verifications} />
            <ClientStatTiles stats={data.stats} />
            {data.bio && <p className="text-sm text-gray-700 whitespace-pre-line">{data.bio}</p>}
            <section>
              <h3 className="font-bold text-gray-900 mb-2">Recent projects</h3>
              {data.recent_projects.length ? (
                <ul className="divide-y divide-gray-100">
                  {data.recent_projects.map((p) => (
                    <li key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 truncate">{p.title}</p>
                        <p className="text-xs text-gray-500">{formatINR(p.budget)}, {p.proposals} proposals, {timeAgo(p.created_at)}</p>
                      </div>
                      <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full whitespace-nowrap">{STATUS[p.status]}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">No projects yet.</p>
              )}
            </section>
            <section>
              <h3 className="font-bold text-gray-900 mb-2">Feedback from freelancers</h3>
              <ReviewList reviews={data.reviews} emptyText="No feedback yet." />
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

// Client name that opens the public profile, for job cards and applications
export function ClientNameLink({ clientId, name, className = '' }) {
  const [open, setOpen] = useState(false);
  if (!clientId) return <span className={className}>{name}</span>;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`hover:text-blue-700 hover:underline cursor-pointer text-left ${className}`}
      >
        {name}
      </button>
      {open && <ClientProfileModal clientId={clientId} onClose={() => setOpen(false)} />}
    </>
  );
}
