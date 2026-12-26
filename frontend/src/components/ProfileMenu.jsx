import React from 'react';
import { UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ProfileMenu({ user, dark, onToggleTheme, onSignOut }) {
  const item = 'block w-full rounded px-2 py-1.5 text-left hover:bg-slate-100';
  return (
    <details className="relative">
      <summary
        aria-label="Account menu"
        className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full bg-teal-700 font-semibold uppercase text-white"
      >
        {user ? user.email[0] : <UserRound size={17} />}
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 text-sm font-normal text-slate-700 shadow-lg">
        {user ? (
          <>
            <p className="truncate px-2 py-1.5 font-medium text-slate-900">{user.email}</p>
            <Link to="/profile" className={item}>
              Profile and my audits
            </Link>
          </>
        ) : (
          <Link to="/analyze" className={item}>
            Sign in
          </Link>
        )}
        <button onClick={onToggleTheme} className={item}>
          {dark ? 'Switch to light mode' : 'Switch to dark mode'}
        </button>
        {user && (
          <button onClick={onSignOut} className={item}>
            Sign out
          </button>
        )}
      </div>
    </details>
  );
}
