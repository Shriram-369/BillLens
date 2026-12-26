import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { auditApi } from '../services/api';
import { formatINR } from '../utils/formatters';

export default function ProfilePage({ user, dark, onToggleTheme }) {
  const [audits, setAudits] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    auditApi
      .list()
      .then((r) => setAudits(r.data.data))
      .catch(() => setError('Could not load your audits.'));
  }, []);
  const remove = async (a) => {
    if (!window.confirm('Delete this audit and its uploaded files? This cannot be undone.')) return;
    try {
      const response = await auditApi.remove(a._id);
      if (response.data.remoteFilesNotDeleted)
        setError('Some remote files could not be removed. Contact the service operator.');
      setAudits(audits.filter((x) => x._id !== a._id));
    } catch {
      setError('Could not delete that audit.');
    }
  };
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-navy-900">Profile</h1>
      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm text-slate-500">Signed in as</p>
        <p className="font-semibold text-slate-900">{user.email}</p>
        <button
          onClick={onToggleTheme}
          className="mt-3 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        >
          Theme: {dark ? 'Dark' : 'Light'} (switch)
        </button>
        <p className="mt-3 text-xs text-slate-500">
          Your audits are private to this account. Deleting one removes its findings and uploaded files.
        </p>
      </section>
      <h2 className="mt-8 text-lg font-bold text-navy-900">My audits</h2>
      {error && (
        <p role="alert" className="mt-2 text-red-700">
          {error}
        </p>
      )}
      {audits && !audits.length && (
        <p className="mt-2 text-slate-600">
          No audits yet.{' '}
          <Link className="underline" to="/analyze">
            Analyze a bill
          </Link>
          .
        </p>
      )}
      <ul className="mt-3 space-y-3">
        {(audits || []).map((a) => (
          <li
            key={a._id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div>
              <p className="font-semibold text-slate-900">{a.hospitalName || 'Unnamed hospital'}</p>
              <p className="text-sm text-slate-600">
                {new Date(a.createdAt).toLocaleDateString()} · {a.status} ·{' '}
                {a.totalAmount != null ? formatINR(a.totalAmount) : 'total not set'}
              </p>
            </div>
            <div className="flex gap-3 text-sm">
              <Link
                className="font-semibold text-teal-700 underline"
                to={`/audit/${a._id}/${a.status === 'analyzed' || a.status === 'completed' ? 'results' : 'review'}`}
              >
                Open
              </Link>
              <button className="text-red-700 underline" onClick={() => remove(a)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
