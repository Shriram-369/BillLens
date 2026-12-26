import React from 'react';
import { auditApi } from '../services/api';
import { formatINR as money } from '../utils/formatters';

function relative(delta, basis) {
  if (delta == null) return 'Comparison unavailable';
  if (delta === 0) return 'Matches ' + basis;
  return money(Math.abs(delta)) + (delta > 0 ? ' above ' : ' below ') + basis;
}

export default function ReviewSummary({ review, id, demo }) {
  if (!review) return null;
  const r = review.reconciliation;
  const pages = (doc, nums) =>
    nums.map((n) => (
      <a
        className="ml-1 text-xs text-teal-700 underline"
        key={n}
        target="_blank"
        rel="noreferrer"
        href={auditApi.documentFileUrl(id, doc) + '#page=' + n}
      >
        p. {n}
      </a>
    ));
  return (
    <section className="panel mb-6" aria-labelledby="totals-heading">
      {demo && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Sample audit · Includes simulated reference prices for demonstration.
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="totals-heading" className="text-lg font-bold text-navy-900">
            Do the charges add up?
          </h2>
          <p className="break-all text-sm text-slate-600">{review.bill}</p>
        </div>
        <strong
          className={
            'rounded-lg px-3 py-2 text-sm ' +
            (r.balanced ? 'bg-teal-50 text-teal-800' : 'bg-amber-50 text-amber-900')
          }
        >
          {r.balanced == null
            ? 'Check missing amounts'
            : r.balanced
              ? 'Balanced within ₹1'
              : relative(r.delta, 'calculated total')}
        </strong>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-5">
        {[
          ['Line subtotal', r.subtotal],
          ['Tax', r.tax],
          ['Discount', r.discount],
          ['Calculated', r.complete ? r.expected : null],
          ['Printed total', r.declared],
        ].map(([name, v]) => (
          <div key={name}>
            <dt className="text-xs text-slate-600">{name}</dt>
            <dd className="mt-1 break-all font-semibold tabular-nums text-navy-900">{money(v)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 space-y-1 text-xs text-slate-600">
        {r.adjustmentsIncluded && (
          <p>Line totals appear to include tax and discount. Confirm this on the original bill.</p>
        )}
        {!review.supportingNotes && <p>No supporting notes were available to check the services against.</p>}
        {review.excluded.length > 0 && (
          <p className="break-words">Kept separate from this total · {review.excluded.join(' · ')}</p>
        )}
      </div>
      {review.comparisons?.length > 0 && (
        <details className="mt-4 border-t pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-teal-800">
            Price references for {review.comparisons.length}{' '}
            {review.comparisons.length === 1 ? 'charge' : 'charges'}
          </summary>
          <p className="my-3 text-xs text-slate-600">
            Differences below are per unit. Check scheme eligibility, taxes and package terms before
            questioning a charge. CGHS rates are benchmarks for this review.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {['Charge', 'Unit', 'Billed', 'Reference', 'Difference'].map((label) => (
                    <th key={label} className="p-2">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {review.comparisons.map((x, i) => (
                  <tr key={i} className="border-t align-top">
                    <td className="p-2">
                      {x.item} {x.page ? pages(review.primaryId, [x.page]) : null}
                    </td>
                    <td className="p-2">{x.unit}</td>
                    <td className="p-2">{money(x.paid)}</td>
                    <td className="max-w-sm p-2">
                      {money(x.limit)} ·{' '}
                      {x.link ? (
                        <a className="text-teal-700 underline" href={x.link} target="_blank" rel="noreferrer">
                          {x.source}
                        </a>
                      ) : (
                        x.source
                      )}
                      <div className="mt-1 text-xs text-slate-600">{x.detail}</div>
                    </td>
                    <td className="p-2">
                      {x.delta > 0 ? '+' : ''}
                      {money(x.delta)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {review.estimates.map((e) => (
        <details key={e.id} className="mt-4 border-t pt-4">
          <summary className="cursor-pointer break-words text-sm font-semibold text-teal-800">
            Estimate vs bill · {e.name} · {relative(e.difference, 'estimate')}
          </summary>
          <p className="my-3 text-sm">
            Estimate {money(e.total)} · Bill {money(r.declared)}. Compare like-for-like services and taxes
            before questioning a change.
          </p>
          {e.readable && e.changes.length > 0 ? (
            <>
              <p className="mb-3 text-xs text-slate-600">
                Rows with identical names are grouped. A dash means the amount or matching row is missing.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      {['Charge', 'Estimate', 'Bill', 'Change'].map((label) => (
                        <th className="px-2 py-2" key={label}>
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {e.changes.map((x) => (
                      <tr key={x.name} className="border-t">
                        <td className="p-2">{x.name}</td>
                        <td className="p-2">
                          {money(x.before)} {pages(e.id, x.estimatePages)}
                        </td>
                        <td className="p-2">
                          {money(x.after)} {pages(review.primaryId, x.billPages)}
                        </td>
                        <td className="p-2">
                          {x.difference > 0 ? '+' : ''}
                          {money(x.difference)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="text-sm">
              {e.readable ? 'No changes found in matched lines.' : 'No itemised estimate could be read.'}
            </p>
          )}
        </details>
      ))}
    </section>
  );
}
