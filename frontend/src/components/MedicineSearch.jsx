import React, { useEffect, useRef, useState } from 'react';
import { auditApi } from '../services/api';

// Search box with suggestions as you type (accessible combobox: arrows, Enter, Escape).
export default function MedicineSearch({ value, onChange, onPick, quietSignal }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);
  const quiet = useRef(false); // true after a search was submitted, until the user types again
  useEffect(() => { quiet.current = true; setOpen(false); }, [quietSignal]);
  useEffect(() => {
    if (value.trim().length < 2) { setItems([]); return undefined; }
    const id = setTimeout(async () => {
      const n = ++seq.current;
      try { const r = await auditApi.suggestMedicines(value.trim()); if (n === seq.current) { setItems(r.data.data.suggestions); setOpen(!quiet.current); setActive(-1); } } catch { setItems([]); }
    }, 200);
    return () => clearTimeout(id);
  }, [value]);
  const pick = (v) => { quiet.current = true; setOpen(false); onChange(v); onPick(v); };
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && open && active >= 0) { e.preventDefault(); pick(items[active].value); }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div className="relative">
      <input name="q" value={value} onChange={(e) => { quiet.current = false; onChange(e.target.value); }} onKeyDown={key} onBlur={() => setTimeout(() => setOpen(false), 150)} onFocus={() => items.length && setOpen(true)}
        required minLength="2" maxLength="80" autoComplete="off" placeholder="Start typing: dolo, pcm, amox, paracetamol 650" role="combobox" aria-expanded={open} aria-controls="med-suggest" aria-autocomplete="list" aria-activedescendant={active >= 0 ? `med-opt-${active}` : undefined}
        className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
      {open && items.length > 0 && (
        <ul id="med-suggest" role="listbox" className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          {items.map((s, i) => (
            <li key={`${s.type}-${s.value}-${i}`} id={`med-opt-${i}`} role="option" aria-selected={i === active} onMouseDown={() => pick(s.value)}
              className={`cursor-pointer rounded-lg px-3 py-2 ${i === active ? 'bg-slate-100' : ''}`}>
              <span className="font-medium text-slate-900">{s.label}</span>
              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{s.type === 'salt' ? 'Generic' : 'Brand'}</span>
              <span className="block text-xs text-slate-500">{s.sub}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
