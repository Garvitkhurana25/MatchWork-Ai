import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { CheckCircle2, Circle } from 'lucide-react';
import api from '../../store/api';
import FreelancerLayout from '../../components/freelancer/FreelancerLayout';
import JobFeed from '../../components/freelancer/JobFeed';
import StatusBadge from '../../components/freelancer/StatusBadge';
import useNow from '../../components/freelancer/useNow';
import { formatINR, getStoredUser, normalizeSkills, timeAgo } from '../../components/freelancer/helpers';

export default function FreelancerDashboard() {
  const reduxUser = useSelector((state) => state.auth.user);
  const user = reduxUser || getStoredUser();
  const now = useNow();

  const [bids, setBids] = useState([]);
  const [profile, setProfile] = useState(null);
  const [pendingPayments, setPendingPayments] = useState([]);

  // Stats and sidebar data load separately from the job feed, so applying never reloads the feed
  const loadSummary = useCallback(async () => {
    const [bidsRes, profileRes, paymentsRes] = await Promise.allSettled([
      api.get('/bids/'),
      api.get('/auth/profile/'),
      api.get('/payments/', { params: { status: 'submitted' } }),
    ]);
    if (paymentsRes.status === 'fulfilled') setPendingPayments(paymentsRes.value.data);
    if (bidsRes.status === 'fulfilled') setBids(bidsRes.value.data);
    if (profileRes.status === 'fulfilled') setProfile(profileRes.value.data);
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const stats = useMemo(() => {
    const count = (status) => bids.filter((bid) => bid.status === status).length;
    return [
      { label: 'Applications sent', value: bids.length },
      { label: 'Under review', value: count('applied') },
      { label: 'Shortlisted', value: count('shortlisted') },
      { label: 'Projects won', value: count('hired') },
    ];
  }, [bids]);

  const profileChecklist = [
    { label: 'Add a profile photo', done: Boolean(profile?.profile_photo) },
    { label: 'Add your name and about', done: Boolean(profile?.display_name && (profile?.about || profile?.headline)) },
    { label: 'Set your hourly rate', done: Boolean(profile?.hourly_rate) },
    { label: 'Upload your resume', done: Boolean(profile?.resume_file) },
    { label: 'Skills extracted by AI', done: normalizeSkills(profile?.extracted_skills).length > 0 },
  ];
  const completeness = Math.round(profile?.profile_completeness_score ?? 0);

  return (
    <FreelancerLayout
      title={`Welcome back, ${profile?.display_name || user?.username || 'Freelancer'}`}
      subtitle="Jobs picked for you by matching them with your resume."
    >
      <div className="space-y-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <p className="text-sm text-gray-500 font-medium">{stat.label}</p>
              <p className="text-3xl font-extrabold text-gray-900 mt-2">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
          <div className="xl:col-span-2">
            <JobFeed heading="Recommended for you" defaultSort="match" onApplied={loadSummary} />
          </div>

          <aside className="space-y-6">
            {pendingPayments.length > 0 && (
              <div className="bg-amber-50 rounded-xl border border-amber-200 p-6">
                <h3 className="font-bold text-amber-900 text-sm">Payments to verify ({pendingPayments.length})</h3>
                <p className="text-xs text-amber-800 mt-1">Check each UTR against your bank statement.</p>
                <ul className="mt-3 space-y-2">
                  {pendingPayments.map((p) => (
                    <li key={p.id} className="text-sm">
                      <span className="font-semibold text-gray-900">{formatINR(p.amount)}</span>{' '}
                      <span className="text-gray-600">for {p.project_title}</span>
                      <span className="block text-xs font-mono text-gray-700">UTR {p.utr_number}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/freelancer-applications" className="inline-block mt-4 text-sm font-semibold text-amber-900 hover:underline">
                  Verify in My applications &rarr;
                </Link>
              </div>
            )}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-800 text-sm">Profile strength</h3>
                <span className="text-sm font-bold text-gray-900">{completeness}%</span>
              </div>
              <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden mt-3">
                <div className="bg-blue-600 h-full rounded-full transition-all" style={{ width: `${completeness}%` }} />
              </div>
              <ul className="mt-5 space-y-3">
                {profileChecklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-2.5 text-sm">
                    {item.done ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-4 h-4 text-gray-300 shrink-0" aria-hidden="true" />
                    )}
                    <span className={item.done ? 'text-gray-500 line-through' : 'text-gray-700'}>{item.label}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/freelancer-profile"
                className="block text-center w-full mt-5 border border-blue-600 text-blue-600 hover:bg-blue-50 text-sm font-bold py-2.5 rounded-lg transition"
              >
                Update profile
              </Link>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-gray-800 text-sm">Recent applications</h3>
                {bids.length > 0 && (
                  <Link to="/freelancer-applications" className="text-xs font-semibold text-blue-600 hover:underline">
                    View all
                  </Link>
                )}
              </div>
              {bids.length === 0 ? (
                <p className="text-sm text-gray-500">
                  You have not applied to any job yet. Your proposals will be listed here.
                </p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {bids.slice(0, 5).map((bid) => (
                    <li key={bid.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{bid.project_title}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {formatINR(bid.bid_amount)}, applied {timeAgo(bid.applied_at, now)}
                          </p>
                        </div>
                        <StatusBadge status={bid.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </div>
    </FreelancerLayout>
  );
}
