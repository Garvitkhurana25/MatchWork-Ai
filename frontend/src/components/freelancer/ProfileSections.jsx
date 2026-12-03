import { useEffect, useState } from 'react';
import { Briefcase, GraduationCap, Pencil, Plus, Trash2, X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../store/api';
import { apiErrorMessage } from './helpers';

const input =
  'w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500';

export const EDUCATION_LEVELS = [
  { value: '10th', label: '10th (SSC)' },
  { value: '12th', label: '12th (HSC)' },
  { value: 'diploma', label: 'Diploma' },
  { value: 'bachelor', label: 'Bachelor Degree' },
  { value: 'master', label: 'Master Degree' },
];

const monthYear = (date) =>
  date ? new Date(date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'Present';

export function duration(start, end) {
  const from = new Date(start);
  const to = end ? new Date(end) : new Date();
  const months = Math.max(1, (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth() + 1);
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y && `${y} yr${y > 1 ? 's' : ''}`, m && `${m} mo${m > 1 ? 's' : ''}`].filter(Boolean).join(' ');
}

export function ExperienceList({ items, onEdit, onDelete }) {
  return (
    <ul className="divide-y divide-gray-100">
      {items.map((item) => (
        <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
          <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900">{item.designation}</p>
            <p className="text-sm text-gray-700">{item.company_name}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {monthYear(item.start_date)} - {monthYear(item.end_date)}, {duration(item.start_date, item.end_date)}
            </p>
            {item.description && <p className="text-sm text-gray-600 mt-2 whitespace-pre-line">{item.description}</p>}
          </div>
          {onEdit && <RowActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item)} />}
        </li>
      ))}
    </ul>
  );
}

export function EducationList({ items, onEdit, onDelete }) {
  return (
    <ul className="divide-y divide-gray-100">
      {items.map((item) => (
        <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
          <span className="w-10 h-10 rounded-lg bg-green-50 text-green-600 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900">{item.institution}</p>
            <p className="text-sm text-gray-700">
              {item.level_label}
              {item.board_or_degree && `, ${item.board_or_degree}`}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              {item.start_year} - {item.end_year || 'Pursuing'}
              {item.score && `, ${item.score_type === 'cgpa' ? `CGPA ${Number(item.score)}` : `${Number(item.score)}%`}`}
            </p>
          </div>
          {onEdit && <RowActions onEdit={() => onEdit(item)} onDelete={() => onDelete(item)} />}
        </li>
      ))}
    </ul>
  );
}

