import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Copy, Landmark, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../store/api';
import { apiErrorMessage, formatINR, fullDate } from './freelancer/helpers';

const input =
  'w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500';

const PAYMENT_STYLE = {
  submitted: 'bg-amber-50 text-amber-700 border-amber-200',
  received: 'bg-green-50 text-green-700 border-green-200',
  not_received: 'bg-red-50 text-red-700 border-red-200',
};

const copy = (text) => navigator.clipboard?.writeText(text).then(() => toast.success('Copied'));

function Tile({ label, value, tone = 'text-gray-900' }) {
  return (
    <div className="bg-gray-50 rounded-lg p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-lg font-extrabold mt-0.5 ${tone}`}>{formatINR(value).replace('Budget not set', '₹0')}</p>
    </div>
  );
}

function BankDetails({ bank }) {
  const rows = [
    ['Account holder', bank.account_holder_name],
    ['Account number', bank.account_number],
    ['IFSC', bank.ifsc_code],
    ['Branch', bank.branch_name],
  ];
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-2 bg-gray-50 rounded-lg px-3 py-2">
          <div className="min-w-0">
            <dt className="text-xs text-gray-500">{label}</dt>
            <dd className="font-semibold text-gray-900 font-mono truncate">{value}</dd>
          </div>
          <button onClick={() => copy(value)} className="p-1.5 text-gray-400 hover:text-gray-700 cursor-pointer" aria-label={`Copy ${label}`}>
            <Copy className="w-4 h-4" />
          </button>
        </div>
      ))}
    </dl>
  );
}

