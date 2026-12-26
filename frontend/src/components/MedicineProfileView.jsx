import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldAlert,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Info,
  Pill,
  FileText,
  Scale,
  IndianRupee,
} from 'lucide-react';
import { auditApi } from '../services/api';

const inr = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const CEILING_VERDICT = {
  at_or_below_ceiling: 'Your price per unit is at or below the NPPA ceiling.',
  cannot_tell_gst:
    'Your price is above the NPPA ceiling before GST. The ceiling excludes GST, so this may or may not be within the limit.',
  above_with_max_gst:
    'Your price is above the NPPA ceiling with the estimated GST allowance. Verify on Pharma Sahi Daam.',
};
const AGE = {
  current: ['Current', 'bg-teal-50 text-teal-800'],
  ageing: ['Getting old', 'bg-amber-50 text-amber-800'],
  expired: ['Expired', 'bg-rose-50 text-rose-800'],
  undated: ['No date', 'bg-slate-100 text-slate-600'],
};
const VERIFY_BADGE = {
  verified: ['Verified', 'bg-teal-50 text-teal-800'],
  partial: ['Partial', 'bg-amber-50 text-amber-800'],
  not_found: ['Not found', 'bg-slate-100 text-slate-600'],
};

function AgeBadge({ f }) {
  const [label, colour] = AGE[f?.status] || AGE.undated;
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${colour}`}
    >
      {label}
      {f?.ageDays != null && `, ${f.ageDays}d`}
    </span>
  );
}

function Table({ head, rows }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
            {head.map((h) => (
              <th key={h} className="p-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-200 last:border-0">
              {r.map((cell, j) => (
                <td key={j} className="p-2 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const field = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900';
const linkCls = 'font-semibold text-teal-700 underline';
const rangeText = (r) => (r ? (r.min === r.max ? inr(r.min) : `${inr(r.min)} – ${inr(r.max)}`) : '—');

export default function MedicineProfileView({
  profile,
  form,
  setForm,
  busy,
  onRefresh,
  onSwitchKey,
  onBack,
  onError,
}) {
  const [quote, setQuote] = useState({
    pharmacy: '',
    channel: 'local',
    pin: '',
    packQty: '',
    price: '',
    inStock: '',
    asOf: '',
  });
  const [maker, setMaker] = useState('');
  const [savingQuote, setSavingQuote] = useState(false);

  const {
    identity,
    composition,
    medicalInfo,
    regulatory,
    priceSummary,
    priceIntelligence: res,
    substitution,
    dataSources,
  } = profile;

  const saveQuote = async (e) => {
    e.preventDefault();
    onError('');
    setSavingQuote(true);
    try {
      await auditApi.addQuote({
        key: profile.key,
        ...quote,
        pin: quote.pin || undefined,
        asOf: quote.asOf || undefined,
        inStock: quote.inStock === '' ? undefined : quote.inStock === 'yes',
      });
      setQuote({ ...quote, pharmacy: '', price: '' });
      onRefresh();
    } catch (err) {
      onError(err.response?.data?.error || 'Could not save quote.');
    }
    setSavingQuote(false);
  };

  const removeQuote = async (id) => {
    try {
      await auditApi.deleteQuote(id);
      onRefresh();
    } catch (err) {
      onError(err.response?.data?.error || 'Could not delete quote.');
    }
  };

  const quoteRows = (list, withPlace) =>
    list.map((x) => [
      <span>
        {x.pharmacy}
        <span className="block text-xs text-slate-500">
          {x.source === 'feed' ? 'pharmacy feed' : 'recorded by you'}, {String(x.asOf).slice(0, 10)}
        </span>
        <AgeBadge f={x.freshness} />
      </span>,
      x.product,
      `${inr(x.price)} for ${x.packQty}`,
      inr(x.perUnit),
      ...(withPlace
        ? [
            x.distanceKm == null ? '—' : `≈ ${x.distanceKm} km`,
            x.inStock == null ? 'not stated' : x.inStock ? 'in stock then' : 'out of stock then',
          ]
        : []),
      x.source === 'user' ? (
        <button type="button" className="text-xs underline" onClick={() => removeQuote(x.id)}>
          Delete
        </button>
      ) : null,
    ]);

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Medicine Intelligence search
      </button>

      {/* Profile Header */}
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                Medicine profile
              </span>
              {identity.category && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {identity.category}
                </span>
              )}
              {medicalInfo.hasMedicalInfo ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Educational summary loaded
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  <Info className="h-3.5 w-3.5" /> Catalog entry only
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-3xl text-navy-900">{profile.product?.title || identity.title}</h2>
            {profile.product && (
              <p className="mt-1 text-sm">
                {[identity.title, profile.product.manufacturer, profile.product.pack]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            <p className="mt-1 text-sm font-medium text-slate-700">
              {composition.ingredients.map((i) => `${i.name} ${i.displayStrength}`).join(' + ')}
            </p>
            <p className="mt-1 text-xs capitalize text-slate-500">
              {identity.dosageForm} · {identity.route} ·{' '}
              {identity.releaseType === 'standard' ? 'Standard release' : `${identity.releaseType}-release`}
              {identity.variant ? ` · ${identity.variant}` : ''}
              {identity.manufacturers?.length ? ` · ${identity.manufacturers.slice(0, 3).join(', ')}` : ''}
            </p>
            {identity.chemicalName && (
              <p className="mt-2 text-xs text-slate-500">
                <strong className="text-slate-700">Chemical name:</strong> {identity.chemicalName}
              </p>
            )}
            {identity.aliases?.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">
                <strong className="text-slate-700">Also searched as:</strong> {identity.aliases.join(', ')}
              </p>
            )}
          </div>
        </div>

        {/* Section Jump Links */}
        <nav
          aria-label="Medicine profile sections"
          className="mt-5 flex flex-wrap gap-2 border-t border-slate-200 pt-4 text-xs font-semibold"
        >
          {[
            ['#uses', 'Uses'],
            ['#composition', 'Composition'],
            ['#prices', 'Price Intelligence'],
            ['#regulatory', 'Regulatory (CDSCO / FDA)'],
            ['#safety', 'Safety & Details'],
            ['#similar', 'Similar Products'],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              {label}
            </a>
          ))}
        </nav>

        {substitution.narrowTherapeuticIndex && (
          <div
            role="note"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Narrow therapeutic index medicine:</strong> small differences between products can
              matter clinically. Do NOT switch brands without consulting your doctor.
            </span>
          </div>
        )}
      </section>

      {/* 1. What is this medicine used for? */}
      <section id="uses" className={card}>
        <div className="flex items-center gap-2">
          <Pill className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h3 className="text-xl text-navy-900">1. What is this medicine used for?</h3>
        </div>
        {medicalInfo.hasMedicalInfo && medicalInfo.uses.length > 0 ? (
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
            {medicalInfo.uses.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            Detailed medical indications are not yet recorded for this entry in the local catalog. Confirm its
            exact use on the printed package insert or with your doctor or pharmacist.
          </p>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Actual use depends on the patient&apos;s circumstances and medical advice. {medicalInfo.sourceNote}
        </p>
      </section>

      {/* 2. Composition & Available Strengths */}
      <section id="composition" className={card}>
        <h3 className="text-xl text-navy-900">2. Composition</h3>
        <Table
          head={['Ingredient', 'Strength', 'Unit']}
          rows={composition.ingredients.map((i) => [i.name, i.strength || '—', i.unit || '—'])}
        />
        {composition.availableFormulations?.length > 1 && (
          <div className="mt-5">
            <h4 className="text-sm font-semibold text-navy-900">
              Available strengths & formulations in catalog
            </h4>
            <div className="mt-2 flex flex-wrap gap-2">
              {composition.availableFormulations.slice(0, 16).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => !f.isCurrent && onSwitchKey(f.key)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${f.isCurrent ? 'border-teal-700 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-600'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Price Information & Price Intelligence Module */}
      <section id="prices" className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h3 className="text-xl text-navy-900">3. Price information</h3>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            Price Intelligence module
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">{priceSummary.note}</p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">PMBI Jan Aushadhi MRP</p>
            <p className="mt-1 text-lg font-bold text-navy-900">{rangeText(priceSummary.janAushadhi)}</p>
            <p className="text-[11px] text-slate-500">
              {priceSummary.janAushadhi
                ? `per unit · list ${priceSummary.janAushadhi.asOf}`
                : 'No matched entry'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">NPPA Ceiling (excl. GST)</p>
            <p className="mt-1 text-lg font-bold text-navy-900">
              {rangeText(priceSummary.governmentCeiling)}
            </p>
            <p className="text-[11px] text-slate-500">
              {priceSummary.governmentCeiling
                ? 'Check applicability on Pharma Sahi Daam'
                : 'No ceiling matched'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Observed Pharmacy Quotes</p>
            <p className="mt-1 text-lg font-bold text-navy-900">{rangeText(priceSummary.observedQuotes)}</p>
            <p className="text-[11px] text-slate-500">
              {priceSummary.observedQuotes
                ? `${priceSummary.observedQuotes.count} current quote(s), per unit`
                : 'Add a quote below'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Historical listing median</p>
            <p className="mt-1 text-lg font-bold text-slate-700">
              {priceSummary.undatedBrandMedian ? inr(priceSummary.undatedBrandMedian.median) : '—'}
            </p>
            <p className="text-[11px] text-slate-500">Old listing · never counted as saving</p>
          </div>
        </div>

        {/* Interactive Price Check Calculator */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRefresh();
          }}
          className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-5"
        >
          <p className="font-semibold text-navy-900 sm:col-span-5">
            Am I paying more than necessary? Compare against dated references & find Kendras
          </p>
          <label className="text-xs font-medium">
            Price you paid, ₹
            <input
              className={field}
              type="number"
              min="0"
              step="0.01"
              value={form.paid}
              onChange={(e) => setForm({ ...form, paid: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium">
            Units in pack
            <input
              className={field}
              type="number"
              min="1"
              max="1000"
              value={form.packQty}
              onChange={(e) => setForm({ ...form, packQty: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium">
            Bill date
            <input
              className={field}
              type="date"
              value={form.billDate}
              onChange={(e) => setForm({ ...form, billDate: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium">
            PIN code
            <input
              className={field}
              inputMode="numeric"
              maxLength="6"
              value={form.pin}
              onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, '') })}
            />
          </label>
          <button
            disabled={busy}
            className="self-end rounded-full bg-navy-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? 'Checking…' : 'Update check'}
          </button>
          {res.payingMore.paidPerUnit != null && (
            <div className="sm:col-span-5 text-sm">
              <p>
                You paid <strong>{inr(res.payingMore.paidPerUnit)}</strong> per unit.
                {res.payingMore.lowestPerUnit != null &&
                  ` Lowest dated reference: ${inr(res.payingMore.lowestPerUnit)} (${res.payingMore.lowestSource}).`}
              </p>
              {res.payingMore.possibleSavingPerPack != null && (
                <p className="mt-1 font-semibold text-teal-800">
                  Proportional difference of {inr(res.payingMore.possibleSavingPerPack)} for the same
                  quantity, before pack rounding.
                </p>
              )}
              {res.payingMore.wholePack && (
                <p className="mt-1 font-semibold">
                  Lowest whole-pack cost {inr(res.payingMore.wholePack.cost)} for{' '}
                  {res.payingMore.wholePack.packs} × {res.payingMore.wholePack.packQty} units (
                  {res.payingMore.wholePack.name})
                </p>
              )}
              {res.payingMore.vsCeiling && (
                <p className="mt-1 text-xs text-slate-600">
                  {CEILING_VERDICT[res.payingMore.vsCeiling]} Assumed GST allowance{' '}
                  {res.payingMore.gstAssumption}%.
                </p>
              )}
            </div>
          )}
          {res.payingMore.notCounted.map((n) => (
            <p key={n} className="sm:col-span-5 text-xs text-slate-500">
              {n}
            </p>
          ))}
        </form>

        {/* Government Price Lists */}
        <div className="mt-5">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold text-navy-900">
            <Scale className="h-4 w-4 text-teal-700" aria-hidden="true" />
            Government price references
          </h4>
          {!res.government.ceilings.length && !res.government.retailPrices.length ? (
            <p className="mt-1.5 text-sm text-slate-600">
              No entry matched in the loaded NPPA lists. That does not mean no price limit applies.
            </p>
          ) : null}
          {res.government.ceilings.length > 0 && (
            <Table
              head={['NPPA ceiling (excl. GST)', 'Price', 'Order']}
              rows={res.government.ceilings.map((cl) => [
                cl.name,
                `${inr(cl.price)} / ${cl.unit}`,
                <span>
                  {cl.order}, from {cl.inForce} <AgeBadge f={cl.freshness} />
                  <span className="block text-xs text-slate-500">
                    {cl.revised
                      ? 'Revised entry. Excluded from current comparisons.'
                      : cl.verified
                        ? `Checked against ${cl.verifiedAgainst}`
                        : 'Not yet checked against the gazette'}
                  </span>
                </span>,
              ])}
            />
          )}
          {res.government.retailPrices.length > 0 && (
            <Table
              head={['Notified retail price (excl. GST)', 'Applies to', 'Price', 'Order']}
              rows={res.government.retailPrices.map((r) => [
                r.composition,
                r.manufacturer,
                `${inr(r.price)} / ${r.unit}`,
                <a className={linkCls} href={r.url} target="_blank" rel="noreferrer">
                  {r.order}
                </a>,
              ])}
            />
          )}
          <p className="mt-2 text-xs text-slate-500">
            Always confirm live applicability on{' '}
            <a
              className={linkCls}
              href="https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine"
              target="_blank"
              rel="noreferrer"
            >
              NPPA Pharma Sahi Daam <ExternalLink className="inline h-3 w-3" />
            </a>
            .
          </p>
        </div>

        {/* Online Links & Nearby Kendras */}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <h4 className="text-sm font-semibold text-navy-900">Online pharmacy search links</h4>
            <p className="mt-1 text-xs text-slate-600">
              BillLens does not scrape pharmacy sites. Search directly and verify exact composition:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {res.online.links.map((l) => (
                <a
                  key={l.name}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-teal-700 hover:border-teal-600"
                >
                  {l.name} <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
            {res.online.quotes.length > 0 && (
              <Table
                head={['Pharmacy', 'Product', 'Price', 'Per unit', '']}
                rows={quoteRows(res.online.quotes)}
              />
            )}
          </div>
          <div>
            <h4 className="text-sm font-semibold text-navy-900">
              Nearby Jan Aushadhi Kendras & local quotes
            </h4>
            {!res.nearby ? (
              <p className="mt-1 text-xs text-slate-600">
                Enter your 6-digit PIN code above to find nearby Kendras and recorded local shop quotes.
              </p>
            ) : (
              <>
                {res.nearby.quotes.length > 0 && (
                  <Table
                    head={['Pharmacy', 'Product', 'Price', 'Per unit', 'Distance', 'Stock', '']}
                    rows={quoteRows(res.nearby.quotes, true)}
                  />
                )}
                {res.nearby.kendras.length > 0 ? (
                  <Table
                    head={['Jan Aushadhi Kendra', 'PIN', 'Distance']}
                    rows={res.nearby.kendras.map((k) => [
                      `${k.address}, ${k.district}`,
                      k.pin,
                      `≈ ${k.distanceKm} km`,
                    ])}
                  />
                ) : (
                  <p className="mt-1 text-xs text-slate-600">No Kendra found for this PIN code.</p>
                )}
                <p className="mt-1 text-[11px] text-slate-500">
                  Kendra list of {res.nearby.asOf}. Approximate PIN-centre distances. Stock not guaranteed.
                </p>
              </>
            )}
          </div>
        </div>

        {/* Add Price Quote */}
        <form
          onSubmit={saveQuote}
          className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3"
        >
          <p className="font-semibold text-navy-900 sm:col-span-3">
            Got a price quote? Record it privately (only you can see it)
          </p>
          <label className="text-xs font-medium">
            Pharmacy or site
            <input
              required
              className={field}
              value={quote.pharmacy}
              onChange={(e) => setQuote({ ...quote, pharmacy: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium">
            Channel
            <select
              className={field}
              value={quote.channel}
              onChange={(e) => setQuote({ ...quote, channel: e.target.value })}
            >
              <option value="local">Local shop</option>
              <option value="online">Online</option>
            </select>
          </label>
          <label className="text-xs font-medium">
            Shop PIN code
            <input
              className={field}
              maxLength="6"
              value={quote.pin}
              onChange={(e) => setQuote({ ...quote, pin: e.target.value.replace(/\D/g, '') })}
            />
          </label>
          <label className="text-xs font-medium">
            Units in pack
            <input
              required
              className={field}
              type="number"
              min="1"
              value={quote.packQty}
              onChange={(e) => setQuote({ ...quote, packQty: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium">
            Price, ₹
            <input
              required
              className={field}
              type="number"
              min="0.01"
              step="0.01"
              value={quote.price}
              onChange={(e) => setQuote({ ...quote, price: e.target.value })}
            />
          </label>
          <label className="text-xs font-medium">
            In stock?
            <select
              className={field}
              value={quote.inStock}
              onChange={(e) => setQuote({ ...quote, inStock: e.target.value })}
            >
              <option value="">Not asked</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>
          <label className="text-xs font-medium">
            Date observed (blank = today)
            <input
              className={field}
              type="date"
              value={quote.asOf}
              onChange={(e) => setQuote({ ...quote, asOf: e.target.value })}
            />
          </label>
          <button
            disabled={savingQuote}
            className="w-fit self-end rounded-full bg-navy-900 px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {savingQuote ? 'Saving…' : 'Save quote'}
          </button>
        </form>

        {/* Price History */}
        {res.history.length > 0 && (
          <div className="mt-5">
            <h4 className="text-sm font-semibold text-navy-900">Price history</h4>
            <p className="mt-0.5 text-xs text-slate-500">
              Each series tracks one product from one source. The older NPPA series uses an inferred 2024
              date.
            </p>
            <Table
              head={['Product & source', 'Per unit, by date', 'Change']}
              rows={res.history.map((h) => [
                h.label,
                h.points.map((p) => `${p.date}: ${inr(p.perUnit)}`).join(' → '),
                h.changePct == null ? 'One date so far' : `${h.changePct > 0 ? '+' : ''}${h.changePct}%`,
              ])}
            />
          </div>
        )}
      </section>

      {/* 4. Regulatory Information (India-first CDSCO + US FDA) */}
      <section id="regulatory" className={card}>
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h3 className="text-xl text-navy-900">4. Regulatory information</h3>
        </div>
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Records below concern the formulation. Brand-specific approval is unverified.{' '}
          {regulatory.disclaimer}
        </p>
        <Table
          head={['Regulator / Jurisdiction', 'Status', 'Date & Reference', 'Verification', 'Source']}
          rows={regulatory.records.map((r) => {
            const [vLabel, vCls] = VERIFY_BADGE[r.verificationStatus] || VERIFY_BADGE.not_found;
            return [
              <span>
                <strong className="text-navy-900">{r.regulator}</strong>
                <span className="block text-xs text-slate-500">{r.jurisdiction}</span>
              </span>,
              <span>
                {r.status}
                {r.manufacturer && (
                  <span className="block text-xs text-slate-500">Maker: {r.manufacturer}</span>
                )}
                {r.notes && <span className="mt-0.5 block text-[11px] text-slate-500">{r.notes}</span>}
              </span>,
              <span>
                {r.approvalDate || '—'}
                {r.approvalReference && (
                  <span className="block text-xs text-slate-500">{r.approvalReference}</span>
                )}
              </span>,
              <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${vCls}`}>
                {vLabel}
              </span>,
              r.sourceUrl ? (
                <a className={linkCls} href={r.sourceUrl} target="_blank" rel="noreferrer">
                  {r.sourceName} <ExternalLink className="inline h-3 w-3" />
                </a>
              ) : (
                r.sourceName
              ),
            ];
          })}
        />
        <div className="mt-4">
          {profile.usProducts?.count > 0 && (
            <div className="mb-5 rounded-xl bg-slate-50 p-4 text-sm">
              <h4 className="font-semibold">US product records · Drugs@FDA</h4>
              <p className="my-2 text-xs">
                {profile.usProducts.count} records match the ingredient, strength and dosage form in the{' '}
                <a className={linkCls} href={profile.usProducts.source} target="_blank" rel="noreferrer">
                  {profile.usProducts.snapshot} snapshot
                </a>
                . These separate US products do not establish approval of the selected brand in India or the
                US, or whether a substitution is safe.
              </p>
              <ul className="divide-y">
                {profile.usProducts.examples.map((x) => (
                  <li className="py-2 text-xs" key={x.number + '-' + x.product}>
                    <a
                      className={linkCls}
                      href={
                        'https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=' +
                        x.number
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      {x.type} {x.number} · {x.brand}
                    </a>{' '}
                    · {x.dose} {x.form} · {x.sponsor}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs font-semibold text-navy-900">Verify directly on official portals:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {regulatory.portals.map((p) => (
              <a
                key={p.name}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-teal-700 hover:border-teal-600"
              >
                {p.name} ({p.jurisdiction}) <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Additional Information */}
      <section id="safety" className={card}>
        <h3 className="text-xl text-navy-900">5. Additional information</h3>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-sm font-semibold text-navy-900">Common side effects</h4>
            {medicalInfo.sideEffects.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {medicalInfo.sideEffects.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Not recorded locally — read the package insert or ask your pharmacist.
              </p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-sm font-semibold text-navy-900">Precautions & warnings</h4>
            {medicalInfo.warnings.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {medicalInfo.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Not recorded locally — consult your prescribing doctor.
              </p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-sm font-semibold text-navy-900">Drug interactions</h4>
            {medicalInfo.interactions.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {medicalInfo.interactions.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Always share your full medication list with your doctor or pharmacist.
              </p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
            <div>
              <h4 className="text-sm font-semibold text-navy-900">Storage instructions</h4>
              <p className="mt-1">
                {medicalInfo.storage ||
                  'Follow the storage temperature and moisture instructions printed on the pack.'}
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-navy-900">Prescription requirement</h4>
              <p className="mt-1">{medicalInfo.prescriptionRequired}</p>
            </div>
          </div>
        </div>

        {/* Data Sources & Provenance */}
        <details className="mt-5 rounded-xl border border-slate-200 p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-navy-900">
            Data sources & provenance ({dataSources.length})
          </summary>
          <ul className="mt-2 space-y-1.5 text-slate-600">
            {dataSources.map((s) => (
              <li key={s.name} className="flex flex-wrap items-center gap-x-2">
                <strong className="text-slate-800">{s.name}</strong>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase">{s.status}</span>
                {s.url && (
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-teal-700 underline">
                    Source
                  </a>
                )}
                {s.note && <span className="text-slate-500">— {s.note}</span>}
              </li>
            ))}
          </ul>
        </details>
      </section>

      {/* 6. Similar Brands & Generic Products */}
      <section id="similar" className={card}>
        <h3 className="text-xl text-navy-900">6. Similar brands & generic products</h3>
        <div
          role="note"
          className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{substitution.notice}</span>
        </div>

        <h4 className="mt-5 text-sm font-semibold text-navy-900">
          Jan Aushadhi equivalents (PMBI list {res.janAushadhi.asOf}){' '}
          <AgeBadge f={res.janAushadhi.freshness} />
        </h4>
        {res.janAushadhi.items.length > 0 ? (
          <Table
            head={['Product', 'Pack', 'MRP', 'Per unit']}
            rows={res.janAushadhi.items.map((j) => [
              j.name,
              j.packLabel,
              j.mrp == null ? 'price not yet set' : inr(j.mrp),
              inr(j.perUnit),
            ])}
          />
        ) : (
          <p className="mt-1.5 text-sm text-slate-600">
            No matching product could be read automatically from the PMBI list. You can also ask at a nearby
            Kendra.
          </p>
        )}

        <h4 className="mt-6 text-sm font-semibold text-navy-900">
          Brands with the same listed composition
          {res.brands.total > 0 && ` (${res.brands.total}, cheapest first)`} <AgeBadge />
        </h4>
        <p className="mt-1 text-xs text-slate-600">
          Historical prices from the optional catalogue (original snapshot{' '}
          {res.brands.pricesAsOf || 'undated'}). Verify current pack prices with the pharmacy.
        </p>
        {res.brands.items.length > 0 ? (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold text-teal-700">
              Show brand names & pack sizes
            </summary>
            <label className="mt-3 block text-xs font-medium">
              Filter by brand or manufacturer
              <input className={field} value={maker} onChange={(e) => setMaker(e.target.value)} />
            </label>
            <Table
              head={['Brand', 'Manufacturer', 'Pack', 'Old listed price', 'Per unit']}
              rows={res.brands.items
                .filter((b) =>
                  `${b.name} ${b.manufacturer}`.toLowerCase().includes(maker.trim().toLowerCase()),
                )
                .map((b) => [
                  <span>
                    {b.name}
                    {b.compositionMayBeIncomplete && (
                      <span className="block text-xs text-amber-800">
                        Dataset lists max two ingredients — verify physical strip.
                      </span>
                    )}
                  </span>,
                  b.manufacturer,
                  b.packLabel,
                  inr(b.price),
                  inr(b.perUnit),
                ])}
            />
          </details>
        ) : identity.brandsAreExamples && identity.brandNames.length > 0 ? (
          <div className="mt-2">
            <p className="text-xs text-slate-500">
              {res.brands.status === 'not_imported'
                ? 'Full brand listings CSV is not imported in MongoDB yet. Common Indian example brands:'
                : 'No live brand rows matched in MongoDB. Common Indian example brands:'}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {identity.brandNames.map((b) => (
                <span
                  key={b}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700"
                >
                  {b}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">No brand listings loaded for this composition.</p>
        )}
      </section>

      <p className="text-xs text-slate-500">
        Information only, not medical advice. Never stop or switch prescribed medication without speaking to
        your doctor or pharmacist.
      </p>
    </div>
  );
}
