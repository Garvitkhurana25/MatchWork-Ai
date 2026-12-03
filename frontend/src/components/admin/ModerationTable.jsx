import { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { errMsg, fdate, getList, inr, runAction } from './adminApi';

const PAGE = 15;
const TONE = {
  active: 'bg-emerald-50 text-emerald-700', suspended: 'bg-red-50 text-red-700', unverified: 'bg-amber-50 text-amber-700',
  open: 'bg-sky-50 text-sky-700', in_progress: 'bg-amber-50 text-amber-700', completed: 'bg-emerald-50 text-emerald-700',
  hidden: 'bg-gray-100 text-gray-600', applied: 'bg-gray-100 text-gray-700', shortlisted: 'bg-sky-50 text-sky-700',
  hired: 'bg-emerald-50 text-emerald-700', rejected: 'bg-red-50 text-red-700', submitted: 'bg-amber-50 text-amber-700',
  received: 'bg-emerald-50 text-emerald-700', not_received: 'bg-red-50 text-red-700',
};
const Badge = ({ v }) => (
  <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${TONE[v] || TONE.applied}`}>{String(v).replace('_', ' ')}</span>
);
const Two = ({ a, b }) => (<><div className="font-medium text-gray-900">{a}</div><div className="text-xs text-gray-500">{b}</div></>);

// Per list: columns, status filter options and the row actions that apply to a row.
// act = [action, label, show(row), danger?]
const CONFIG = {
  users: {
    roles: ['client', 'freelancer'], statuses: ['active', 'suspended', 'unverified'], search: 'Search email or name',
    cols: [
      ['User', (r) => <Two a={r.name} b={r.email} />],
      ['Role', (r) => <span className="capitalize">{r.role}</span>],
      ['Status', (r) => <div className="flex gap-1"><Badge v={r.is_active ? 'active' : 'suspended'} />{!r.is_verified && <Badge v="unverified" />}</div>],
      ['Joined', (r) => fdate(r.joined)],
    ],
    acts: [
      ['approve', 'Approve', (r) => !r.is_verified], ['suspend', 'Suspend', (r) => r.is_active, true],
      ['activate', 'Reactivate', (r) => !r.is_active], ['delete', 'Delete', () => true, true],
    ],
  },
  projects: {
    statuses: ['open', 'in_progress', 'completed', 'hidden'], search: 'Search job title or client',
    cols: [
      ['Job', (r) => <Two a={r.title} b={r.client} />],
      ['Budget', (r) => inr(r.budget)],
      ['Bids', (r) => r.bids],
      ['Status', (r) => <Badge v={r.hidden ? 'hidden' : r.status} />],
      ['Posted', (r) => fdate(r.created)],
    ],
    acts: [
      ['hide', 'Hide', (r) => r.status === 'open' && !r.hidden, true], ['restore', 'Restore', (r) => r.hidden],
      ['delete', 'Delete', () => true, true],
    ],
  },
  bids: {
    statuses: ['applied', 'shortlisted', 'hired', 'rejected'], search: 'Search job or freelancer',
    cols: [
      ['Bid', (r) => <Two a={r.project} b={r.freelancer} />],
      ['Amount', (r) => <Two a={inr(r.amount)} b={`${r.days} day(s)`} />],
      ['Match', (r) => (r.score == null ? '—' : `${Math.round(r.score)}%`)],
      ['Status', (r) => <Badge v={r.status} />],
      ['Applied', (r) => fdate(r.applied)],
    ],
    acts: [
      ['reject', 'Reject', (r) => !['hired', 'rejected'].includes(r.status), true],
      ['delete', 'Delete', (r) => r.status !== 'hired', true],
    ],
  },
  payments: {
    statuses: ['submitted', 'received', 'not_received'], search: 'Search UTR, job or client',
    cols: [
      ['Payment', (r) => <Two a={r.project} b={r.client} />],
      ['Amount', (r) => <Two a={inr(r.amount)} b={r.kind} />],
      ['UTR', (r) => <code className="text-xs">{r.utr}</code>],
      ['Status', (r) => <Badge v={r.status} />],
      ['Paid on', (r) => fdate(r.paid_on)],
    ],
    acts: [
      ['mark_received', 'Mark received', (r) => r.status !== 'received'],
      ['mark_not_received', 'Flag not received', (r) => r.status !== 'not_received', true],
    ],
  },
};

export default function ModerationTable({ kind }) {
  const cfg = CONFIG[kind];
  const [f, setF] = useState({ q: '', status: '', role: '', page: 0 });
  const [data, setData] = useState({ count: 0, results: [] });
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const set = (patch) => setF((p) => ({ ...p, page: 0, ...patch }));

  useEffect(() => {
    let stale = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const d = await getList(kind, { q: f.q, status: f.status, role: f.role, offset: f.page * PAGE, limit: PAGE });
        if (!stale) setData(d);
      } catch (e) {
        toast.error(errMsg(e, 'Could not load data'));
      } finally {
        if (!stale) setLoading(false);
      }
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [kind, f, tick]);

  const act = async (row, [action, label, , danger]) => {
    if (danger && !window.confirm(`${label} this record? ${action === 'delete' ? 'This cannot be undone.' : ''}`)) return;
    try {
      await runAction(kind, row.id, action);
      toast.success(`${label} done`);
      setTick((n) => n + 1);
    } catch (e) {
      toast.error(errMsg(e, 'Action failed'));
    }
  };

  const pages = Math.max(Math.ceil(data.count / PAGE), 1);
  const sel = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm capitalize';

  return (
    <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap gap-3 border-b border-gray-200 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
          <input className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm" placeholder={cfg.search}
            value={f.q} onChange={(e) => set({ q: e.target.value })} />
        </div>
        {cfg.roles && (
          <select className={sel} value={f.role} onChange={(e) => set({ role: e.target.value })}>
            <option value="">All roles</option>
            {cfg.roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}
        <select className={sel} value={f.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">All statuses</option>
          {cfg.statuses.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              {cfg.cols.map(([h]) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.results.map((row) => (
              <tr key={row.id} className="hover:bg-gray-50">
                {cfg.cols.map(([h, render]) => <td key={h} className="px-4 py-3 align-top">{render(row)}</td>)}
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-wrap justify-end gap-2">
                    {cfg.acts.filter((a) => a[2](row)).map((a) => (
                      <button key={a[0]} onClick={() => act(row, a)}
                        className={`rounded-md border px-2 py-1 text-xs font-medium ${a[3] ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-indigo-200 text-indigo-600 hover:bg-indigo-50'}`}>
                        {a[1]}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <Loader2 className="mx-auto my-6 animate-spin text-indigo-600" />}
        {!loading && !data.results.length && <p className="p-8 text-center text-sm text-gray-500">No records found.</p>}
      </div>

      <div className="flex items-center justify-between border-t border-gray-200 p-4 text-sm text-gray-600">
        <span>{data.count} record(s)</span>
        <div className="flex items-center gap-2">
          <button disabled={f.page === 0} onClick={() => setF((p) => ({ ...p, page: p.page - 1 }))} className="rounded border px-3 py-1 disabled:opacity-40">Prev</button>
          <span>{f.page + 1} / {pages}</span>
          <button disabled={f.page + 1 >= pages} onClick={() => setF((p) => ({ ...p, page: p.page + 1 }))} className="rounded border px-3 py-1 disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}
