import { useState } from 'react';
import { ChevronDown, ChevronUp, Clock, FileText, IndianRupee, Loader2, Mail, Phone, Sparkles } from 'lucide-react';
import StatusBadge from '../freelancer/StatusBadge';
import { formatINR, fullDate, timeAgo } from '../freelancer/helpers';
import { Avatar, SkillChips, matchTone } from './shared';
import { RatingBadge } from '../Stars';

export default function ProposalCard({ bid, requiredSkills, canDecide, onChangeStatus, busy, now, onViewProfile }) {
  const [expanded, setExpanded] = useState(false);
  const profile = bid.freelancer_profile || {};
  // Live match from the freelancer's current resume skills (falls back to the score saved when they applied)
  const live = bid.live_match;
  const hasResume = (profile.skills || []).length > 0;
  const score = hasResume && live ? live.match_score
    : typeof bid.compatibility_score === 'number' ? Math.round(bid.compatibility_score * 100) : null;
  const matched = live?.matched_skills || [];
  const missing = live?.missing_skills || requiredSkills;

  const actionButton = (status, label, style) => (
    <button
      onClick={() => onChangeStatus(bid, status)}
      disabled={busy}
      className={`px-4 py-2 text-sm font-semibold rounded-lg transition cursor-pointer disabled:opacity-50 ${style}`}
    >
      {label}
    </button>
  );

  return (
    <article className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <Avatar name={profile.name} photo={profile.photo} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <button
                onClick={() => onViewProfile?.(bid.freelancer, live)}
                className="font-bold text-gray-900 hover:text-blue-700 hover:underline text-left cursor-pointer"
              >
                {profile.name}
              </button>
              {profile.headline && <p className="text-sm text-gray-600">{profile.headline}</p>}
              <p className="text-xs text-gray-500 mt-0.5">
                {profile.experience_years
                  ? `${profile.experience_years} years of experience, ${profile.experience_level}`
                  : 'Experience not stated'}
                {profile.hourly_rate ? `, ${formatINR(profile.hourly_rate)}/hr` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {score !== null && (
                <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${matchTone(score)}`}>
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {score}% Match
                </span>
              )}
              {score === null && !hasResume && (
                <span className="text-xs text-gray-400">No resume yet</span>
              )}
              <StatusBadge status={bid.status} />
            </div>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4 text-sm text-gray-700">
            <span className="flex items-center gap-1.5">
              <IndianRupee className="w-4 h-4 text-gray-400" aria-hidden="true" />
              Bid {formatINR(bid.bid_amount)}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-gray-400" aria-hidden="true" />
              {bid.delivery_time_days} {bid.delivery_time_days === 1 ? 'day' : 'days'}
            </span>
            <span className="text-gray-500" title={fullDate(bid.applied_at)}>
              Applied {timeAgo(bid.applied_at, now)}
            </span>
          </div>

          <RatingBadge avg={profile.rating_avg} count={profile.rating_count} className="mt-2" />

          {requiredSkills.length > 0 && hasResume && (
            <div className="mt-3">
              <SkillChips matched={matched} missing={missing} />
            </div>
          )}

          {bid.status === 'hired' && (
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm bg-green-50 border border-green-200 rounded-lg px-4 py-3">
              <span className="flex items-center gap-1.5 text-green-800">
                <Mail className="w-4 h-4" aria-hidden="true" />
                <a href={`mailto:${profile.email}`} className="hover:underline">{profile.email}</a>
              </span>
              {profile.phone && (
                <span className="flex items-center gap-1.5 text-green-800">
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  {profile.phone}
                </span>
              )}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-5">
              <button
                onClick={() => setExpanded((value) => !value)}
                className="flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                aria-expanded={expanded}
              >
                {expanded ? 'Hide cover letter' : 'Read cover letter'}
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {profile.resume && (
                <a
                  href={profile.resume}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-gray-900"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  Resume
                </a>
              )}
            </div>

            {canDecide && (bid.status === 'applied' || bid.status === 'shortlisted') && (
              <div className="flex flex-wrap items-center gap-2">
                {busy && <Loader2 className="w-4 h-4 animate-spin text-gray-400" aria-hidden="true" />}
                {actionButton('rejected', 'Decline', 'text-gray-700 border border-gray-300 hover:bg-gray-50')}
                {bid.status === 'applied' &&
                  actionButton('shortlisted', 'Shortlist', 'text-blue-700 border border-blue-300 hover:bg-blue-50')}
                {actionButton('hired', 'Hire', 'text-white bg-blue-600 hover:bg-blue-700')}
              </div>
            )}
          </div>

          {expanded && (
            <p className="mt-4 text-sm text-gray-700 leading-relaxed whitespace-pre-line bg-gray-50 border border-gray-200 rounded-lg p-4">
              {bid.proposal}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
