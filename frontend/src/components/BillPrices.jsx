import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Pill, ArrowUpRight, RefreshCw } from 'lucide-react';
import api from '../services/api';
import { formatINR as rupees } from '../utils/formatters';

function Option({ offer, local }) {
  const o = offer;
  const delta = o.difference;
  return (
    <div className="price-option">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-navy-900">
          {local ? o.pharmacy : 'Jan Aushadhi list MRP'}
        </div>
        <p className="text-xs text-slate-600">
          {local ? o.product : o.name} · {o.date}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {local ? (
            <>
              {o.pin} · {o.distanceKm === 0 ? 'Same PIN' : '≈ ' + o.distanceKm + ' km'} ·{' '}
              {o.source === 'feed' ? 'Pharmacy feed' : 'Your quote'} · In stock when recorded
            </>
          ) : (
            'Published pack size · Stock unknown'
          )}
        </p>
      </div>
      <div className="text-sm">
        <b>{rupees(o.cost)}</b>
        <p className="text-xs text-slate-500">
          {o.packs} × {o.packQty} units · {rupees(o.perUnit)}/unit
        </p>
      </div>
      <b className={delta > 0 ? 'text-teal-700' : 'text-slate-600'}>
        {delta === 0 ? 'Same price' : rupees(Math.abs(delta)) + (delta > 0 ? ' less' : ' more')}
      </b>
    </div>
  );
}
export default function BillPrices({ id, pin, setPin }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [input, setInput] = useState(pin),
    [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError('');
    setData(null);
    api
      .get('/audits/' + id + '/medicine-prices', {
        params: { pin: pin || undefined },
        signal: controller.signal,
      })
      .then((r) => setData(r.data.data))
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e.response?.data?.error || 'Price lookup unavailable. You can still review the findings.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [id, pin, revision]);
  return (
    <section className="panel mb-6" id="medicine-prices">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl text-navy-900">
            <Pill className="text-teal-700" size={21} /> Medicine prices
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Compare the billed amount with the cost of enough whole packs.
          </p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPin(input);
            refresh((n) => n + 1);
          }}
        >
          <label className="relative">
            <MapPin size={16} className="absolute left-3 top-3 text-teal-700" />
            <input
              aria-label="Local PIN code"
              className="w-36 rounded-lg border bg-white py-2 pl-9 text-sm"
              placeholder="PIN code"
              value={input}
              inputMode="numeric"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              onChange={(e) => setInput(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button disabled={busy} className="btn-primary text-sm">
            <RefreshCw size={14} /> {input ? 'Find nearby' : 'Refresh'}
          </button>
        </form>
      </div>
      {busy && (
        <p role="status" className="mt-4 text-sm">
          Checking prices…
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-amber-800">
          {error}
        </p>
      )}
      {data?.rows.length === 0 && (
        <p className="mt-4 text-sm">
          No medicine lines on this bill.{' '}
          <Link className="text-teal-700 underline" to={'/audit/' + id + '/review'}>
            Check item categories
          </Link>
        </p>
      )}
      {data?.rows.map((r, i) => (
        <article key={i} className="mt-5 overflow-hidden rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-4">
            <div>
              <h3 className="font-semibold">{r.itemName}</h3>
              {r.description && (
                <p className="text-xs text-slate-600">
                  {r.description} · {r.units} units
                </p>
              )}
            </div>
            <div className="text-sm">
              Billed <b>{rupees(r.total)}</b>
              {r.paidPerUnit != null && ' · ' + rupees(r.paidPerUnit) + '/unit'}
            </div>
            <Link
              target="_blank"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700"
              to={
                r.key
                  ? '/medicines?key=' + encodeURIComponent(r.key) + (pin ? '&pin=' + pin : '')
                  : '/medicines?q=' + encodeURIComponent(r.itemName)
              }
            >
              Medicines <ArrowUpRight size={15} />
            </Link>
          </div>
          {r.reason ? (
            <p className="p-4 text-sm text-slate-600">
              {r.reason}{' '}
              <Link to={'/audit/' + id + '/review'} className="font-semibold text-teal-700 underline">
                Review line
              </Link>
            </p>
          ) : (
            <>
              {r.listed ? (
                <Option offer={r.listed} />
              ) : (
                <p className="p-3 text-sm text-slate-500">No current Jan Aushadhi list match.</p>
              )}
              {r.shops.map((s, j) => (
                <Option offer={s} key={j} local />
              ))}
              {!r.shops.length && (
                <p className="border-t p-3 text-xs text-slate-600">
                  {pin
                    ? 'No lower in-stock quote recorded within 15 km in the past 7 days.'
                    : 'Enter a PIN code to check nearby pharmacy quotes.'}
                </p>
              )}
            </>
          )}
        </article>
      ))}
      {data?.nearby && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-teal-700">
            Nearby Jan Aushadhi Kendras ({data.nearby.kendras.length}) · stock unknown
          </summary>
          {data.nearby.kendras.map((k) => (
            <div key={k.code} className="mt-2 flex justify-between gap-3 border-t pt-2">
              <a
                target="_blank"
                rel="noreferrer"
                className="underline"
                href={
                  'https://www.google.com/maps/search/?api=1&query=' +
                  encodeURIComponent('Jan Aushadhi ' + k.address + ' ' + k.pin)
                }
              >
                {k.address}, {k.district} {k.pin}
              </a>
              <span className="shrink-0">≈ {k.distanceKm} km</span>
            </div>
          ))}
          <p className="mt-2 text-xs">
            Directory dated {data.nearby.asOf}. Distances use PIN centres. Call before visiting.
          </p>
        </details>
      )}
      <p className="mt-4 text-xs text-slate-500">
        These are dated comparisons. Check current stock and price with the shop. Ask your pharmacist or
        prescriber before switching products.
      </p>
    </section>
  );
}
