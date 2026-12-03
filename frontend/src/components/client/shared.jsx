// Small pieces shared by the client pages

const PROJECT_STATUS = {
  open: { label: 'Open', className: 'bg-green-50 text-green-700 border-green-200' },
  in_progress: { label: 'In progress', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  completed: { label: 'Completed', className: 'bg-gray-100 text-gray-600 border-gray-200' },
  closed: { label: 'Closed', className: 'bg-gray-100 text-gray-600 border-gray-200' },
};

export function projectStatusKey(project) {
  if (project.status === 'open' && !project.is_active) return 'closed';
  return project.status;
}

export function ProjectStatusBadge({ project }) {
  const meta = PROJECT_STATUS[projectStatusKey(project)] || PROJECT_STATUS.open;
  return (
    <span className={`inline-flex text-xs font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${meta.className}`}>
      {meta.label}
    </span>
  );
}

export function Avatar({ name, photo, size = 'w-12 h-12' }) {
  if (photo) {
    return <img src={photo} alt="" className={`${size} rounded-full object-cover shrink-0 bg-gray-100`} />;
  }
  return (
    <span
      className={`${size} rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {(name || '?').charAt(0).toUpperCase()}
    </span>
  );
}

export function matchTone(score) {
  if (score >= 70) return 'bg-green-50 text-green-700 border-green-200';
  if (score >= 40) return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-gray-100 text-gray-600 border-gray-200';
}

export function SkillChips({ matched = [], missing = [] }) {
  if (!matched.length && !missing.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {matched.map((skill) => (
        <span
          key={`m-${skill}`}
          className="text-xs font-medium px-2 py-0.5 rounded bg-green-50 text-green-700 border border-green-200"
        >
          ✓ {skill}
        </span>
      ))}
      {missing.map((skill) => (
        <span
          key={`x-${skill}`}
          className="text-xs font-medium px-2 py-0.5 rounded bg-gray-50 text-gray-400 border border-gray-200 line-through"
          title="Not found on this freelancer's resume"
        >
          {skill}
        </span>
      ))}
    </div>
  );
}

export function ScoreBar({ label, value }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>{label}</span>
        <span className="font-semibold text-gray-700">{value}%</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
    </div>
  );
}
