import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, ChevronDown, ChevronUp, Clock, IndianRupee, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import FreelancerLayout from '../../components/freelancer/FreelancerLayout';
import StatusBadge from '../../components/freelancer/StatusBadge';
import RatingPanel from '../../components/RatingPanel';
import EscrowPanel from '../../components/EscrowPanel';
import { ClientNameLink } from '../../components/ClientProfileModal';
import { apiErrorMessage, formatINR, timeAgo } from '../../components/freelancer/helpers';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'applied', label: 'Under review' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'hired', label: 'Hired' },
  { value: 'rejected', label: 'Not selected' },
];

function ApplicationCard({ bid, onWithdraw, withdrawing }) {
  const [expanded, setExpanded] = useState(false);
  const [projectStatus, setProjectStatus] = useState(bid.project_status);
  const hasScore = typeof bid.compatibility_score === 'number';
  const score = hasScore
    ? Math.round(bid.compatibility_score <= 1 ? bid.compatibility_score * 100 : bid.compatibility_score)
    : null;

  return (
    <article className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-gray-900">{bid.project_title}</h3>
          <p className="text-sm text-gray-500 mt-0.5">
            <ClientNameLink clientId={bid.client_id} name={bid.client_name} />, applied {timeAgo(bid.applied_at)}
          </p>
        </div>
        <StatusBadge status={bid.status} />
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4 text-sm text-gray-700">
        <span className="flex items-center gap-1.5">
          <IndianRupee className="w-4 h-4 text-gray-400" aria-hidden="true" />
          Your bid {formatINR(bid.bid_amount)}
          <span className="text-gray-400">(budget {formatINR(bid.project_budget)})</span>
        </span>
        <span className="flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-gray-400" aria-hidden="true" />
          {bid.delivery_time_days} {bid.delivery_time_days === 1 ? 'day' : 'days'} delivery
        </span>
        {hasScore && (
          <span className="flex items-center gap-1.5 text-blue-700 font-semibold">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            {score}% AI match
          </span>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => setExpanded((value) => !value)}
          className="flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
          aria-expanded={expanded}
        >
          {expanded ? 'Hide proposal' : 'Show proposal'}
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {bid.status === 'applied' && (
          <button
            onClick={() => onWithdraw(bid)}
            disabled={withdrawing}
            className="text-sm font-semibold text-red-600 hover:text-red-800 disabled:text-red-300 cursor-pointer"
          >
            {withdrawing ? 'Withdrawing...' : 'Withdraw application'}
          </button>
        )}
      </div>

      {bid.status === 'hired' && (
        <div className="mt-4 pt-4 border-t border-gray-100 space-y-6">
          <EscrowPanel projectId={bid.project} onStatusChange={setProjectStatus} />
          {projectStatus === 'completed' && <RatingPanel projectId={bid.project} />}
        </div>
      )}

      {expanded && (
        <p className="mt-4 text-sm text-gray-700 leading-relaxed whitespace-pre-line bg-gray-50 border border-gray-200 rounded-lg p-4">
          {bid.proposal}
        </p>
      )}
    </article>
  );
}

export default function MyApplications() {
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [withdrawingId, setWithdrawingId] = useState(null);

  const loadBids = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/bids/');
      setBids(response.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load your applications.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBids();
  }, [loadBids]);

  const counts = useMemo(() => {
    const result = { all: bids.length };
    TABS.slice(1).forEach((tab) => {
      result[tab.value] = bids.filter((bid) => bid.status === tab.value).length;
    });
    return result;
  }, [bids]);

  const visibleBids = activeTab === 'all' ? bids : bids.filter((bid) => bid.status === activeTab);

  const handleWithdraw = async (bid) => {
    const confirmed = window.confirm(`Withdraw your application for "${bid.project_title}"?`);
    if (!confirmed) return;
    setWithdrawingId(bid.id);
    try {
      await api.delete(`/bids/${bid.id}/`);
      setBids((prev) => prev.filter((item) => item.id !== bid.id));
      toast.success('Application withdrawn');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not withdraw this application.'));
    } finally {
      setWithdrawingId(null);
    }
  };

  return (
    <FreelancerLayout title="My applications" subtitle="Every proposal you have sent, and where it stands.">
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            role="tab"
            aria-selected={activeTab === tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap border transition cursor-pointer ${
              activeTab === tab.value
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300'
            }`}
          >
            {tab.label}
            <span className={`ml-2 ${activeTab === tab.value ? 'text-blue-100' : 'text-gray-400'}`}>
              {counts[tab.value] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-gray-500 gap-3">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          Loading your applications...
        </div>
      ) : error ? (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center">
          <p className="text-red-700 font-medium">{error}</p>
          <button
            onClick={loadBids}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : visibleBids.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-xl p-10 text-center">
          <p className="font-semibold text-gray-800">
            {activeTab === 'all' ? 'You have not applied to any project yet' : 'Nothing in this list yet'}
          </p>
          <Link
            to="/freelancer-projects"
            className="inline-block mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Find projects
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleBids.map((bid) => (
            <ApplicationCard
              key={bid.id}
              bid={bid}
              onWithdraw={handleWithdraw}
              withdrawing={withdrawingId === bid.id}
            />
          ))}
        </div>
      )}
    </FreelancerLayout>
  );
}
