import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Loader2, X, Sparkles, UploadCloud } from 'lucide-react';
import api from '../../store/api';
import ProjectCard from './ProjectCard';
import ApplyModal from './ApplyModal';
import { apiErrorMessage } from './helpers';

const SORT_OPTIONS = [
  { value: 'match', label: 'Best match' },
  { value: 'newest', label: 'Newest first' },
  { value: 'budget_high', label: 'Highest budget' },
  { value: 'budget_low', label: 'Lowest budget' },
];

const inputClass =
  'w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500';

// Waits until the user stops typing before the value is used
function useDebounced(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function JobFeed({ heading, defaultSort = 'match', onApplied, wide = false }) {
  const [searchInput, setSearchInput] = useState('');
  const [minBudgetInput, setMinBudgetInput] = useState('');
  const [maxBudgetInput, setMaxBudgetInput] = useState('');
  const [skills, setSkills] = useState([]);
  const [sort, setSort] = useState(defaultSort);
  const [hideApplied, setHideApplied] = useState(false);

  const search = useDebounced(searchInput.trim());
  const minBudget = useDebounced(minBudgetInput);
  const maxBudget = useDebounced(maxBudgetInput);

  const [feed, setFeed] = useState({ results: [], available_skills: [], profile: null });
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const requestRef = useRef(null);

  const budgetInvalid = Boolean(minBudget && maxBudget && Number(minBudget) > Number(maxBudget));

  // silent = refresh in the background without showing any loading state
  const loadFeed = useCallback(
    async ({ silent = false } = {}) => {
      if (budgetInvalid) return;

      // Cancel the previous request so an older, slower answer can never replace a newer one
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;

      if (!silent) setRefreshing(true);
      try {
        const params = { sort };
        if (search) params.search = search;
        if (skills.length) params.skills = skills.join(',');
        if (minBudget) params.min_budget = minBudget;
        if (maxBudget) params.max_budget = maxBudget;
        if (hideApplied) params.hide_applied = 'true';
        const response = await api.get('/freelancer/job-feed/', { params, signal: controller.signal });
        setFeed(response.data);
        setError('');
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        if (!silent) setError(apiErrorMessage(err, 'Could not load jobs.'));
      } finally {
        if (requestRef.current === controller) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    },
    [search, skills, minBudget, maxBudget, sort, hideApplied, budgetInvalid]
  );

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // New jobs posted by clients appear without reloading: refresh every 60 seconds
  // and whenever the freelancer comes back to this browser tab
  useEffect(() => {
    const refreshSilently = () => {
      if (document.visibilityState === 'visible') loadFeed({ silent: true });
    };
    const timer = setInterval(refreshSilently, 60000);
    document.addEventListener('visibilitychange', refreshSilently);
    window.addEventListener('focus', refreshSilently);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshSilently);
      window.removeEventListener('focus', refreshSilently);
      requestRef.current?.abort();
    };
  }, [loadFeed]);

  const profile = feed.profile;
  const skillOptions = Array.from(
    new Map(
      [...(profile?.skills || []), ...(feed.available_skills || [])].map((skill) => [skill.toLowerCase(), skill])
    ).values()
  )
    .filter((skill) => !skills.some((chosen) => chosen.toLowerCase() === skill.toLowerCase()))
    .sort((a, b) => a.localeCompare(b));

  const hasFilters = Boolean(searchInput || minBudgetInput || maxBudgetInput || skills.length || hideApplied);
  const budgetError =
    minBudgetInput && maxBudgetInput && Number(minBudgetInput) > Number(maxBudgetInput)
      ? 'Minimum budget is higher than maximum budget, so these filters are not applied yet.'
      : '';

  const clearFilters = () => {
    setSearchInput('');
    setMinBudgetInput('');
    setMaxBudgetInput('');
    setSkills([]);
    setHideApplied(false);
  };

  const handleApplied = (bid) => {
    setSelectedProject(null);
    setFeed((prev) => ({
      ...prev,
      results: prev.results.map((project) =>
        project.id === bid.project
          ? { ...project, has_applied: true, bids_count: (project.bids_count ?? 0) + 1 }
          : project
      ),
    }));
    if (onApplied) onApplied(bid);
  };

  return (
    <section className="space-y-4">
      {heading && <h2 className="text-lg font-bold text-gray-900">{heading}</h2>}

      {/* AI matching status */}
      {profile && !profile.has_resume && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4">
          <UploadCloud className="w-6 h-6 text-blue-600 shrink-0" aria-hidden="true" />
          <p className="text-sm text-blue-900 flex-1">
            Upload your resume and each job will show how well it matches your skills.
          </p>
          <Link
            to="/freelancer-profile"
            className="text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-center"
          >
            Upload resume
          </Link>
        </div>
      )}
      {profile?.has_resume && (
        <p className="flex items-start gap-2 text-sm text-gray-600">
          <Sparkles className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            Jobs are matched against {profile.skills.length} {profile.skills.length === 1 ? 'skill' : 'skills'} from
            your resume
            {profile.experience_years ? ` and ${profile.experience_years} years of experience (${profile.experience_level})` : ''}.
          </span>
        </p>
      )}

      {/* Search and filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <label className="relative flex-1">
            <span className="sr-only">Search jobs</span>
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search jobs by keyword, e.g. dashboard, logo, API"
              className={`${inputClass} pl-10`}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700 lg:w-56">
            <span className="whitespace-nowrap">Sort by</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)} className={inputClass}>
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="lg:col-span-2">
            <span className="block text-xs font-medium text-gray-500 mb-1">Tech stack</span>
            <select
              value=""
              onChange={(event) => event.target.value && setSkills((prev) => [...prev, event.target.value])}
              className={inputClass}
              disabled={skillOptions.length === 0}
            >
              <option value="">{skillOptions.length ? 'Add a technology' : 'No technologies to add'}</option>
              {skillOptions.map((skill) => (
                <option key={skill} value={skill}>
                  {skill}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="block text-xs font-medium text-gray-500 mb-1">Min budget (₹)</span>
            <input
              type="number"
              min="0"
              step="500"
              value={minBudgetInput}
              onChange={(event) => setMinBudgetInput(event.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </label>
          <label>
            <span className="block text-xs font-medium text-gray-500 mb-1">Max budget (₹)</span>
            <input
              type="number"
              min="0"
              step="500"
              value={maxBudgetInput}
              onChange={(event) => setMaxBudgetInput(event.target.value)}
              placeholder="Any"
              className={inputClass}
            />
          </label>
        </div>

        {(skills.length > 0 || budgetError) && (
          <div className="flex flex-wrap items-center gap-2">
            {skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold pl-3 pr-1.5 py-1 rounded-full"
              >
                {skill}
                <button
                  onClick={() => setSkills((prev) => prev.filter((item) => item !== skill))}
                  className="p-0.5 rounded-full hover:bg-blue-100 cursor-pointer"
                  aria-label={`Remove ${skill}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
            {budgetError && <span className="text-xs text-red-600">{budgetError}</span>}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={hideApplied}
              onChange={(event) => setHideApplied(event.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            Hide jobs I applied to
          </label>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results: the first load shows a spinner; later filter changes keep the current jobs on screen */}
      {initialLoading ? (
        <div className="flex items-center justify-center py-20 text-gray-500 gap-3">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          Loading jobs...
        </div>
      ) : error && feed.results.length === 0 ? (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center">
          <p className="text-red-700 font-medium">{error}</p>
          <button
            onClick={() => loadFeed()}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className={`transition-opacity ${refreshing ? 'opacity-60' : 'opacity-100'}`} aria-busy={refreshing}>
          <div className="flex items-center justify-between gap-3 mb-4 min-h-5">
            <p className="text-sm text-gray-500">
              {feed.results.length} open {feed.results.length === 1 ? 'job' : 'jobs'}
            </p>
            {refreshing && (
              <span className="flex items-center gap-1.5 text-xs text-gray-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Updating
              </span>
            )}
            {!refreshing && error && <span className="text-xs text-red-600">{error}</span>}
          </div>

          {feed.results.length === 0 ? (
            <div className="bg-white border border-dashed border-gray-300 rounded-xl p-10 text-center">
              <p className="font-semibold text-gray-800">
                {hasFilters ? 'No jobs match these filters' : 'No open jobs right now'}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                {hasFilters
                  ? 'Remove a filter or try a different keyword.'
                  : 'New jobs from clients will show up here automatically.'}
              </p>
              {hasFilters && (
                <button
                  onClick={clearFilters}
                  className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className={`grid grid-cols-1 md:grid-cols-2 gap-5 ${wide ? 'xl:grid-cols-3' : ''}`}>
              {feed.results.map((project) => (
                <ProjectCard key={project.id} project={project} onApply={setSelectedProject} />
              ))}
            </div>
          )}
        </div>
      )}

      {selectedProject && (
        <ApplyModal
          project={selectedProject}
          onClose={() => setSelectedProject(null)}
          onApplied={handleApplied}
        />
      )}
    </section>
  );
}
