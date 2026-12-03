import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import api from '../../store/api';

let cachedSkills = null;

// Chip input for required skills, with suggestions from the same skill list the AI matcher uses
export default function SkillInput({ value, onChange, max = 15 }) {
  const [text, setText] = useState('');
  const [suggestions, setSuggestions] = useState(cachedSkills || []);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (cachedSkills) return;
    api
      .get('/skills/')
      .then((response) => {
        cachedSkills = response.data;
        setSuggestions(response.data);
      })
      .catch(() => {});
  }, []);

  const chosenKeys = useMemo(() => new Set(value.map((skill) => skill.toLowerCase())), [value]);
  const filtered = useMemo(() => {
    const query = text.trim().toLowerCase();
    if (!query) return [];
    return suggestions
      .filter((skill) => skill.toLowerCase().includes(query) && !chosenKeys.has(skill.toLowerCase()))
      .slice(0, 8);
  }, [text, suggestions, chosenKeys]);

  const addSkill = (skill) => {
    const clean = skill.trim().replace(/,$/, '');
    if (!clean || chosenKeys.has(clean.toLowerCase()) || value.length >= max) {
      setText('');
      return;
    }
    // Use the catalogue spelling when it exists, so "react" becomes "React"
    const known = suggestions.find((item) => item.toLowerCase() === clean.toLowerCase());
    onChange([...value, known || clean]);
    setText('');
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addSkill(filtered[0] && text.trim().length > 1 ? filtered[0] : text);
    } else if (event.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="relative">
      <div className="flex flex-wrap gap-2 p-2 border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 bg-white">
        {value.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold pl-2.5 pr-1 py-1 rounded-full"
          >
            {skill}
            <button
              type="button"
              onClick={() => onChange(value.filter((item) => item !== skill))}
              className="p-0.5 rounded-full hover:bg-blue-100 cursor-pointer"
              aria-label={`Remove ${skill}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          id="required-skills"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={value.length ? 'Add another skill' : 'Type a skill, e.g. React, then press Enter'}
          className="flex-1 min-w-[160px] px-1.5 py-1 text-sm text-gray-900 border-0 focus:outline-none focus:ring-0"
        />
      </div>
      {open && filtered.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg py-1 max-h-56 overflow-y-auto">
          {filtered.map((skill) => (
            <li key={skill}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => addSkill(skill)}
                className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 cursor-pointer"
              >
                {skill}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
