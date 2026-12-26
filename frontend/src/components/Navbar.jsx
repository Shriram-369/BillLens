import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

import ProfileMenu from './ProfileMenu';

export default function Navbar({ user, dark, onToggleTheme, onSignOut }) {
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-2 py-3.5 sm:px-6">
        <Link className="flex items-center gap-1.5" to="/">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-teal-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-navy-900">BillLens</span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-5 text-xs sm:text-sm font-medium text-slate-600">
          <a href="/#how-it-works" className="hidden hover:text-navy-900 lg:inline">
            How It Works
          </a>
          <a href="/#privacy" className="hidden hover:text-navy-900 lg:inline">
            Privacy
          </a>
          <Link
            to="/medicines"
            className={pathname === '/medicines' ? 'font-bold text-teal-700' : 'hover:text-navy-900'}
          >
            <span className="hidden md:inline">Medicine Intelligence</span>
            <span className="md:hidden">Medicines</span>
          </Link>
          <Link
            to="/analyze"
            className={`rounded-lg px-2 sm:px-4 py-2 font-semibold text-white transition ${
              pathname === '/analyze' ? 'bg-teal-700' : 'bg-navy-900 hover:bg-navy-700'
            }`}
          >
            Analyze<span className="hidden sm:inline"> your bill</span>
          </Link>
          <ProfileMenu
            key={pathname}
            user={user}
            dark={dark}
            onToggleTheme={onToggleTheme}
            onSignOut={onSignOut}
          />
        </nav>
      </div>
    </header>
  );
}
