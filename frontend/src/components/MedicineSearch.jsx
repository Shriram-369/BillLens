import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { auditApi } from '../services/api';

const TYPE_BADGE = {
  salt: ['Generic', 'bg-teal-50 text-teal-800'],
  brand: ['Brand', 'bg-slate-100 text-slate-700'],
  alias: ['Alias', 'bg-amber-50 text-amber-800'],
  chemical: ['Chemical', 'bg-indigo-50 text-indigo-700'],
  manufacturer: ['Maker', 'bg-slate-100 text-slate-700'],
};

// Smart search box with typed suggestions as you type (accessible combobox: arrows, Enter, Escape).
export default function MedicineSearch({
  value,
  onChange,
  onPick,
  onPickItem,
  quietSignal,
  placeholder = 'Brand, generic, salt, chemical name, or alias (e.g. Dolo, PCM, Paracetamol 650)...',
  required = false,
}) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);
  const quiet = useRef(false);

  useEffect(() => { quiet.current = true; setOpen(false); }, [quietSignal]);

  useEffect(() => {
    if (value.trim().length < 2) { setItems([]); return undefined; }
    const id = setTimeout(async () => {
      const n = ++seq.current;
      try {
        const r = await auditApi.suggestMedicines(value.trim(), 'smart');
        if (n === seq.current) {
          setItems(r.data.data.suggestions || []);
          setOpen(!quiet.current);
          setActive(-1);
        }
      } catch {
        setItems([]);
      }
    }, 180);
    return () => clearTimeout(id);
  }, [value]);

  const pick = (item) => {
    quiet.current = true;
    setOpen(false);
    onChange(item.value);
    if (onPickItem) onPickItem(item);
    else if (onPick) onPick(item.value);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && open && active >= 0) {
      e.preventDefault();
      pick(items[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        name="q"
        value={value}
        onChange={(e) => { quiet.current = false; onChange(e.target.value); }}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setOpen(false), 160)}
        onFocus={() => items.length && setOpen(true)}
        required={required}
        maxLength="120"
        autoComplete="off"
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-controls="med-suggest"
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `med-opt-${active}` : undefined}
        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
      />
      {open && items.length > 0 && (
        <ul
          id="med-suggest"
          role="listbox"
          className="absolute z-30 mt-1.5 max-h-80 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
        >
          {items.map((s, i) => {
            const [label, badgeCls] = TYPE_BADGE[s.type] || TYPE_BADGE.brand;
            return (
              <li
                key={`${s.type}-${s.value}-${i}`}
                id={`med-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={() => pick(s)}
                className={`cursor-pointer rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-slate-100' : 'hover:bg-slate-50'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{s.label}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeCls}`}>
                    {label}
                  </span>
                </div>
                {s.sub && <span className="mt-0.5 block text-xs text-slate-500">{s.sub}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
