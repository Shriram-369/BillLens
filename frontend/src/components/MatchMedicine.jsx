import React, { useState } from 'react';
import { auditApi } from '../services/api';

export default function MatchMedicine({ name, onSelect }) {
  const [choices, setChoices] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const search = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await auditApi.identifyMedicine(name);
      setChoices(data.data.candidates);
    } catch {
      setError('Search unavailable. You can enter the formulation by hand.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="w-full">
      {choices === null ? (
        <button
          disabled={busy || name.trim().length < 2}
          className="font-semibold text-teal-800 underline"
          type="button"
          onClick={search}
        >
          {busy ? 'Searching…' : 'Find a matching formulation'}
        </button>
      ) : (
        <>
          <p role="status">
            {choices.length
              ? 'Select only if all ingredients, strengths and release type match the label.'
              : 'No candidate found. Check the label or leave this blank.'}
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            {choices.map((x) => (
              <button
                key={x.key}
                type="button"
                className="rounded-lg border border-teal-200 bg-white p-2 text-left hover:border-teal-600"
                onClick={() => {
                  onSelect(x.description);
                  setChoices(null);
                }}
              >
                <b>{x.description}</b>
                <span className="block">
                  {x.matched} · {x.via}
                </span>
              </button>
            ))}
            <button type="button" onClick={() => setChoices(null)}>
              Close
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
