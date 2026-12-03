import { useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import SkillInput from './SkillInput';
import { apiErrorMessage } from '../freelancer/helpers';

const inputClass =
  'w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500';

// Create a new job, or edit one when "project" is passed in
export default function PostJobModal({ project = null, onClose, onSaved }) {
  const editing = Boolean(project);
  const [form, setForm] = useState({
    title: project?.title || '',
    description_raw: project?.description_raw || '',
    budget: project && Number(project.budget) > 0 ? String(Number(project.budget)) : '',
    required_skills: project?.required_skills || [],
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [onClose, saving]);

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 5) next.title = 'Please write a title of at least 5 characters.';
    if (form.description_raw.trim().length < 30) next.description_raw = 'Please describe the work in at least 30 characters.';
    if (!(Number(form.budget) > 0)) next.budget = 'Enter a budget greater than zero.';
    if (form.required_skills.length === 0) next.required_skills = 'Add at least one skill so the AI can find matching freelancers.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      description_raw: form.description_raw.trim(),
      budget: form.budget,
      required_skills: form.required_skills,
    };
    try {
      const response = editing
        ? await api.patch(`/projects/${project.id}/`, payload)
        : await api.post('/projects/', payload);
      toast.success(editing ? 'Project updated' : 'Project posted. Freelancers can see it now.');
      onSaved(response.data);
    } catch (err) {
      const data = err?.response?.data;
      if (data && typeof data === 'object' && !data.detail) {
        setErrors(Object.fromEntries(Object.entries(data).map(([key, value]) => [key, [].concat(value)[0]])));
      } else {
        toast.error(apiErrorMessage(err, 'Could not save the project.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (field) =>
    errors[field] ? <p className="text-xs text-red-600 mt-1.5">{errors[field]}</p> : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => !saving && onClose()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-job-title"
        className="relative bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <h2 id="post-job-title" className="text-lg font-bold text-gray-900">
            {editing ? 'Edit project' : 'Post a new project'}
          </h2>
          <button
            onClick={onClose}
            disabled={saving}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          <div>
            <label htmlFor="job-title" className="block text-sm font-medium text-gray-700 mb-2">
              Project title
            </label>
            <input
              id="job-title"
              value={form.title}
              maxLength={255}
              onChange={(event) => update('title', event.target.value)}
              placeholder="e.g. Build a React dashboard for our sales team"
              className={inputClass}
            />
            {fieldError('title')}
          </div>

          <div>
            <label htmlFor="job-description" className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              id="job-description"
              rows={6}
              value={form.description_raw}
              onChange={(event) => update('description_raw', event.target.value)}
              placeholder="What needs to be built, what you already have, and what a finished result looks like."
              className={`${inputClass} resize-y`}
            />
            {fieldError('description_raw')}
          </div>

          <div>
            <label htmlFor="required-skills" className="block text-sm font-medium text-gray-700 mb-2">
              Required skills
            </label>
            <SkillInput value={form.required_skills} onChange={(skills) => update('required_skills', skills)} />
            {fieldError('required_skills') || (
              <p className="text-xs text-gray-500 mt-1.5">The AI uses these skills to rank freelancers for you.</p>
            )}
          </div>

          <div className="sm:w-1/2">
            <label htmlFor="job-budget" className="block text-sm font-medium text-gray-700 mb-2">
              Budget (₹)
            </label>
            <input
              id="job-budget"
              type="number"
              min="1"
              step="500"
              value={form.budget}
              onChange={(event) => update('budget', event.target.value)}
              placeholder="25000"
              className={inputClass}
            />
            {fieldError('budget')}
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Post project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
