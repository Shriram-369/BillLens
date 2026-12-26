import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { auditApi } from '../services/api';
import MedicineSearch from '../components/MedicineSearch';

const inr = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const CEILING = {
  at_or_below_ceiling: 'Your price per unit is at or below the NPPA ceiling.',
  cannot_tell_gst: 'Your price is above the NPPA ceiling before GST. The ceiling excludes GST, so this may or may not be within the limit.',
  above_with_max_gst: 'Your price is above the NPPA ceiling even with 5% added for GST, the current rate on medicines. Check it on Pharma Sahi Daam.',
};
const AGE = {
  current: ['Current', 'bg-teal-50 text-teal-800'], ageing: ['Getting old', 'bg-amber-50 text-amber-800'],
  expired: ['Expired', 'bg-rose-50 text-rose-800'], undated: ['No date', 'bg-slate-100 text-slate-600'],
};
function Badge({ f }) {
  const [label, colour] = AGE[f?.status] || AGE.undated;
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${colour}`}>{label}{f?.ageDays != null && `, ${f.ageDays} days`}</span>;
}
const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const field = 'mt-1 w-full rounded-lg border border-slate-300 p-2';
const link = 'font-semibold text-teal-700 underline';

function Table({ head, rows }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500">{head.map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-slate-200 last:border-0">{r.map((c, j) => <td key={j} className="p-2 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function MedicinePage() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [form, setForm] = useState({ paid: '', packQty: '', pin: '' });
  const [candidates, setCandidates] = useState(null);
  const [key, setKey] = useState('');
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [quiet, setQuiet] = useState(0);
  const [quote, setQuote] = useState({ pharmacy: '', channel: 'local', pin: '', packQty: '', price: '', inStock: '', asOf: '' });
  const [maker, setMaker] = useState('');
  const fail = (e) => setError(e.response?.data?.error || 'Request failed. Is the server running?');

  const compare = async (k) => {
    setKey(k); setBusy(true); setError(''); if (k !== key) setMaker('');
    try { setRes((await auditApi.compareMedicine({ key: k, paid: form.paid || undefined, packQty: form.packQty || undefined, pin: form.pin || undefined })).data.data); } catch (e) { fail(e); }
    setBusy(false);
  };
  const find = async (text) => {
    if (text.trim().length < 2) return;
    setQuiet((n) => n + 1); setBusy(true); setError(''); setRes(null); setCandidates(null); setKey('');
    try { setCandidates((await auditApi.identifyMedicine(text.trim())).data.data.candidates); } catch (e) { fail(e); }
    setBusy(false);
  };
  useEffect(() => { if (params.get('q')) find(params.get('q')); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const saveQuote = async (e) => {
    e.preventDefault(); setError('');
    try {
      await auditApi.addQuote({ key, ...quote, pin: quote.pin || undefined, asOf: quote.asOf || undefined, inStock: quote.inStock === '' ? undefined : quote.inStock === 'yes' });
      setQuote({ ...quote, pharmacy: '', price: '' });
      compare(key);
    } catch (err) { fail(err); }
  };
  const removeQuote = async (id) => { try { await auditApi.deleteQuote(id); compare(key); } catch (e) { fail(e); } };
  const quoteRows = (list, withPlace) => list.map((x) => [
    <span>{x.pharmacy}<span className="block text-xs text-slate-500">{x.source === 'feed' ? 'pharmacy feed' : 'recorded by you'}, {String(x.asOf).slice(0, 10)}</span><Badge f={x.freshness} /></span>,
    x.product, `${inr(x.price)} for ${x.packQty}`, inr(x.perUnit),
    ...(withPlace ? [x.distanceKm == null ? '—' : `≈ ${x.distanceKm} km`, x.inStock == null ? 'not stated' : x.inStock ? 'in stock then' : 'out of stock then'] : []),
    x.source === 'user' ? <button type="button" className="underline" onClick={() => removeQuote(x.id)}>Delete</button> : null,
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl text-navy-900">Medicine price check</h1>
      <p className="mt-2 text-slate-600">Am I paying more than necessary? Is there a cheaper equivalent? Where can I get it?</p>
      <form onSubmit={(e) => { e.preventDefault(); find(q); }} className={`mt-6 grid gap-4 sm:grid-cols-4 ${card}`}>
        <div className="text-sm font-medium sm:col-span-4">Brand name, or ingredients with strength and form
          <MedicineSearch value={q} onChange={setQ} onPick={find} quietSignal={quiet} />
        </div>
        <label className="text-sm font-medium">Price you paid, ₹ (optional)<input className={field} type="number" min="0" step="0.01" value={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.value })} /></label>
        <label className="text-sm font-medium">Tablets or capsules for that price<input className={field} type="number" min="1" max="1000" value={form.packQty} onChange={(e) => setForm({ ...form, packQty: e.target.value })} /></label>
        <label className="text-sm font-medium">PIN code (optional)<input className={field} inputMode="numeric" maxLength="6" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, '') })} /></label>
        <button disabled={busy} className="self-end rounded-full bg-navy-900 px-6 py-2.5 font-semibold text-white disabled:opacity-50">{busy ? 'Checking…' : 'Find'}</button>
      </form>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}

      {candidates && (
        <div className={`mt-6 ${card}`}>
          <h2 className="text-lg text-navy-900">Which one is on your prescription or strip?</h2>
          {!candidates.length && <p className="mt-2 text-sm">No exact composition could be identified, so nothing is compared. Type every ingredient with its strength and the form, for example “paracetamol 650mg tablet”. Comparison covers tablets and capsules only.</p>}
          <div className="mt-3 flex flex-col gap-2">
            {candidates.map((c) => (
              <button key={c.key} type="button" aria-pressed={key === c.key} onClick={() => compare(c.key)} className={`rounded-xl border p-3 text-left text-sm ${key === c.key ? 'border-teal-600 bg-teal-50' : 'border-slate-200'}`}>
                <b className="text-slate-900">{c.description}</b><span className="block text-xs text-slate-500">matched {c.matched} ({c.via})</span><span className="block text-xs text-slate-500">Jan Aushadhi price: {c.has.janAushadhi ? 'yes' : 'none found'} · NPPA ceiling: {c.has.ceiling ? 'yes' : 'none found'}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {res && (
        <div className="mt-6 space-y-6">
          <div role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
            {res.substitution.notice}{res.substitution.narrowTherapeuticIndex && <b className="mt-1 block">Small differences between products can matter for this medicine. Do not change brand without your doctor.</b>}
          </div>

          <section className={card}>
            <h2 className="text-xl text-navy-900">1. Am I paying more than necessary?</h2>
            {res.payingMore.paidPerUnit == null ? <p className="mt-2 text-sm text-slate-600">Enter the price you paid and the number of units, then press the medicine again.</p> : (
              <>
                <p className="mt-2 text-sm">You paid {inr(res.payingMore.paidPerUnit)} per unit.{res.payingMore.lowestPerUnit != null && ` Lowest reference found: ${inr(res.payingMore.lowestPerUnit)} (${res.payingMore.lowestSource}).`}</p>
                {res.payingMore.possibleSavingPerPack != null && <p className="mt-1 text-lg font-semibold text-slate-900">Up to {inr(res.payingMore.possibleSavingPerPack)} less for the same quantity.</p>}
                {res.payingMore.lowestPerUnit == null && <p className="mt-1 text-sm">No dated, current price is available, so no saving is calculated.</p>}
                {res.payingMore.vsCeiling && <p className="mt-1 text-sm">{CEILING[res.payingMore.vsCeiling]}</p>}
              </>
            )}
            {res.payingMore.notCounted.map((n) => <p key={n} className="mt-1 text-xs text-slate-500">{n}</p>)}
          </section>

          <section className={card}>
            <h2 className="text-xl text-navy-900">2. Is there a cheaper equivalent?</h2>
            <h3 className="mt-4 font-semibold text-navy-900">Jan Aushadhi (PMBI list of {res.janAushadhi.asOf}) <Badge f={res.janAushadhi.freshness} /></h3>
            {res.janAushadhi.items.length ? <Table head={['Product', 'Pack', 'MRP', 'Per unit']} rows={res.janAushadhi.items.map((j) => [j.name, j.packLabel, j.mrp == null ? 'price not yet set' : inr(j.mrp), inr(j.perUnit)])} /> : <p className="mt-2 text-sm text-slate-600">No matching product could be read from the PMBI list. Some PMBI entries cannot be matched automatically, so you can also ask at a Kendra.</p>}
            <h3 className="mt-6 font-semibold text-navy-900">Brands with the same listed composition{res.brands.total > 0 && ` (${res.brands.total}, cheapest first)`} <Badge /></h3>
            <p className="mt-1 text-sm text-slate-600">Old listing prices with no date. Use this to find names, not to judge today&apos;s price. These are never counted as a saving.{res.payingMore.typicalOldListingPerUnit != null && ` Median old listing: ${inr(res.payingMore.typicalOldListingPerUnit)} per unit.`}</p>
            {res.brands.status !== 'ok' && <p className="mt-2 text-sm text-slate-600">{res.brands.status === 'not_imported' ? 'The brand dataset is not imported. See the README.' : 'The database is unavailable.'}</p>}
            {res.brands.items.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-teal-700">Show brand names</summary>
                <label className="mt-3 block text-sm">Filter by brand or maker<input className={field} value={maker} onChange={(e) => setMaker(e.target.value)} /></label>
                <Table head={['Brand', 'Maker', 'Pack', 'Old listed price', 'Per unit']} rows={res.brands.items.filter((b) => `${b.name} ${b.manufacturer}`.toLowerCase().includes(maker.trim().toLowerCase())).map((b) => [<span>{b.name}{b.compositionMayBeIncomplete && <span className="block text-xs text-amber-800">The dataset lists two ingredients at most: check the strip has no others.</span>}</span>, b.manufacturer, b.packLabel, inr(b.price), inr(b.perUnit)])} />
                {res.brands.total > res.brands.items.length && <p className="mt-1 text-xs text-slate-500">The filter searches the first {res.brands.items.length} of {res.brands.total}.</p>}
              </details>
            )}
          </section>

          <section className={card}>
            <h2 className="text-xl text-navy-900">Government price reference</h2>
            {!res.government.ceilings.length && !res.government.retailPrices.length && <p className="mt-2 text-sm text-slate-600">No entry matched in the loaded lists. That does not mean there is no price limit.</p>}
            {res.government.ceilings.length > 0 && <Table head={['NPPA ceiling (excl. GST)', 'Price', 'Order']} rows={res.government.ceilings.map((c) => [c.name, `${inr(c.price)} / ${c.unit}`, <span>{c.order}, from {c.inForce} <Badge f={c.freshness} /><span className="block text-xs text-slate-500">{c.verified ? `Checked against ${c.verifiedAgainst}` : 'Not yet checked against the gazette'}</span></span>])} />}
            {res.government.retailPrices.length > 0 && <Table head={['Notified retail price (excl. GST)', 'Applies to', 'Price', 'Order']} rows={res.government.retailPrices.map((r) => [r.composition, r.manufacturer, `${inr(r.price)} / ${r.unit}`, <a className={link} href={r.url} target="_blank" rel="noreferrer">{r.order}</a>])} />}
            <p className="mt-2 text-xs text-slate-500">Copied from supplied or published lists. A notified retail price applies only to the named maker. <a className={link} href="https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine" target="_blank" rel="noreferrer">Check on Pharma Sahi Daam</a>.</p>
          </section>

          <section className={card}>
            <h2 className="text-xl text-navy-900">3. Where can I get it for less?</h2>
            <h3 className="mt-4 font-semibold text-navy-900">Online</h3>
            {res.online.quotes.length > 0 && <Table head={['Pharmacy', 'Product', 'Price', 'Per unit', '']} rows={quoteRows(res.online.quotes)} />}
            <p className="mt-2 text-sm text-slate-600">BillLens has no live online prices. Search these sites and compare the composition yourself: {res.online.links.map((l, i) => <span key={l.name}>{i > 0 && ' · '}<a className={link} href={l.url} target="_blank" rel="noreferrer">{l.name}</a></span>)}</p>
            <h3 className="mt-6 font-semibold text-navy-900">Nearby</h3>
            {!res.nearby ? <p className="mt-2 text-sm text-slate-600">Add your PIN code to see Jan Aushadhi Kendras and recorded local prices.</p> : (
              <>
                {res.nearby.quotes.length > 0 && <Table head={['Pharmacy', 'Product', 'Price', 'Per unit', 'Distance', 'Stock', '']} rows={quoteRows(res.nearby.quotes, true)} />}
                {res.nearby.kendras.length ? <Table head={['Jan Aushadhi Kendra', 'PIN', 'Distance']} rows={res.nearby.kendras.map((k) => [`${k.address}, ${k.district}`, k.pin, `≈ ${k.distanceKm} km`])} /> : <p className="mt-2 text-sm text-slate-600">No Kendra found for this PIN code.</p>}
                <p className="mt-2 text-xs text-slate-500">Kendra list of {res.nearby.asOf}. Distances are between PIN code centres. Stock is not known: ask the Kendra before going.</p>
              </>
            )}
            <form onSubmit={saveQuote} className="mt-6 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
              <p className="font-semibold text-slate-900 sm:col-span-3">Got a price quote? Record it (only you can see it)</p>
              <label>Pharmacy or site<input required className={field} value={quote.pharmacy} onChange={(e) => setQuote({ ...quote, pharmacy: e.target.value })} /></label>
              <label>Where<select className={field} value={quote.channel} onChange={(e) => setQuote({ ...quote, channel: e.target.value })}><option value="local">Local shop</option><option value="online">Online</option></select></label>
              <label>Shop PIN code<input className={field} maxLength="6" value={quote.pin} onChange={(e) => setQuote({ ...quote, pin: e.target.value.replace(/\D/g, '') })} /></label>
              <label>Units in pack<input required className={field} type="number" min="1" value={quote.packQty} onChange={(e) => setQuote({ ...quote, packQty: e.target.value })} /></label>
              <label>Price, ₹<input required className={field} type="number" min="0.01" step="0.01" value={quote.price} onChange={(e) => setQuote({ ...quote, price: e.target.value })} /></label>
              <label>In stock?<select className={field} value={quote.inStock} onChange={(e) => setQuote({ ...quote, inStock: e.target.value })}><option value="">Not asked</option><option value="yes">Yes</option><option value="no">No</option></select></label>
              <label>Date you saw it (blank means today)<input className={field} type="date" value={quote.asOf} onChange={(e) => setQuote({ ...quote, asOf: e.target.value })} /></label>
              <button className="w-fit rounded-full bg-navy-900 px-5 py-2 font-semibold text-white">Save quote</button>
            </form>
          </section>
          {res.history.length > 0 && (
            <section className={card}>
              <h2 className="text-xl text-navy-900">Price history</h2>
              <p className="mt-1 text-sm text-slate-600">Each line is one product from one source. A trend needs at least two dates.</p>
              <Table head={['Product and source', 'Per unit, by date', 'Change']} rows={res.history.map((h) => [h.label, h.points.map((p) => `${p.date}: ${inr(p.perUnit)}`).join(' → '), h.changePct == null ? 'One date so far' : `${h.changePct > 0 ? '+' : ''}${h.changePct}%`])} />
            </section>
          )}
          <p className="text-sm text-slate-600">Information only, not medical advice.</p>
        </div>
      )}
    </div>
  );
}
