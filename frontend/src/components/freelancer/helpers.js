// Shared helpers for the freelancer pages

export const STATUS_META = {
  applied: {
    label: 'Under review',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  shortlisted: {
    label: 'Shortlisted',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  hired: {
    label: 'Hired',
    className: 'bg-green-50 text-green-700 border-green-200',
  },
  rejected: {
    label: 'Not selected',
    className: 'bg-gray-100 text-gray-600 border-gray-200',
  },
};

export function formatINR(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    return 'Budget not set';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(number);
}

// LinkedIn-style relative time: "just now", "5 minutes ago", "1 hour ago", "2 days ago", "3 weeks ago"
export function timeAgo(dateString, now = Date.now()) {
  if (!dateString) return '';
  const time = new Date(dateString).getTime();
  if (Number.isNaN(time)) return '';
  const seconds = Math.max(0, Math.floor((now - time) / 1000));

  const units = [
    { limit: 60, size: 1, name: null },
    { limit: 3600, size: 60, name: 'minute' },
    { limit: 86400, size: 3600, name: 'hour' },
    { limit: 604800, size: 86400, name: 'day' },
    { limit: 2629800, size: 604800, name: 'week' },
    { limit: 31557600, size: 2629800, name: 'month' },
    { limit: Infinity, size: 31557600, name: 'year' },
  ];
  const unit = units.find((item) => seconds < item.limit);
  if (!unit.name) return 'just now';
  const value = Math.floor(seconds / unit.size);
  return `${value} ${unit.name}${value === 1 ? '' : 's'} ago`;
}

// Full date for tooltips, e.g. "5 Oct 2026, 3:42 pm"
export function fullDate(dateString) {
  if (!dateString) return '';
  return new Date(dateString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// extracted_skills / extracted_requirements are JSON fields: they can arrive as
// a list (["React", "Django"]), an object ({"skills": [...]}) or a score map ({"react": 0.9}).
export function normalizeSkills(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item : item?.name)).filter(Boolean);
  }
  if (typeof value === 'object') {
    if (Array.isArray(value.skills)) return normalizeSkills(value.skills);
    if (Array.isArray(value.required_skills)) return normalizeSkills(value.required_skills);
    return Object.keys(value);
  }
  return [];
}

export function apiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (!error?.response) {
    return 'Cannot reach the server. Check that Django is running on port 8000.';
  }
  if (!data) return fallback;
  if (typeof data === 'string') return fallback;
  if (data.detail) return Array.isArray(data.detail) ? data.detail[0] : data.detail;
  const firstValue = Object.values(data)[0];
  if (Array.isArray(firstValue)) return firstValue[0];
  if (typeof firstValue === 'string') return firstValue;
  return fallback;
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('matchwork_user');
    return raw && raw !== 'undefined' ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const API_ORIGIN = 'http://127.0.0.1:8000';

// Django returns uploaded files either as a full URL or as /media/... paths
export function mediaUrl(path) {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
}

export function fileNameFromPath(path) {
  if (!path) return '';
  return decodeURIComponent(path.split('?')[0].split('/').pop());
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Lets the sidebar avatar refresh right after the profile page saves a new photo or name
export const PROFILE_UPDATED_EVENT = 'matchwork:profile-updated';

export function notifyProfileUpdated(profile) {
  window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT, { detail: profile }));
}
