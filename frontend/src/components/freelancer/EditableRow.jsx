import { useEffect, useRef, useState } from 'react';
import { Pencil, Check, X, Loader2 } from 'lucide-react';

// One WhatsApp-style row: icon, label, value and a pencil to edit it in place
export default function EditableRow({
  icon: Icon,
  label,
  value,
  placeholder,
  emptyText,
  helper,
  maxLength,
  multiline = false,
  inputType = 'text',
  prefix = '',
  onSave,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const startEditing = () => {
    setDraft(value ?? '');
    setError('');
    setEditing(true);
  };

  const cancel = () => {
    setEditing(false);
    setError('');
  };

  const save = async () => {
    if (String(draft) === String(value ?? '')) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setError('');
    const message = await onSave(draft);
    setSaving(false);
    if (message) {
      setError(message);
    } else {
      setEditing(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') cancel();
    if (event.key === 'Enter' && (!multiline || event.ctrlKey)) {
      event.preventDefault();
      save();
    }
  };

  const fieldClass =
    'w-full border-0 border-b-2 border-blue-600 bg-transparent px-0 py-1.5 text-[15px] text-gray-900 focus:outline-none focus:ring-0';

  return (
    <div className="flex gap-4 px-5 sm:px-6 py-4">
      <Icon className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-gray-500">{label}</p>

        {editing ? (
          <div className="mt-1">
            <div className="flex items-start gap-2">
              {multiline ? (
                <textarea
                  ref={inputRef}
                  rows={3}
                  value={draft}
                  maxLength={maxLength}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={placeholder}
                  className={`${fieldClass} resize-none`}
                />
              ) : (
                <input
                  ref={inputRef}
                  type={inputType}
                  min={inputType === 'number' ? '0' : undefined}
                  step={inputType === 'number' ? '1' : undefined}
                  value={draft}
                  maxLength={maxLength}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={placeholder}
                  className={fieldClass}
                />
              )}
              <button
                onClick={save}
                disabled={saving}
                className="p-2 rounded-full text-blue-600 hover:bg-blue-50 cursor-pointer"
                aria-label={`Save ${label}`}
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
              </button>
              <button
                onClick={cancel}
                disabled={saving}
                className="p-2 rounded-full text-gray-400 hover:bg-gray-100 cursor-pointer"
                aria-label="Cancel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex justify-between gap-3 mt-1.5 text-xs">
              <span className={error ? 'text-red-600' : 'text-gray-500'}>{error || helper}</span>
              {maxLength && (
                <span className="text-gray-400 shrink-0">{maxLength - String(draft).length}</span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <p
              className={`text-[15px] mt-0.5 break-words whitespace-pre-line ${
                value ? 'text-gray-900' : 'text-gray-400 italic'
              }`}
            >
              {value ? `${prefix}${value}` : emptyText}
            </p>
            <button
              onClick={startEditing}
              className="p-2 -mt-1.5 -mr-2 rounded-full text-blue-600 hover:bg-blue-50 shrink-0 cursor-pointer"
              aria-label={`Edit ${label}`}
            >
              <Pencil className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
