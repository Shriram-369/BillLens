import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, Pill, SlidersHorizontal, ShieldCheck, Database, ArrowRight } from 'lucide-react';
import { auditApi } from '../services/api';
import MedicineSearch from '../components/MedicineSearch';
import MedicineScanner from '../components/MedicineScanner';
import MedicineProfileView from '../components/MedicineProfileView';
import MissingMedicineForm from '../components/MissingMedicineForm';

const inr = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);

function DiscoveryCard({ item, onOpen, isExample = false }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(item.key)}
      className="lift flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-teal-600"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Pill className="h-4 w-4" aria-hidden="true" />
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isExample ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}
          >
            {isExample ? 'Illustrative example' : `Matched ${item.matchedVia}`}
          </span>
        </div>
        <h3 className="mt-3 text-base font-bold text-navy-900">{item.title}</h3>
        <p className="mt-0.5 text-xs capitalize text-slate-500">
          {item.dosageForm}
          {item.releaseType && item.releaseType !== 'standard' ? ` · ${item.releaseType}-release` : ''}
          {item.route ? ` · ${item.route}` : ''}
        </p>
        {item.primaryUse ? (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">{item.primaryUse}</p>
        ) : item.category ? (
          <p className="mt-2 text-xs text-slate-600">{item.category}</p>
        ) : null}
        {item.chemicalName && (
          <p className="mt-1.5 truncate text-[11px] text-slate-500">{item.chemicalName}</p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
        {item.hasMedicalInfo && (
          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
            Uses & safety
          </span>
        )}
        {item.hasJanAushadhi && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
            Jan Aushadhi{item.janAushadhiFromPerUnit != null ? ` ${inr(item.janAushadhiFromPerUnit)}/u` : ''}
          </span>
        )}
        {item.hasCeiling && (
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            NPPA ceiling
          </span>
        )}
        <span className="ml-auto inline-flex items-center gap-0.5 text-xs font-semibold text-teal-700">
          Profile <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </span>
      </div>
    </button>
  );
}

