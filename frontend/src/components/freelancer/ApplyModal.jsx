import { useEffect, useState } from 'react';
import { X, Loader2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import { ClientNameLink } from '../ClientProfileModal';
import { apiErrorMessage, formatINR } from './helpers';

const MIN_PROPOSAL_LENGTH = 20;

export default function ApplyModal({ project, onClose, onApplied }) {
  const [form, setForm] = useState({
    proposal: '',
    bid_amount: Number(project.budget) > 0 ? String(Number(project.budget)) : '',
    delivery_time_days: '7',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [onClose, submitting]);

  const handleChange = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  };

  const proposalLength = form.proposal.trim().length;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (proposalLength < MIN_PROPOSAL_LENGTH) {
      setError(`Please write at least ${MIN_PROPOSAL_LENGTH} characters in your cover letter.`);
      return;
    }
    if (!(Number(form.bid_amount) > 0)) {
      setError('Enter a bid amount greater than zero.');
      return;
    }
    if (!(Number(form.delivery_time_days) >= 1)) {
      setError('Delivery time must be at least 1 day.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post('/bids/', {
        project: project.id,
        proposal: form.proposal.trim(),
        bid_amount: form.bid_amount,
        delivery_time_days: Number(form.delivery_time_days),
      });
      toast.success('Proposal sent');
      onApplied(response.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not send your proposal. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => !submitting && onClose()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-title"
        className="relative bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 p-6 border-b border-gray-100">
          <div className="min-w-0">
            <h2 id="apply-title" className="text-lg font-bold text-gray-900">
              Submit a proposal
            </h2>
            <p className="text-sm text-gray-500 mt-1 truncate">{project.title}</p>
            <p className="text-xs text-gray-500 mt-1">
              Client: <ClientNameLink clientId={project.client} name={project.client_name || 'View profile'} className="font-semibold text-blue-600" />
            </p>
            <p className="text-xs text-gray-500 mt-1">Client budget: {formatINR(project.budget)}</p>
          </div>
          <button
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line max-h-32 overflow-y-auto">
              {project.description_raw}
            </p>
            {typeof project.match_score === 'number' && (
              <p className="flex items-start gap-2 text-xs text-gray-600">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-gray-900">{project.match_score}% match.</strong>{' '}
                  {project.matched_skills?.length
                    ? `You have ${project.matched_skills.join(', ')}.`
                    : 'None of the listed skills were found on your resume.'}
                  {project.missing_skills?.length ? ` Not on your resume: ${project.missing_skills.join(', ')}.` : ''}
                </span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="proposal" className="block text-sm font-medium text-gray-700 mb-2">
              Cover letter
            </label>
            <textarea
              id="proposal"
              name="proposal"
              rows={6}
              value={form.proposal}
              onChange={handleChange}
              placeholder="Introduce yourself, explain how you would approach this job and mention similar work you have done."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-y"
            />
            <p
              className={`text-xs mt-1.5 ${
                proposalLength >= MIN_PROPOSAL_LENGTH ? 'text-green-700' : 'text-gray-500'
              }`}
            >
              {proposalLength} characters (minimum {MIN_PROPOSAL_LENGTH})
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bid_amount" className="block text-sm font-medium text-gray-700 mb-2">
                Your bid (₹)
              </label>
              <input
                id="bid_amount"
                name="bid_amount"
                type="number"
                min="1"
                step="1"
                value={form.bid_amount}
                onChange={handleChange}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label htmlFor="delivery_time_days" className="block text-sm font-medium text-gray-700 mb-2">
                Estimated delivery (days)
              </label>
              <input
                id="delivery_time_days"
                name="delivery_time_days"
                type="number"
                min="1"
                step="1"
                value={form.delivery_time_days}
                onChange={handleChange}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Sending...' : 'Send proposal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
