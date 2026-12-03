import { STATUS_META } from './helpers';

export default function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.applied;
  return (
    <span
      className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
