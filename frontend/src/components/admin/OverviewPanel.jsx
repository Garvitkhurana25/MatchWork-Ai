import { useEffect, useState } from 'react';
import { Briefcase, CheckCircle2, IndianRupee, Loader2, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { errMsg, getStats, inr } from './adminApi';

function Card({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className={`mb-3 inline-flex rounded-lg p-2 ${tone}`}>
        <Icon size={20} />
      </div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{sub}</p>
    </div>
  );
}

function Bars({ title, data, field, format, color }) {
  const max = Math.max(...data.map((d) => d[field]), 1);
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-semibold text-gray-700">{title}</h3>
      <div className="flex h-40 items-end gap-3">
        {data.map((d) => (
          <div key={d.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] text-gray-500">{format(d[field])}</span>
            <div className={`w-full rounded-t ${color}`} style={{ height: `${(d[field] / max) * 100}%`, minHeight: 2 }} />
            <span className="text-[10px] text-gray-400">{d.month.split(' ')[0]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OverviewPanel() {
  const [s, setS] = useState(null);

  useEffect(() => {
    getStats().then(setS).catch((e) => toast.error(errMsg(e, 'Could not load analytics')));
  }, []);

  if (!s) return <Loader2 className="mx-auto mt-16 animate-spin text-indigo-600" />;
  const { users: u, projects: p, transactions: t } = s;
  const clientPct = u.total ? Math.round((u.clients / u.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card icon={Users} tone="bg-indigo-50 text-indigo-600" label="Total users" value={u.total}
          sub={`${u.clients} clients · ${u.freelancers} freelancers`} />
        <Card icon={Briefcase} tone="bg-amber-50 text-amber-600" label="Active projects" value={p.active}
          sub={`${p.open} open · ${p.in_progress} in progress`} />
        <Card icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" label="Completed projects" value={p.completed}
          sub={`of ${p.total} total`} />
        <Card icon={IndianRupee} tone="bg-sky-50 text-sky-600" label="Transaction volume" value={inr(t.volume)}
          sub={`${inr(t.pending)} awaiting confirmation`} />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-2 flex justify-between text-sm text-gray-600">
          <span>Clients {clientPct}%</span>
          <span>Freelancers {100 - clientPct}%</span>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-emerald-400">
          <div className="bg-indigo-500" style={{ width: `${clientPct}%` }} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          {[['Suspended users', u.suspended], ['Unverified users', u.unverified], ['Hidden jobs', p.hidden],
            ['Total bids', s.bids.total], ['Disputed payments', t.disputed]].map(([k, v]) => (
            <div key={k}><p className="text-gray-500">{k}</p><p className="font-semibold text-gray-900">{v}</p></div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bars title="New users (last 6 months)" data={s.monthly} field="signups" format={String} color="bg-indigo-500" />
        <Bars title="Confirmed volume (last 6 months)" data={s.monthly} field="volume" format={inr} color="bg-emerald-500" />
      </div>
    </div>
  );
}
