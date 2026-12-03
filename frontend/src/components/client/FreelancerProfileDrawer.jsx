import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Loader2, Mail, Phone, X } from 'lucide-react';
import api from '../../store/api';
import Stars, { RatingBadge } from '../Stars';
import { ExperienceList, EducationList } from '../freelancer/ProfileSections';
import { apiErrorMessage, formatINR, timeAgo } from '../freelancer/helpers';
import { Avatar, SkillChips, matchTone } from './shared';

function Section({ title, children }) {
  return (
    <section className="py-5 border-t border-gray-100">
      <h3 className="font-bold text-gray-900 mb-3">{title}</h3>
      {children}
    </section>
  );
}

// Full freelancer profile a client opens from a proposal or an AI match
export default function FreelancerProfileDrawer({ profileId, match, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/freelancers/${profileId}/profile/`).then((r) => setData(r.data)).catch((e) => setError(apiErrorMessage(e)));
  }, [profileId]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label="Freelancer profile" className="relative w-full max-w-xl h-full bg-white shadow-2xl overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer z-10" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        {error ? (
          <p className="p-8 text-red-700">{error}</p>
        ) : !data ? (
          <div className="flex items-center gap-2 p-8 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> Loading profile...
          </div>
        ) : (
          <div className="px-6 pb-8">
            <div className="pt-8 pb-5 flex gap-4 items-start pr-10">
              <Avatar name={data.name} photo={data.photo} size="w-20 h-20 text-2xl" />
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-gray-900">{data.name}</h2>
                {data.headline && <p className="text-gray-600">{data.headline}</p>}
                <p className="text-sm text-gray-500 mt-1">
                  {data.total_experience_years || data.experience_years
                    ? `${Math.max(data.total_experience_years || 0, data.experience_years || 0)} years of experience`
                    : 'Experience not added'}
                  {data.hourly_rate && `, ${formatINR(data.hourly_rate)}/hr`}
                </p>
                <RatingBadge avg={data.rating_avg} count={data.rating_count} className="mt-1.5" />
              </div>
            </div>

            {match && typeof match.match_score === 'number' && (
              <div className={`rounded-xl border px-4 py-3 mb-5 ${matchTone(match.match_score)}`}>
                <p className="font-bold">{match.match_score}% match for this project</p>
                <div className="mt-2">
                  <SkillChips matched={match.matched_skills} missing={match.missing_skills} />
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm pb-5">
              <a href={`mailto:${data.email}`} className="flex items-center gap-1.5 text-blue-600 hover:underline">
                <Mail className="w-4 h-4" aria-hidden="true" /> {data.email}
              </a>
              {data.phone && (
                <span className="flex items-center gap-1.5 text-gray-700">
                  <Phone className="w-4 h-4" aria-hidden="true" /> {data.phone}
                </span>
              )}
              {data.resume && (
                <a href={data.resume} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-gray-700 hover:text-gray-900">
                  <FileText className="w-4 h-4" aria-hidden="true" /> Resume
                </a>
              )}
            </div>

            {data.about && <Section title="About"><p className="text-sm text-gray-700 whitespace-pre-line">{data.about}</p></Section>}

            <Section title="Skills from resume">
              {data.skills.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {data.skills.map((s) => (
                    <span key={s} className="text-xs font-medium px-2.5 py-1 rounded bg-gray-100 text-gray-700">{s}</span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No resume skills yet.</p>
              )}
            </Section>

            <Section title="Experience">
              {data.experience.length ? <ExperienceList items={data.experience} /> : <p className="text-sm text-gray-500">Not added.</p>}
            </Section>

            <Section title="Education">
              {data.education.length ? <EducationList items={data.education} /> : <p className="text-sm text-gray-500">Not added.</p>}
            </Section>

            <Section title={`Completed projects (${data.completed_projects.length})`}>
              {data.completed_projects.length ? (
                <ul className="space-y-3">
                  {data.completed_projects.map((p) => (
                    <li key={p.id} className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900">{p.title}</p>
                        <p className="text-xs text-gray-500">{p.client_name}, {timeAgo(p.completed_at)}</p>
                      </div>
                      {p.rating && <Stars value={p.rating} size="w-3.5 h-3.5" />}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">No completed projects on MatchWork yet.</p>
              )}
            </Section>

            <Section title="Client reviews">
              {data.reviews.length ? (
                <ul className="space-y-4">
                  {data.reviews.map((r) => (
                    <li key={r.id}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-gray-900">{r.project_title}</p>
                        <Stars value={r.score} size="w-3.5 h-3.5" />
                      </div>
                      {r.review_text && <p className="text-sm text-gray-700 mt-1">{r.review_text}</p>}
                      <p className="text-xs text-gray-500 mt-1">{r.rated_by_name}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">No reviews yet.</p>
              )}
            </Section>
          </div>
        )}
      </aside>
    </div>
  );
}
