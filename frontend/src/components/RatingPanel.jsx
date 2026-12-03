import { useCallback, useEffect, useState } from 'react';
import { Loader2, Lock, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../store/api';
import Stars from './Stars';
import { apiErrorMessage } from './freelancer/helpers';

function Review({ title, rating }) {
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
      <p className="text-xs text-gray-500 mb-1">{title}</p>
      <Stars value={rating.score} />
      {rating.review_text && <p className="text-sm text-gray-700 mt-2">{rating.review_text}</p>}
    </div>
  );
}

// Mutual feedback for one project. Used by the client and by the hired freelancer.
export default function RatingPanel({ projectId }) {
  const [state, setState] = useState(null);
  const [score, setScore] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api.get(`/projects/${projectId}/rating-status/`).then((r) => setState(r.data)).catch(() => setState(null));
  }, [projectId]);

  useEffect(load, [load]);

  const submit = async (event) => {
    event.preventDefault();
    if (!score) return toast.error('Choose 1 to 5 stars.');
    setSaving(true);
    try {
      await api.post('/ratings/', { project: projectId, score, review_text: text.trim() });
      toast.success('Review submitted');
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not submit your review.'));
    } finally {
      setSaving(false);
    }
  };

  if (!state) return null;
  if (state.blocked_reason) {
    return (
      <p className="flex items-center gap-2 text-sm text-gray-500">
        <Lock className="w-4 h-4" aria-hidden="true" /> {state.blocked_reason}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {state.can_rate ? (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm font-semibold text-gray-900">Rate {state.partner_name}</p>
          <div className="flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setScore(n)}
                onMouseEnter={() => setHover(n)}
                className="p-0.5 cursor-pointer"
                aria-label={`${n} star${n > 1 ? 's' : ''}`}
              >
                <Star className={`w-7 h-7 ${n <= (hover || score) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="How was the communication, quality and timing?"
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Submit review
          </button>
        </form>
      ) : (
        state.my_rating && <Review title={`Your review of ${state.partner_name}`} rating={state.my_rating} />
      )}

      {state.their_rating ? (
        <Review title={`${state.partner_name}'s review of you`} rating={state.their_rating} />
      ) : state.their_rating_hidden ? (
        <p className="text-sm text-gray-500">
          {state.partner_name} has reviewed you. It becomes visible once you submit yours (or after 14 days).
        </p>
      ) : (
        <p className="text-sm text-gray-500">Waiting for {state.partner_name}'s review.</p>
      )}
    </div>
  );
}