export default function MedicinePage() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [filters, setFilters] = useState({ form: 'all', strength: '', manufacturer: '' });
  const [showFilters, setShowFilters] = useState(false);
  const [priceForm, setPriceForm] = useState({
    paid: '',
    packQty: '',
    pin: params.get('pin') || '',
    billDate: '',
  });
  const [quiet, setQuiet] = useState(0);

  const [discovery, setDiscovery] = useState(null);
  const [profile, setProfile] = useState(null);
  const [selectedKey, setSelectedKey] = useState(params.get('key') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const seq = React.useRef(0);
  const fail = (e) => setError(e.response?.data?.error || 'Request failed. Is the BillLens server running?');

  const runDiscover = async (queryText = q, extra = {}, current = filters) => {
    setQuiet((n) => n + 1);
    const n = ++seq.current;
    setBusy(true);
    setError('');
    setSelectedKey('');
    setProfile(null);
    const nextParams = {};
    if (queryText.trim()) nextParams.q = queryText.trim();
    setParams(nextParams, { replace: true });
    try {
      const r = await auditApi.discoverMedicines({
        q: queryText.trim() || undefined,
        form: current.form !== 'all' ? current.form : undefined,
        strength: current.strength.trim() || undefined,
        manufacturer: current.manufacturer.trim() || undefined,
        barcode: extra.barcode || undefined,
      });
      if (seq.current === n) setDiscovery(r.data.data);
    } catch (e) {
      if (seq.current === n) fail(e);
    }
    if (seq.current === n) setBusy(false);
  };

  const openProfile = async (key, overrides = priceForm) => {
    const n = ++seq.current;
    setBusy(true);
    setError('');
    if (key !== selectedKey) {
      overrides = { ...priceForm, paid: '', packQty: '' };
      setPriceForm(overrides);
      setProfile(null);
    }
    setSelectedKey(key);
    setParams({ key }, { replace: true });
    try {
      const r = await auditApi.getMedicineProfile({
        key,
        paid: overrides.paid || undefined,
        packQty: overrides.packQty || undefined,
        billDate: overrides.billDate || undefined,
        pin: overrides.pin || undefined,
      });
      if (seq.current !== n) return;
      setProfile(r.data.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      if (seq.current === n) fail(e);
    }
    if (seq.current === n) setBusy(false);
  };

  useEffect(() => {
    const initialKey = params.get('key');
    const initialQ = params.get('q');
    if (initialKey) {
      openProfile(initialKey);
    } else {
      runDiscover(initialQ || '');
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleBack = () => {
    setProfile(null);
    setSelectedKey('');
    const nextParams = {};
    if (q.trim()) nextParams.q = q.trim();
    setParams(nextParams, { replace: true });
    if (!discovery) runDiscover(q);
  };

  const coverage = discovery?.coverage;
  const showingResults = Boolean(discovery && !discovery.examples?.length && discovery.results);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Page Header */}
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-700/20 bg-white px-3 py-1 text-xs font-semibold text-teal-700">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> BillLens Medicine Intelligence
        </span>
        <h1 className="mt-3 text-3xl text-navy-900 sm:text-4xl">Medicine Intelligence</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 sm:text-base">
          Look up a name or scan a package. Select a result to check its ingredients, uses and available price
          information.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {profile?.record ? (
        <section className="panel">
          <button className="mb-5 text-sm font-semibold text-teal-700" onClick={handleBack}>
            ← Back to search
          </button>
          <p className="text-xs font-semibold text-slate-600">
            {profile.record.source} {profile.record.asOf}
          </p>
          <h2 className="mt-2 text-2xl">{profile.record.title}</h2>
          <p className="my-2 text-sm">
            {[profile.record.manufacturer, profile.record.pack, profile.record.composition]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {profile.record.price > 0 && <p>Listed pack MRP {inr(profile.record.price)} · stock unknown</p>}
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
            This listing lacks a reliable comparison for the full formulation. Confirm the ingredients and
            strength on the pack. Uses and regulatory status are unverified for this product.
          </p>
        </section>
      ) : profile ? (
        <MedicineProfileView
          key={profile.key}
          profile={profile}
          form={priceForm}
          setForm={setPriceForm}
          busy={busy}
          onRefresh={() => openProfile(selectedKey, priceForm)}
          onSwitchKey={(newKey) => openProfile(newKey, priceForm)}
          onBack={handleBack}
          onError={setError}
        />
      ) : busy && selectedKey ? (
        <p className="py-12 text-center text-sm text-slate-600">Loading medicine profile…</p>
      ) : (
        <div className="space-y-8">
          {/* Dual Discovery Entry: Smart Search + Scan Medicine */}
          <div className="grid gap-5 lg:grid-cols-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runDiscover(q);
              }}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-navy-900">Search any medicine</h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Search by brand, generic, salt, chemical name, alias (e.g. PCM), partial/misspelled
                      name, or manufacturer.
                    </p>
                  </div>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                    Smart search
                  </span>
                </div>

                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                  <div className="flex-1">
                    <MedicineSearch
                      value={q}
                      onChange={setQ}
                      quietSignal={quiet}
                      onPick={(val) => runDiscover(val)}
                      onPickItem={(item) => {
                        if (item.key) openProfile(item.key);
                        else runDiscover(item.value);
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-50"
                  >
                    {busy ? 'Searching…' : 'Search'}
                  </button>
                </div>

                {/* Quick Alias Chips */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500">Try:</span>
                  {['Dolo', 'PCM 650', 'Amoxyclav', 'Paracetmol', 'Metformin', 'Levothyroxine'].map(
                    (chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setQ(chip);
                          runDiscover(chip);
                        }}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-slate-700 hover:border-teal-600 hover:text-teal-700"
                      >
                        {chip}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() => setShowFilters((s) => !s)}
                    className="ml-auto inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    {showFilters ? 'Hide filters' : 'Filters'}
                  </button>
                </div>

                {showFilters && (
                  <div className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3">
                    <label className="font-medium">
                      Dosage form
                      <select
                        value={filters.form}
                        onChange={(e) => setFilters({ ...filters, form: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900"
                      >
                        <option value="all">All forms</option>
                        <option value="tablet">Tablet</option>
                        <option value="capsule">Capsule</option>
                        {[
                          'syrup',
                          'suspension',
                          'injection',
                          'cream',
                          'gel',
                          'ointment',
                          'drops',
                          'inhaler',
                          'spray',
                          'solution',
                          'powder',
                          'insulin',
                        ].map((f) => (
                          <option key={f} value={f}>
                            {f[0].toUpperCase() + f.slice(1)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="font-medium">
                      Strength (e.g. 500mg, 650)
                      <input
                        value={filters.strength}
                        onChange={(e) => setFilters({ ...filters, strength: e.target.value })}
                        placeholder="e.g. 650mg"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900"
                      />
                    </label>
                    <label className="font-medium">
                      Manufacturer
                      <input
                        value={filters.manufacturer}
                        onChange={(e) => setFilters({ ...filters, manufacturer: e.target.value })}
                        placeholder="e.g. Cipla, Micro Labs"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700" /> Fast deterministic search (no AI per
                  keystroke)
                </span>
                <span>India-first CDSCO & NPPA references</span>
                <span>Price Intelligence included per profile</span>
              </div>
            </form>

            <MedicineScanner
              onSelectKey={(k) => openProfile(k)}
              onSearchText={(text, extra) => {
                setQ(text);
                runDiscover(text, extra);
              }}
            />
          </div>

          {/* Spell Correction Banner */}
          {discovery?.correctedTo && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
              No exact match found for <strong>“{discovery.correctedFrom}”</strong>. Showing smart search
              results for <strong>“{discovery.correctedTo}”</strong>.
            </div>
          )}

          {/* Featured Illustrative Examples (before searching) */}
          {discovery?.examples?.length > 0 && (
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl text-navy-900">Explore medicines</h2>
                <span className="text-xs text-slate-500">
                  Click any medicine to open its full profile, regulatory status & price intelligence
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {discovery.examples.map((item) => (
                  <DiscoveryCard key={item.key} item={item} onOpen={(k) => openProfile(k)} isExample />
                ))}
              </div>
            </section>
          )}

          {/* Search Results */}
          {showingResults && discovery && (
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl text-navy-900">
                  {discovery.total > 0
                    ? `Found ${discovery.total} matching ${discovery.total === 1 ? 'medicine' : 'medicines'}`
                    : 'No matching medicines found'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setQ('');
                    setFilters({ form: 'all', strength: '', manufacturer: '' });
                    runDiscover('', {}, { form: 'all', strength: '', manufacturer: '' });
                  }}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Clear search
                </button>
              </div>
              {discovery.results?.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {discovery.results.map((item) => (
                    <DiscoveryCard key={item.key} item={item} onOpen={(k) => openProfile(k)} />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
                  <p>
                    We could not match <strong>“{q || filters.manufacturer}”</strong> in the currently loaded
                    catalog. Try searching by generic salt name with strength and form (for example,{' '}
                    <em>“paracetamol 650mg tablet”</em>), or request it below so we can add it.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Honest Catalog Coverage Strip */}
          {coverage && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-navy-900">Current catalog coverage</h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                BillLens grows its medicine catalog transparently with provenance and dates — we never claim
                every medicine is already indexed.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-lg font-bold text-navy-900">
                    {coverage.janAushadhiCount.toLocaleString('en-IN')}
                  </p>
                  <p className="text-slate-600">Jan Aushadhi ({coverage.janAushadhiDate})</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-lg font-bold text-navy-900">
                    {coverage.nppaCeilingsCount.toLocaleString('en-IN')}
                  </p>
                  <p className="text-slate-600">NPPA ceilings (2026)</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-lg font-bold text-navy-900">
                    {coverage.nppaRetailCount.toLocaleString('en-IN')}
                  </p>
                  <p className="text-slate-600">NPPA retail prices</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-lg font-bold text-navy-900">{coverage.curatedProfilesCount}</p>
                  <p className="text-slate-600">Curated info profiles</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-lg font-bold text-navy-900">
                    {coverage.brandListingsCount.toLocaleString('en-IN')}
                  </p>
                  <p className="text-slate-600">Brand listings in DB</p>
                </div>
              </div>
            </section>
          )}

          {/* Request Missing Medicine */}
          <MissingMedicineForm initialQuery={q} />

          <p className="text-xs text-slate-500">
            Information only, not medical advice. Always verify medicine details, dosage, regulatory status,
            and substitution with a qualified doctor or pharmacist.
          </p>
        </div>
      )}
    </div>
  );
}
