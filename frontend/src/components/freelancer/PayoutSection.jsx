import { useEffect, useState } from 'react';
import { Landmark, Loader2, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import { apiErrorMessage } from './helpers';

const input = 'w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500';
const EMPTY = { account_holder_name: '', account_number: '', ifsc_code: '', branch_name: '' };

// Bank account the hired client pays into. Shown in full only to a client who has hired you.
export default function PayoutSection() {
  const [saved, setSaved] = useState(undefined);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/auth/payout/').then((r) => {
      setSaved(r.data.exists ? r.data : null);
      if (!r.data.exists) setForm(EMPTY);
    }).catch(() => setSaved(null));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const response = await api.put('/auth/payout/', form);
      setSaved(response.data);
      setForm(null);
      toast.success('Payout details saved');
    } catch (error) {
      const data = error?.response?.data;
      if (data && typeof data === 'object' && !data.detail) {
        setErrors(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, [].concat(v)[0]])));
      } else toast.error(apiErrorMessage(error, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, extra = {}) => (
    <label>
      <span className="block text-xs font-medium text-gray-600 mb-1">{label}</span>
      <input className={input} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} {...extra} />
      {errors[key] && <span className="text-xs text-red-600">{errors[key]}</span>}
    </label>
  );

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
      <h3 className="flex items-center gap-2 font-bold text-gray-900">
        <Landmark className="w-5 h-5 text-green-600" aria-hidden="true" /> Payout details
      </h3>
      <p className="flex items-center gap-1.5 text-sm text-gray-500 mt-1 mb-4">
        <Lock className="w-3.5 h-3.5" aria-hidden="true" /> Only a client who has hired you sees the full account number.
      </p>
      {saved === undefined ? (
        <Loader2 className="w-4 h-4 animate-spin text-gray-400" aria-hidden="true" />
      ) : form ? (
        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3" noValidate>
          {field('account_holder_name', 'Account holder name', { placeholder: 'As on your passbook' })}
          {field('account_number', 'Account number', { inputMode: 'numeric', placeholder: '9 to 18 digits', autoComplete: 'off' })}
          {field('ifsc_code', 'IFSC code', { placeholder: 'SBIN0001234', maxLength: 11, className: `${input} uppercase` })}
          {field('branch_name', 'Branch', { placeholder: 'e.g. Navrangpura, Ahmedabad' })}
          <div className="sm:col-span-2 flex gap-3 justify-end">
            {saved && <button type="button" onClick={() => setForm(null)} className="px-4 py-2.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg cursor-pointer">Cancel</button>}
            <button type="submit" disabled={saving} className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg cursor-pointer">
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Save payout details
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-semibold text-gray-900">{saved.account_holder_name}</p>
            <p className="text-gray-600 font-mono">{saved.masked_account_number}, {saved.ifsc_code}</p>
            <p className="text-gray-500 text-xs">{saved.branch_name}</p>
          </div>
          <button onClick={() => setForm({ ...EMPTY, account_holder_name: saved.account_holder_name, ifsc_code: saved.ifsc_code, branch_name: saved.branch_name })} className="text-sm font-semibold text-blue-600 hover:underline cursor-pointer">
            Change
          </button>
        </div>
      )}
    </section>
  );
}