function PaymentForm({ projectId, state, onSaved }) {
  const { advance, money } = state;
  const [advanceChoice, setAdvanceChoice] = useState(true);
  // Advance is only possible as the first payment, so this switches off by itself afterwards
  const isAdvance = advance.available && advanceChoice;
  const setIsAdvance = setAdvanceChoice;
  const [form, setForm] = useState({ amount: '', utr_number: '', paid_on: new Date().toISOString().slice(0, 10), method: 'upi', client_note: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const maxAmount = isAdvance ? Math.min(Number(advance.max_amount), Number(money.balance)) : Number(money.balance);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      await api.post(`/projects/${projectId}/payments/`, { ...form, kind: isAdvance ? 'advance' : undefined });
      toast.success('Payment recorded. The freelancer will confirm it.');
      setForm((f) => ({ ...f, amount: '', utr_number: '', client_note: '' }));
      onSaved();
    } catch (error) {
      const data = error?.response?.data;
      if (data && typeof data === 'object' && !data.detail) {
        setErrors(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, [].concat(v)[0]])));
      } else toast.error(apiErrorMessage(error, 'Could not record the payment.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      {advance.available && (
        <div className="flex flex-wrap gap-2">
          {[[true, 'Advance payment'], [false, 'Full / part payment']].map(([value, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setIsAdvance(value)}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold border cursor-pointer ${isAdvance === value ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {isAdvance && (
        <p className="text-xs text-gray-600 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
          Optional advance up to <strong>{formatINR(advance.max_amount)}</strong> ({advance.max_percent}% of the agreed amount).
          Reason: {advance.reason}.
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label>
          <span className="block text-xs font-medium text-gray-600 mb-1">Amount paid (₹)</span>
          <input type="number" min="1" max={maxAmount} className={input} value={form.amount} onChange={set('amount')} placeholder={`Up to ${maxAmount}`} />
          {errors.amount && <span className="text-xs text-red-600">{errors.amount}</span>}
        </label>
        <label>
          <span className="block text-xs font-medium text-gray-600 mb-1">UTR / transaction reference</span>
          <input className={`${input} font-mono uppercase`} value={form.utr_number} onChange={set('utr_number')} placeholder="e.g. 412345678901" maxLength={26} />
          {errors.utr_number && <span className="text-xs text-red-600">{errors.utr_number}</span>}
        </label>
        <label>
          <span className="block text-xs font-medium text-gray-600 mb-1">Paid on</span>
          <input type="date" className={input} value={form.paid_on} onChange={set('paid_on')} max={new Date().toISOString().slice(0, 10)} />
          {errors.paid_on && <span className="text-xs text-red-600">{errors.paid_on}</span>}
        </label>
        <label>
          <span className="block text-xs font-medium text-gray-600 mb-1">Method</span>
          <select className={input} value={form.method} onChange={set('method')}>
            <option value="upi">UPI</option>
            <option value="imps">IMPS</option>
            <option value="neft">NEFT</option>
            <option value="rtgs">RTGS</option>
            <option value="bank_transfer">Other bank transfer</option>
          </select>
        </label>
      </div>
      <input className={input} value={form.client_note} onChange={set('client_note')} placeholder="Note for the freelancer (optional)" maxLength={300} />
      <button type="submit" disabled={saving} className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg cursor-pointer">
        {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
        Submit payment details
      </button>
    </form>
  );
}

function PaymentRow({ payment, canVerify, onVerified }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const verify = async (received) => {
    setBusy(true);
    try {
      await api.post(`/payments/${payment.id}/verify/`, { received, note });
      toast.success(received ? 'Marked as received' : 'Client has been told it was not received');
      onVerified();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not update this payment.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900">
            {formatINR(payment.amount)} <span className="text-xs font-medium text-gray-500">{payment.kind_label}</span>
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            UTR <span className="font-mono text-gray-800">{payment.utr_number}</span>
            <button onClick={() => copy(payment.utr_number)} className="ml-1 align-middle text-gray-400 hover:text-gray-700 cursor-pointer" aria-label="Copy UTR">
              <Copy className="w-3 h-3 inline" />
            </button>
            , {payment.method.toUpperCase().replace('_', ' ')}, paid {new Date(payment.paid_on).toLocaleDateString('en-IN')}
          </p>
          {payment.client_note && <p className="text-xs text-gray-600 mt-1">Client: {payment.client_note}</p>}
          {payment.freelancer_note && <p className="text-xs text-gray-600 mt-1">Freelancer: {payment.freelancer_note}</p>}
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${PAYMENT_STYLE[payment.status]}`} title={payment.verified_at ? fullDate(payment.verified_at) : undefined}>
          {payment.status_label}
        </span>
      </div>
      {canVerify && payment.status === 'submitted' && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {rejecting ? (
            <>
              <input className={`${input} flex-1 min-w-[200px]`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What do you see in your bank statement?" />
              <button onClick={() => verify(false)} disabled={busy || !note.trim()} className="px-3 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:bg-red-300 rounded-lg cursor-pointer">Send</button>
              <button onClick={() => setRejecting(false)} className="px-3 py-2 text-sm text-gray-600 cursor-pointer">Cancel</button>
            </>
          ) : (
            <>
              <button onClick={() => verify(true)} disabled={busy} className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg cursor-pointer">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Received
              </button>
              <button onClick={() => setRejecting(true)} className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-red-700 border border-red-300 hover:bg-red-50 rounded-lg cursor-pointer">
                <XCircle className="w-4 h-4" aria-hidden="true" /> Not received
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

// Escrow-style payment and mutual completion for one project (client and hired freelancer)
export default function EscrowPanel({ projectId, onStatusChange }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [approving, setApproving] = useState(false);
  // Keep the latest callback without making it a dependency (an inline function would reload in a loop)
  const statusRef = useRef(onStatusChange);
  statusRef.current = onStatusChange;

  const load = useCallback(async () => {
    try {
      const response = await api.get(`/projects/${projectId}/escrow/`);
      setState(response.data);
      setError('');
      statusRef.current?.(response.data.project_status);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load payment details.'));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const approve = async () => {
    if (!window.confirm('Approve this project as completed? It closes when both of you have approved.')) return;
    setApproving(true);
    try {
      const response = await api.post(`/projects/${projectId}/approve-completion/`);
      setState(response.data);
      statusRef.current?.(response.data.project_status);
      toast.success(response.data.project_status === 'completed' ? 'Project completed' : 'Your approval is recorded');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not approve.'));
    } finally {
      setApproving(false);
    }
  };

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!state) return <Loader2 className="w-5 h-5 animate-spin text-gray-400" aria-hidden="true" />;

  const { role, money, approvals, bank_details: bank } = state;
  const isClient = role === 'client';
  const paidPercent = Math.min(100, Math.round((Number(money.received) / Number(money.agreed)) * 100) || 0);
  const completed = state.project_status === 'completed';

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="flex items-center gap-2 font-bold text-gray-900">
            <ShieldCheck className="w-5 h-5 text-green-600" aria-hidden="true" /> Payment & completion
          </h3>
          <span className="text-xs text-gray-500">{paidPercent}% confirmed</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Tile label="Agreed amount" value={money.agreed} />
          <Tile label="Confirmed received" value={money.received} tone="text-green-700" />
          <Tile label="Awaiting confirmation" value={money.pending} tone="text-amber-600" />
          <Tile label="Balance to pay" value={money.balance} tone="text-blue-700" />
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden mt-3">
          <div className="h-full bg-green-600 rounded-full transition-all" style={{ width: `${paidPercent}%` }} />
        </div>
      </div>

      {isClient && (
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-800 mb-2">
            <Landmark className="w-4 h-4" aria-hidden="true" /> {state.freelancer_name}'s bank account
          </h4>
          {bank ? <BankDetails bank={bank} /> : (
            <p className="text-sm text-gray-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {state.freelancer_name} has not added bank details yet. You can pay once they add them.
            </p>
          )}
        </div>
      )}
      {!isClient && !bank && (
        <p className="text-sm text-gray-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Add your bank details so {state.client_name} can pay you.{' '}
          <Link to="/freelancer-profile" className="font-semibold text-blue-700 hover:underline">Add payout details</Link>
        </p>
      )}

      {isClient && !completed && bank && Number(money.balance) > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-800 mb-2">Paid the freelancer? Record it here</h4>
          <PaymentForm projectId={projectId} state={state} onSaved={load} />
        </div>
      )}

      <div>
        <h4 className="text-sm font-semibold text-gray-800">Payments</h4>
        {state.payments.length ? (
          <ul className="divide-y divide-gray-100">
            {state.payments.map((p) => <PaymentRow key={p.id} payment={p} canVerify={!isClient} onVerified={load} />)}
          </ul>
        ) : (
          <p className="text-sm text-gray-500 mt-1">
            {isClient ? 'No payments recorded yet.' : `No payments yet. When ${state.client_name} pays, check the UTR against your bank statement here.`}
          </p>
        )}
      </div>

      <div className="border-t border-gray-100 pt-5">
        <h4 className="text-sm font-semibold text-gray-800 mb-3">Project closes when both approve</h4>
        <div className="flex flex-wrap gap-4 text-sm">
          {[['Client', approvals.client], ['Freelancer', approvals.freelancer]].map(([who, at]) => (
            <span key={who} className={`flex items-center gap-1.5 ${at ? 'text-green-700' : 'text-gray-500'}`} title={at ? fullDate(at) : undefined}>
              {at ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : <Circle className="w-4 h-4" aria-hidden="true" />}
              {who} {at ? 'approved' : 'not yet'}
            </span>
          ))}
        </div>
        {(approvals.can_client_approve || approvals.can_freelancer_approve) && (
          <button onClick={approve} disabled={approving} className="mt-4 flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg cursor-pointer">
            {approving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
            {isClient ? 'Approve work as completed' : 'Confirm payment received & complete'}
          </button>
        )}
        {!isClient && !approvals.freelancer && !approvals.can_freelancer_approve && !completed && (
          <p className="text-xs text-gray-500 mt-3">You can approve once the full agreed amount is confirmed as received.</p>
        )}
        {completed && <p className="text-sm font-semibold text-green-700 mt-3">Project completed. You can now rate each other.</p>}
      </div>
    </div>
  );
}
