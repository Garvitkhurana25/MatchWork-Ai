import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Pencil, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import ClientLayout from '../../components/client/ClientLayout';
import PostJobModal from '../../components/client/PostJobModal';
import ProposalCard from '../../components/client/ProposalCard';
import MatchCard from '../../components/client/MatchCard';
import FreelancerProfileDrawer from '../../components/client/FreelancerProfileDrawer';
import RatingPanel from '../../components/RatingPanel';
import EscrowPanel from '../../components/EscrowPanel';
import { ProjectStatusBadge } from '../../components/client/shared';
import useNow from '../../components/freelancer/useNow';
import { apiErrorMessage, formatINR, fullDate, timeAgo } from '../../components/freelancer/helpers';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'applied', label: 'New' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'hired', label: 'Hired' },
  { value: 'rejected', label: 'Declined' },
];

export default function ClientProjectDetail() {
  const { id } = useParams();
  const now = useNow();
  const [project, setProject] = useState(null);
  const [bids, setBids] = useState([]);
  const [matches, setMatches] = useState({ results: [], required_skills: [] });
  const [loading, setLoading] = useState(true);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('proposals');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('match');
  const [busyBidId, setBusyBidId] = useState(null);
  const [editing, setEditing] = useState(false);
  const [highlightBid, setHighlightBid] = useState(null);
  const [viewing, setViewing] = useState(null); // { id, match }

  const loadMatches = useCallback(async () => {
    setMatchesLoading(true);
    try {
      const response = await api.get(`/projects/${id}/matches/`);
      setMatches(response.data);
    } catch {
      setMatches({ results: [], required_skills: [] });
    } finally {
      setMatchesLoading(false);
    }
  }, [id]);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [projectRes, bidsRes] = await Promise.all([
        api.get(`/projects/${id}/`),
        api.get('/bids/', { params: { project: id, sort: 'match' } }),
      ]);
      setProject(projectRes.data);
      setBids(bidsRes.data);
    } catch (err) {
      setError(
        err?.response?.status === 404 ? 'This project does not exist.' : apiErrorMessage(err, 'Could not load this project.')
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
    loadMatches();
  }, [loadProject, loadMatches]);

  const requiredSkills = matches.required_skills?.length ? matches.required_skills : project?.required_skills || [];
  const hasHire = bids.some((bid) => bid.status === 'hired');

  const counts = useMemo(() => {
    const result = { all: bids.length };
    STATUS_FILTERS.slice(1).forEach(({ value }) => {
      result[value] = bids.filter((bid) => bid.status === value).length;
    });
    return result;
  }, [bids]);

  const visibleBids = useMemo(() => {
    const list = statusFilter === 'all' ? [...bids] : bids.filter((bid) => bid.status === statusFilter);
    if (sort === 'match') list.sort((a, b) => (b.compatibility_score ?? -1) - (a.compatibility_score ?? -1));
    if (sort === 'newest') list.sort((a, b) => new Date(b.applied_at) - new Date(a.applied_at));
    if (sort === 'lowest_bid') list.sort((a, b) => Number(a.bid_amount) - Number(b.bid_amount));
    return list;
  }, [bids, statusFilter, sort]);

  const changeStatus = async (bid, status) => {
    const name = bid.freelancer_profile?.name || 'this freelancer';
    if (status === 'hired' && !window.confirm(`Hire ${name}? The project moves to "In progress" and the other proposals are declined.`)) {
      return;
    }
    if (status === 'rejected' && !window.confirm(`Decline the proposal from ${name}?`)) return;

    setBusyBidId(bid.id);
    try {
      await api.patch(`/bids/${bid.id}/`, { status });
      const messages = { shortlisted: 'Added to shortlist', hired: `${name} is hired`, rejected: 'Proposal declined' };
      toast.success(messages[status]);
      await Promise.all([loadProject(), loadMatches()]);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not update this proposal.'));
    } finally {
      setBusyBidId(null);
    }
  };

  const viewProfile = (id, match) => setViewing({ id, match });

  const viewProposal = (bidId) => {
    setTab('proposals');
    setStatusFilter('all');
    setHighlightBid(bidId);
    setTimeout(() => document.getElementById(`bid-${bidId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    setTimeout(() => setHighlightBid(null), 2500);
  };

  if (loading && !project) {
    return (
      <ClientLayout>
        <div className="flex items-center justify-center py-24 text-gray-500 gap-3">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          Loading project...
        </div>
      </ClientLayout>
    );
  }

  if (error && !project) {
    return (
      <ClientLayout>
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center max-w-xl mx-auto">
          <p className="text-red-700 font-medium">{error}</p>
          <Link to="/client-dashboard" className="inline-block mt-4 text-sm font-semibold text-blue-600 hover:underline">
            Back to my projects
          </Link>
        </div>
      </ClientLayout>
    );
  }

  return (
    <ClientLayout>
      <Link
        to="/client-dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-gray-900 mb-5"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        My projects
      </Link>

      <section className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{project.title}</h1>
              <ProjectStatusBadge project={project} />
            </div>
            <p className="text-sm text-gray-500 mt-1">
              {formatINR(project.budget)}, posted{' '}
              <time dateTime={project.created_at} title={fullDate(project.created_at)}>
                {timeAgo(project.created_at, now)}
              </time>
            </p>
          </div>
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 self-start px-4 py-2 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
            Edit
          </button>
        </div>
        <p className="text-sm text-gray-700 leading-relaxed mt-4 whitespace-pre-line">{project.description_raw}</p>
        {requiredSkills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {requiredSkills.map((skill) => (
              <span key={skill} className="bg-gray-100 text-gray-700 text-xs font-medium px-2.5 py-1 rounded">
                {skill}
              </span>
            ))}
          </div>
        )}
      </section>

      {hasHire && (project.status === 'in_progress' || project.status === 'completed') && (
        <>
          <section className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
            <EscrowPanel
              projectId={project.id}
              onStatusChange={(status) => setProject((prev) => (prev.status === status ? prev : { ...prev, status }))}
            />
          </section>
          {project.status === 'completed' && (
            <section className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
              <RatingPanel projectId={project.id} />
            </section>
          )}
        </>
      )}

      <div className="flex gap-6 border-b border-gray-200 mt-8 mb-6" role="tablist">
        {[
          { value: 'proposals', label: `Proposals (${bids.length})` },
          { value: 'matches', label: `AI-matched freelancers (${matches.results.length})` },
        ].map((item) => (
          <button
            key={item.value}
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={`pb-3 -mb-px text-sm font-semibold transition cursor-pointer ${
              tab === item.value ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'proposals' ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {STATUS_FILTERS.map((item) => (
                <button
                  key={item.value}
                  onClick={() => setStatusFilter(item.value)}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap border transition cursor-pointer ${
                    statusFilter === item.value
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300'
                  }`}
                >
                  {item.label}
                  <span className={`ml-1.5 ${statusFilter === item.value ? 'text-blue-100' : 'text-gray-400'}`}>
                    {counts[item.value] ?? 0}
                  </span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              Sort by
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="match">Best AI match</option>
                <option value="newest">Newest</option>
                <option value="lowest_bid">Lowest bid</option>
              </select>
            </label>
          </div>

          {visibleBids.length === 0 ? (
            <div className="bg-white border border-dashed border-gray-300 rounded-xl p-10 text-center">
              <p className="font-semibold text-gray-800">
                {bids.length === 0 ? 'No proposals yet' : 'No proposals in this list'}
              </p>
              {bids.length === 0 && (
                <p className="text-sm text-gray-500 mt-1">
                  Freelancers can already see this project. Meanwhile, check the AI-matched freelancers tab.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {visibleBids.map((bid) => (
                <div
                  key={bid.id}
                  id={`bid-${bid.id}`}
                  className={`rounded-xl transition ${highlightBid === bid.id ? 'ring-2 ring-blue-500' : ''}`}
                >
                  <ProposalCard
                    bid={bid}
                    requiredSkills={requiredSkills}
                    canDecide={!hasHire}
                    onChangeStatus={changeStatus}
                    busy={busyBidId === bid.id}
                    now={now}
                    onViewProfile={viewProfile}
                  />
                </div>
              ))}
            </div>
          )}
        </>
      ) : matchesLoading ? (
        <div className="flex items-center justify-center py-20 text-gray-500 gap-3">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          Finding matching freelancers...
        </div>
      ) : matches.results.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-xl p-10 text-center">
          <p className="font-semibold text-gray-800">No matching freelancers yet</p>
          <p className="text-sm text-gray-500 mt-1">
            Matches appear once freelancers upload resumes with skills related to this project.
          </p>
        </div>
      ) : (
        <>
          <p className="flex items-start gap-2 text-sm text-gray-600 mb-5">
            <Sparkles className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" aria-hidden="true" />
            Ranked by skills on their resume, how well their resume fits your description, and years of experience.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {matches.results.map((match, index) => (
              <MatchCard
                key={match.id}
                match={match}
                rank={index + 1}
                onViewProposal={viewProposal}
                onViewProfile={viewProfile}
              />
            ))}
          </div>
        </>
      )}

      {viewing && (
        <FreelancerProfileDrawer profileId={viewing.id} match={viewing.match} onClose={() => setViewing(null)} />
      )}

      {editing && (
        <PostJobModal
          project={project}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setEditing(false);
            setProject((prev) => ({ ...prev, ...saved }));
            loadMatches();
          }}
        />
      )}
    </ClientLayout>
  );
}
