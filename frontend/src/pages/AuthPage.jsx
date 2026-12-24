import React, { useState } from 'react';
import { authApi } from '../services/api';

export default function AuthPage({ onAuth }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const mode = e.nativeEvent.submitter.value;
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(new FormData(e.target));
      onAuth((await authApi[mode](body)).data.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Cannot reach the server.');
    }
    setBusy(false);
  };
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold text-slate-900">Sign in to BillLens</h1>
      <p className="mt-2 text-slate-600">Your audits are private to your account.</p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium">Email
          <input name="email" type="email" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
        </label>
        <label className="block text-sm font-medium">Password (10 characters or more)
          <input name="password" type="password" minLength="10" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
        </label>
        <button value="login" disabled={busy} className="w-full rounded-lg bg-blue-900 px-4 py-2 font-semibold text-white disabled:opacity-50">Sign in</button>
        <button value="register" disabled={busy} className="w-full text-sm text-blue-900 underline">Create an account</button>
      </form>
    </div>
  );
}
