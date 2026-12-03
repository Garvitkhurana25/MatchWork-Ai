import { FileText, Sparkles } from 'lucide-react';
import StatusBadge from '../freelancer/StatusBadge';
import { formatINR } from '../freelancer/helpers';
import { Avatar, ScoreBar, SkillChips, matchTone } from './shared';

export default function MatchCard({ match, rank, onViewProposal, onViewProfile }) {
  return (
    <article className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-col">
      <div className="flex items-start gap-3">
        <div className="relative">
          <Avatar name={match.name} photo={match.photo} />
          <span className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-[#1f2229] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
            {rank}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <button
            onClick={() => onViewProfile?.(match.id, match)}
            className="block max-w-full font-bold text-gray-900 truncate hover:text-blue-700 hover:underline text-left cursor-pointer"
          >
            {match.name}
          </button>
          <p className="text-sm text-gray-600 truncate">{match.headline || 'Freelancer'}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {match.experience_years ? `${match.experience_years} yrs, ${match.experience_level}` : 'Experience not stated'}
            {match.hourly_rate ? `, ${formatINR(match.hourly_rate)}/hr` : ''}
          </p>
        </div>
        <span className={`inline-flex items-center gap-1 text-sm font-extrabold px-2.5 py-1 rounded-full border ${matchTone(match.match_score)}`}>
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          {match.match_score}%
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-4">
        <ScoreBar label="Skills" value={match.skill_coverage} />
        <ScoreBar label="Resume fit" value={match.text_similarity} />
        <ScoreBar label="Experience" value={match.experience_years ? Math.min(Math.round((match.experience_years / 5) * 100), 100) : 0} />
      </div>

      <div className="mt-4">
        <SkillChips matched={match.matched_skills} missing={match.missing_skills} />
      </div>

      <div className="mt-auto pt-4">
        <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
          {match.resume ? (
            <a
              href={match.resume}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-gray-900"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              Resume
            </a>
          ) : (
            <span className="text-xs text-gray-400">No resume</span>
          )}
          {match.bid_id ? (
            <button
              onClick={() => onViewProposal(match.bid_id)}
              className="flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              <StatusBadge status={match.bid_status} />
              View proposal
            </button>
          ) : (
            <span className="text-xs text-gray-500">Has not applied yet</span>
          )}
        </div>
      </div>
    </article>
  );
}
