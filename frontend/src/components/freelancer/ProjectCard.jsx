import { Clock, Users, CheckCircle2, Sparkles } from 'lucide-react';
import { formatINR, fullDate, normalizeSkills, timeAgo } from './helpers';
import useNow from './useNow';
import { RatingBadge } from '../Stars';
import { ClientNameLink } from '../ClientProfileModal';

function matchStyle(score) {
  if (score >= 70) return 'bg-green-50 text-green-700 border-green-200';
  if (score >= 40) return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-gray-100 text-gray-600 border-gray-200';
}

export default function ProjectCard({ project, onApply }) {
  const now = useNow();
  const skills = (project.project_skills || normalizeSkills(project.extracted_requirements)).slice(0, 6);
  const matched = new Set((project.matched_skills || []).map((skill) => skill.toLowerCase()));
  const bidsCount = project.bids_count ?? 0;
  const hasScore = typeof project.match_score === 'number';

  return (
    <article className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm hover:border-blue-300 transition flex flex-col">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-snug">{project.title}</h3>
          <ClientNameLink clientId={project.client} name={project.client_name || 'Client'} className="block text-sm text-gray-500 mt-1" />
          {project.client_rating?.rating_count > 0 && (
            <RatingBadge avg={project.client_rating.rating_avg} count={project.client_rating.rating_count} className="mt-1" />
          )}
        </div>
        <span className="text-base font-extrabold text-gray-900 whitespace-nowrap">
          {formatINR(project.budget)}
        </span>
      </div>

      {hasScore && (
        <span
          className={`self-start mt-3 inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${matchStyle(
            project.match_score
          )}`}
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {project.match_score}% match
        </span>
      )}

      <p className="text-sm text-gray-600 mt-3 leading-relaxed line-clamp-3">{project.description_raw}</p>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4">
          {skills.map((skill) => {
            const isMatched = matched.has(skill.toLowerCase());
            return (
              <span
                key={skill}
                title={isMatched ? 'On your resume' : undefined}
                className={`text-xs font-medium px-2.5 py-1 rounded ${
                  isMatched ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-gray-100 text-gray-700'
                }`}
              >
                {isMatched && <span aria-hidden="true">✓ </span>}
                {skill}
              </span>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 mt-4">
        <span className="flex items-center gap-1.5" title={fullDate(project.created_at)}>
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <time dateTime={project.created_at}>Posted {timeAgo(project.created_at, now)}</time>
        </span>
        <span className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          {bidsCount} {bidsCount === 1 ? 'proposal' : 'proposals'}
        </span>
      </div>

      <div className="mt-auto pt-5">
        <div className="pt-4 border-t border-gray-100">
          {project.has_applied ? (
            <p className="flex items-center justify-center gap-2 py-2 text-sm font-semibold text-green-700 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Applied
            </p>
          ) : (
            <button
              onClick={() => onApply(project)}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
            >
              Apply now
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