function RowActions({ onEdit, onDelete }) {
  return (
    <div className="flex gap-1 shrink-0">
      <button onClick={onEdit} className="p-2 rounded-full text-blue-600 hover:bg-blue-50 cursor-pointer" aria-label="Edit">
        <Pencil className="w-4 h-4" />
      </button>
      <button onClick={onDelete} className="p-2 rounded-full text-red-500 hover:bg-red-50 cursor-pointer" aria-label="Delete">
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

const EMPTY = {
  experience: { designation: '', company_name: '', start_date: '', end_date: '', description: '' },
  education: { level: 'bachelor', institution: '', board_or_degree: '', start_year: '', end_year: '', score_type: 'cgpa', score: '' },
};

function EntryModal({ kind, item, onClose, onSaved }) {
  const [form, setForm] = useState(() => {
    const base = { ...EMPTY[kind], ...(item || {}) };
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v ?? '']));
  });
  const [current, setCurrent] = useState(Boolean(item) && !(kind === 'experience' ? item.end_date : item.end_year));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    const url = `/auth/${kind}/`;
    const nullable = ['end_date', 'end_year', 'score'];
    const payload = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, v === '' && nullable.includes(k) ? null : v])
    );
    if (current) payload[kind === 'experience' ? 'end_date' : 'end_year'] = null;
    try {
      const response = item ? await api.patch(`${url}${item.id}/`, payload) : await api.post(url, payload);
      onSaved(response.data);
    } catch (error) {
      const data = error?.response?.data;
      if (data && typeof data === 'object' && !data.detail) {
        setErrors(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, [].concat(v)[0]])));
      } else toast.error(apiErrorMessage(error, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, el) => (
    <label className="block">
      <span className="block text-sm font-medium text-gray-700 mb-1.5">{label}</span>
      {el}
      {errors[key] && <span className="block text-xs text-red-600 mt-1">{errors[key]}</span>}
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        className="relative bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">
            {item ? 'Edit' : 'Add'} {kind === 'experience' ? 'experience' : 'education'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {kind === 'experience' ? (
          <>
            {field('designation', 'Designation', <input className={input} value={form.designation} onChange={set('designation')} placeholder="e.g. Frontend Developer" required />)}
            {field('company_name', 'Company name', <input className={input} value={form.company_name} onChange={set('company_name')} placeholder="e.g. Infosys" required />)}
            <div className="grid grid-cols-2 gap-3">
              {field('start_date', 'Start date', <input type="date" className={input} value={form.start_date} onChange={set('start_date')} required />)}
              {field('end_date', 'End date', <input type="date" className={input} value={current ? '' : form.end_date} onChange={set('end_date')} disabled={current} required={!current} />)}
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={current} onChange={(e) => setCurrent(e.target.checked)} className="w-4 h-4 rounded" />
              I currently work here
            </label>
            {field('description', 'What you did (optional)', <textarea rows={3} className={input} value={form.description} onChange={set('description')} />)}
          </>
        ) : (
          <>
            {field('level', 'Level', (
              <select className={input} value={form.level} onChange={set('level')}>
                {EDUCATION_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            ))}
            {field('institution', 'School / college / university', <input className={input} value={form.institution} onChange={set('institution')} required />)}
            {field('board_or_degree', 'Board or degree', <input className={input} value={form.board_or_degree} onChange={set('board_or_degree')} placeholder="e.g. GSEB, B.Sc. IT, MCA" />)}
            <div className="grid grid-cols-2 gap-3">
              {field('start_year', 'Start year', <input type="number" min="1970" max="2100" className={input} value={form.start_year} onChange={set('start_year')} required />)}
              {field('end_year', 'End year', <input type="number" min="1970" max="2100" className={input} value={current ? '' : form.end_year} onChange={set('end_year')} disabled={current} />)}
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={current} onChange={(e) => setCurrent(e.target.checked)} className="w-4 h-4 rounded" />
              Currently pursuing
            </label>
            <div className="grid grid-cols-2 gap-3">
              {field('score_type', 'Result type', (
                <select className={input} value={form.score_type} onChange={set('score_type')}>
                  <option value="cgpa">CGPA (out of 10)</option>
                  <option value="percentage">Percentage</option>
                </select>
              ))}
              {field('score', form.score_type === 'cgpa' ? 'CGPA' : 'Percentage', <input type="number" step="0.01" min="0" max={form.score_type === 'cgpa' ? 10 : 100} className={input} value={form.score} onChange={set('score')} />)}
            </div>
          </>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2.5 text-sm font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 rounded-lg cursor-pointer">
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

// Editable LinkedIn-style section for the freelancer's own profile page
export function EditableSection({ kind, title }) {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(undefined); // undefined closed, null new, object edit

  useEffect(() => {
    api.get(`/auth/${kind}/`).then((r) => setItems(r.data)).catch(() => setItems([]));
  }, [kind]);

  const saved = (entry) => {
    setItems((prev) => {
      const next = prev.some((i) => i.id === entry.id) ? prev.map((i) => (i.id === entry.id ? entry : i)) : [...prev, entry];
      const key = kind === 'experience' ? 'start_date' : 'start_year';
      return [...next].sort((a, b) => String(b[key]).localeCompare(String(a[key])));
    });
    setEditing(undefined);
    toast.success('Saved');
  };

  const remove = async (item) => {
    if (!window.confirm('Delete this entry?')) return;
    try {
      await api.delete(`/auth/${kind}/${item.id}/`);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not delete.'));
    }
  };

  const List = kind === 'experience' ? ExperienceList : EducationList;

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-gray-900">{title}</h3>
        <button onClick={() => setEditing(null)} className="p-2 rounded-full text-blue-600 hover:bg-blue-50 cursor-pointer" aria-label={`Add ${kind}`}>
          <Plus className="w-5 h-5" />
        </button>
      </div>
      {items === null ? (
        <Loader2 className="w-4 h-4 animate-spin text-gray-400" aria-hidden="true" />
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-500">
          {kind === 'experience' ? 'Add your jobs and internships. They count toward your experience for AI matching.' : 'Add your 10th, 12th, diploma and degrees.'}
        </p>
      ) : (
        <List items={items} onEdit={setEditing} onDelete={remove} />
      )}
      {editing !== undefined && <EntryModal kind={kind} item={editing} onClose={() => setEditing(undefined)} onSaved={saved} />}
    </section>
  );
}
