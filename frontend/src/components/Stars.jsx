import { Star } from 'lucide-react';

export default function Stars({ value = 0, size = 'w-4 h-4' }) {
  return (
    <span className="inline-flex" aria-label={`${Number(value).toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${size} ${n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function RatingBadge({ avg, count, className = '' }) {
  if (!count) return <span className={`text-xs text-gray-400 ${className}`}>No reviews yet</span>;
  return (
    <span className={`inline-flex items-center gap-1 text-xs text-gray-700 ${className}`}>
      <Stars value={avg} size="w-3.5 h-3.5" />
      <span className="font-semibold">{avg}</span>
      <span className="text-gray-500">({count})</span>
    </span>
  );
}
