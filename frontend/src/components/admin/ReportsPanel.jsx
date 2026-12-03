import { useState } from 'react';
import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { downloadReport } from './adminApi';

const REPORTS = [
  { id: 'analytics', title: 'System analytics', desc: 'Users, projects, bids, transaction totals and a 6-month trend.' },
  { id: 'users', title: 'User list', desc: 'Every client and freelancer with role, verification, status and join date.' },
  { id: 'transactions', title: 'Transaction history', desc: 'All UTR payments with project, client, amount, method and status.' },
];

export default function ReportsPanel() {
  const [busy, setBusy] = useState('');

  const get = async (report, fmt) => {
    setBusy(`${report}-${fmt}`);
    try {
      await downloadReport(report, fmt);
    } catch (e) {
      toast.error(e.message || 'Could not generate the report', { duration: 8000 });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {REPORTS.map((r) => (
        <div key={r.id} className="flex flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h3 className="font-semibold text-gray-900">{r.title}</h3>
          <p className="mt-1 flex-1 text-sm text-gray-500">{r.desc}</p>
          <div className="mt-4 flex gap-2">
            {[['pdf', FileText, 'PDF'], ['xlsx', FileSpreadsheet, 'Excel']].map(([fmt, Icon, label]) => (
              <button key={fmt} disabled={!!busy} onClick={() => get(r.id, fmt)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50">
                {busy === `${r.id}-${fmt}` ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
