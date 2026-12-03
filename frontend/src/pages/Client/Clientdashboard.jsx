import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Sparkles, Users, Briefcase, CheckCircle2, Pencil, Trash2, Power } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import ClientLayout from '../../components/client/ClientLayout';
import PostJobModal from '../../components/client/PostJobModal';
import { Avatar, ProjectStatusBadge, matchTone, projectStatusKey } from '../../components/client/shared';
import StatusBadge from '../../components/freelancer/StatusBadge';
import useNow from '../../components/freelancer/useNow';
import Stars from '../../components/Stars';
import { apiErrorMessage, formatINR, fullDate, timeAgo } from '../../components/freelancer/helpers';

const TABS = [
  { value: 'all', label: 'All projects' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'closed', label: 'Closed' },
];

export default function ClientDashboard() {
  const now = useNow();
  const [projects, setProjects] = useState([]);
  const [recentBids, setRecentBids] = useState([]);
  const [myReviews, setMyReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [modalProject, setModalProject] = useState(undefined); // undefined = closed, null = new, object = edit
  const [busyId, setBusyId] = useState(null);

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [projectsRes, bidsRes] = await Promise.all([
        api.get('/projects/', { params: { mine: 'true' } }),
        api.get('/bids/'),
      ]);
      setProjects(projectsRes.data);
      setRecentBids(bidsRes.data.slice(0, 6));
      api.get('/ratings/', { params: { received: 'true' } }).then((r) => setMyReviews(r.data)).catch(() => {});
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load your projects.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // New proposals from freelancers show up without reloading the page
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadData({ silent: true });
    }, 60000);
    return () => clearInterval(timer);
  }, [loadData]);

  const stats = useMemo(
    () => [
      { label: 'Open projects', value: projects.filter((p) => projectStatusKey(p) === 'open').length, icon: Briefcase },
      { label: 'Proposals received', value: projects.reduce((sum, p) => sum + (p.bids_count || 0), 0), icon: Users },
      { label: 'Freelancers hired', value: projects.reduce((sum, p) => sum + (p.hired_count || 0), 0), icon: CheckCircle2 },
    ],
    [projects]
  );

  const visibleProjects = tab === 'all' ? projects : projects.filter((p) => projectStatusKey(p) === tab);

  const handleSaved = (saved) => {
    setModalProject(undefined);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? { ...p, ...saved } : p)) : [saved, ...prev];
    });
  };

  const toggleActive = async (project) => {
    const closing = project.is_active;
    if (closing && !window.confirm(`Close "${project.title}"? Freelancers will no longer see it or apply.`)) return;
    setBusyId(project.id);
    try {
      const response = await api.patch(`/projects/${project.id}/`, { is_active: !project.is_active });
      setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, ...response.data } : p)));
      toast.success(closing ? 'Project closed' : 'Project reopened');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not update the project.'));
    } finally {
      setBusyId(null);
    }
  };

  const deleteProject = async (project) => {
    if (!window.confirm(`Delete "${project.title}" and all its proposals? This cannot be undone.`)) return;
    setBusyId(project.id);
    try {
      await api.delete(`/projects/${project.id}/`);
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
      toast.success('Project deleted');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete the project.'));
    } finally {
      setBusyId(null);
    }
  };

  const subNav = (
    <div className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-10 py-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-sm">
      <div className="flex gap-6 text-sm font-medium overflow-x-auto max-w-full" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.value}
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={`pb-3 -mb-3 whitespace-nowrap transition cursor-pointer ${
              tab === item.value
                ? 'text-blue-600 border-b-2 border-blue-600 font-semibold'
                : 'text-gray-600 hover:text-blue-600'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <button
        onClick={() => setModalProject(null)}
        className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg shadow-sm transition cursor-pointer"
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        Post new project
      </button>
    </div>
  );

  return (
    <ClientLayout actions={subNav}>
      {loading ? (
        <div className="flex items-center justify-center py-24 text-gray-500 gap-3">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          Loading your projects...
        </div>
      ) : error ? (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center max-w-xl mx-auto">
          <p className="text-red-700 font-medium">{error}</p>
          <button
            onClick={() => loadData()}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stats.map(({ label, value, icon: Icon }) => (
                <div key={label} className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-500 font-medium">{label}</p>
                    <Icon className="w-4 h-4 text-gray-400" aria-hidden="true" />
                  </div>
                  <p className="text-3xl font-extrabold text-gray-900 mt-2">{value}</p>
                </div>
              ))}
            </div>

            <section className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 shadow-sm">
              <h2 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-4">Your posted projects</h2>

              {visibleProjects.length === 0 ? (
                <div className="text-center py-12">
                  <p className="font-semibold text-gray-800">
                    {projects.length === 0 ? 'You have not posted a project yet' : 'No projects in this list'}
                  </p>
                  {projects.length === 0 && (
                    <>
                      <p className="text-sm text-gray-500 mt-1">
                        Post one and it appears on every freelancer's job feed right away.
                      </p>
                      <button
                        onClick={() => setModalProject(null)}
                        className="mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
                      >
                        Post your first project
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {visibleProjects.map((project) => (
                    <li key={project.id} className="py-5 first:pt-5 last:pb-0">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-gray-900">{project.title}</h3>
                            <ProjectStatusBadge project={project} />
                          </div>
                          <p className="text-xs text-gray-500">
                            {formatINR(project.budget)}, posted{' '}
                            <time dateTime={project.created_at} title={fullDate(project.created_at)}>
                              {timeAgo(project.created_at, now)}
                            </time>
                            , {project.bids_count} {project.bids_count === 1 ? 'proposal' : 'proposals'}
                          </p>
                          {project.required_skills?.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {project.required_skills.map((skill) => (
                                <span
                                  key={skill}
                                  className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-medium px-2.5 py-0.5 rounded"
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex md:flex-col items-center md:items-end justify-between gap-3 shrink-0">
                          {typeof project.top_match === 'number' ? (
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full border ${matchTone(
                                project.top_match
                              )}`}
                            >
                              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                              Best applicant {project.top_match}%
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">No proposals yet</span>
                          )}
                          <Link
                            to={`/client-projects/${project.id}`}
                            className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            Review candidates &rarr;
                          </Link>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-4 mt-3 text-xs font-semibold">
                        <button
                          onClick={() => setModalProject(project)}
                          className="flex items-center gap-1 text-gray-600 hover:text-gray-900 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        {project.status === 'open' && (
                          <button
                            onClick={() => toggleActive(project)}
                            disabled={busyId === project.id}
                            className="flex items-center gap-1 text-gray-600 hover:text-gray-900 cursor-pointer disabled:opacity-50"
                          >
                            <Power className="w-3.5 h-3.5" aria-hidden="true" />
                            {project.is_active ? 'Close' : 'Reopen'}
                          </button>
                        )}
                        <button
                          onClick={() => deleteProject(project)}
                          disabled={busyId === project.id}
                          className="flex items-center gap-1 text-red-600 hover:text-red-800 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h3 className="font-bold text-gray-800 text-sm">Your rating from freelancers</h3>
              {myReviews.length ? (
                <div className="flex items-center gap-2 mt-3">
                  <span className="text-3xl font-extrabold text-gray-900">
                    {(myReviews.reduce((t, r) => t + r.score, 0) / myReviews.length).toFixed(1)}
                  </span>
                  <Stars value={myReviews.reduce((t, r) => t + r.score, 0) / myReviews.length} />
                  <span className="text-sm text-gray-500">({myReviews.length})</span>
                </div>
              ) : (
                <p className="text-sm text-gray-500 mt-2">Freelancers you hire can rate you after a project is completed.</p>
              )}
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h3 className="font-bold text-gray-800 text-sm mb-4">Latest proposals</h3>
              {recentBids.length === 0 ? (
                <p className="text-sm text-gray-500">Proposals from freelancers will appear here.</p>
              ) : (
                <ul className="space-y-4">
                  {recentBids.map((bid) => (
                    <li key={bid.id}>
                      <Link to={`/client-projects/${bid.project}`} className="flex items-start gap-3 group">
                        <Avatar
                          name={bid.freelancer_profile?.name}
                          photo={bid.freelancer_profile?.photo}
                          size="w-9 h-9 text-sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-blue-700">
                            {bid.freelancer_profile?.name}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {bid.project_title}, {timeAgo(bid.applied_at, now)}
                          </p>
                        </div>
                        <StatusBadge status={bid.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h3 className="font-bold text-gray-800 text-sm">How AI matching ranks freelancers</h3>
              <ul className="mt-3 space-y-2 text-sm text-gray-600">
                <li>65% skills: how many of your required skills appear on their resume.</li>
                <li>20% resume fit: how closely their resume wording matches your description.</li>
                <li>15% experience: years stated on the resume, full marks at 5 or more.</li>
              </ul>
            </div>
          </aside>
        </div>
      )}

      {modalProject !== undefined && (
        <PostJobModal project={modalProject} onClose={() => setModalProject(undefined)} onSaved={handleSaved} />
      )}
    </ClientLayout>
  );
}
