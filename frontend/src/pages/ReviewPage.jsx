import MatchMedicine from '../components/MatchMedicine';
import DocumentTypes from '../components/DocumentTypes';
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Plus, Trash2, AlertTriangle, ArrowRight } from 'lucide-react';
import ProgressStepper from '../components/ProgressStepper';
import LoadingSpinner from '../components/LoadingSpinner';
import { auditApi } from '../services/api';

const CATEGORIES = [
  'procedure',
  'medicine',
  'diagnostic',
  'consumable',
  'room_charge',
  'consultation',
  'other',
];

export default function ReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [dirtyType, setDirtyType] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState([]);

  const [meta, setMeta] = useState({
    hospitalName: '',
    patientName: '',
    billNumber: '',
    billDate: '',
    totalAmount: 0,
  });
  const [items, setItems] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [dischargeSummary, setDischargeSummary] = useState({
    procedures: [],
    diagnoses: [],
    medicines: [],
    tests: [],
    otherRelevantInformation: [],
  });

  useEffect(() => {
    const fetchExtracted = async () => {
      try {
        const res = await auditApi.getExtractedData(id);
        const { session, items: fetchedItems, documents: docs } = res.data.data;
        setMedicines(session.medicines || []);
        setDirtyType(session.status === 'uploaded');
        setDocuments(docs || []);
        setMeta({
          revision: session.revision ?? 0,
          adjustments: session.adjustments || { discount: 0, tax: 0 },
          primaryDocumentId: session.primaryDocumentId || '',
          hospitalName: session.hospitalName || '',
          patientName: session.patientName || '',
          billNumber: session.billNumber || '',
          billDate: session.billDate || '',
          totalAmount: session.totalAmount || 0,
        });
        setItems(fetchedItems || []);
        setDischargeSummary(
          session.dischargeSummary || {
            procedures: [],
            diagnoses: [],
            medicines: [],
            tests: [],
            otherRelevantInformation: [],
          },
        );
        setWarnings(session.extractionWarnings || []);
      } catch (err) {
        setError(err.response?.data?.error || 'Could not load extracted data.');
      } finally {
        setLoading(false);
      }
    };
    fetchExtracted();
  }, [id]);

  // Any edit removes the tick, so the new value is looked at before it is confirmed.
  const updateItem = (idx, field, value) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              ...(['itemName', 'category'].includes(field)
                ? { priceComposition: '', packMrp: null, priceUnits: null }
                : field === 'quantity'
                  ? { priceUnits: null }
                  : {}),
              [field]: value,
              confirmed: field === 'confirmed' ? value : false,
            }
          : item,
      ),
    );
  };
  const updateMedicine = (idx, field, value) =>
    setMedicines((prev) =>
      prev.map((m, i) =>
        i === idx ? { ...m, [field]: value, confirmed: field === 'confirmed' ? value : false } : m,
      ),
    );
  const num = (v) => (v === '' ? null : Number(v));
  const inScope = (i) =>
    i.sourceDocumentType !== 'medical_estimate' &&
    (!i.sourceDocumentId || !meta.primaryDocumentId || i.sourceDocumentId === meta.primaryDocumentId);
  const pendingCount =
    items
      .filter(inScope)
      .filter((i) => (i.needsReview && !i.confirmed) || i.totalPrice === null || !String(i.itemName).trim())
      .length + medicines.filter((m) => !m.confirmed).length;
  const sourceLink = (documentId, page) => {
    const d = documents.find((x) => x._id === documentId);
    if (!d) return <span>Entered by you</span>;
    return (
      <a
        className="font-semibold text-teal-700 underline"
        target="_blank"
        rel="noreferrer"
        href={`${auditApi.documentFileUrl(id, documentId)}${d.mimeType === 'application/pdf' ? `#page=${page}` : ''}`}
      >
        {d.originalName}, page {page}
      </a>
    );
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        itemName: '',
        category: 'other',
        quantity: 1,
        unitPrice: null,
        totalPrice: null,
        confidence: 1,
      },
    ]);
  };

  const removeItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAndAudit = async () => {
    setError('');
    try {
      setSubmitting(true);
      const saved = (
        await auditApi.updateExtractedData(id, {
          ...meta,
          totalAmount: Number(meta.totalAmount) || 0,
          items,
          medicines,
          dischargeSummary,
        })
      ).data.data;
      setMeta((m) => ({ ...m, revision: saved.session.revision }));
      setItems(saved.items);
      if (saved.pending.length) {
        // The server re-checks every value; show what it still needs.
        setItems(saved.items);
        setMedicines(saved.session.medicines || []);
        setError(
          `${saved.pending.length} ${saved.pending.length === 1 ? 'entry still needs' : 'entries still need'} your confirmation (highlighted below).`,
        );
        window.scrollTo(0, 0);
        return;
      }
      await auditApi.analyzeAudit(id);

      navigate(`/audit/${id}/results`);
    } catch (err) {
      setError(err.response?.data?.error || 'Audit execution failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading extracted bill data..." />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <ProgressStepper currentStep={1} />
      <DocumentTypes
        mustExtract={dirtyType}
        onDirty={setDirtyType}
        key={documents.length}
        auditId={id}
        initial={documents}
      />
      {documents.filter((d) => ['hospital_bill', 'pharmacy_bill'].includes(d.documentType)).length > 1 && (
        <label className="panel mb-5 block text-sm font-semibold">
          Bill to audit
          <select
            className="ml-3 max-w-full rounded-lg border bg-white p-2"
            value={meta.primaryDocumentId}
            onChange={(e) => {
              const d = documents.find((x) => x._id === e.target.value),
                h = d.extractedData || {};
              setMeta({
                ...meta,
                primaryDocumentId: d._id,
                adjustments: h.adjustments || { discount: 0, tax: 0 },
                billNumber: h.billNumber || '',
                billDate: h.billDate || '',
                hospitalName: h.hospitalName || '',
                totalAmount: h.totalAmount || 0,
              });
            }}
          >
            {documents
              .filter((d) => ['hospital_bill', 'pharmacy_bill'].includes(d.documentType))
              .map((d) => (
                <option value={d._id} key={d._id}>
                  {d.originalName}
                </option>
              ))}
          </select>
          <p className="mt-2 text-xs font-normal">
            Other documents stay available for reference. Only the selected bill and manual entries count
            towards totals.
          </p>
        </label>
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy-900">Review your bill</h1>
        <p className="mt-1 text-sm text-slate-600">
          Check the amounts and highlighted rows against your documents. For medicine prices, enter the number
          of individual tablets or capsules.
        </p>
      </div>

      {warnings.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" /> Extraction Notices
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-bold text-navy-900">Hospital & Bill Details</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ['Hospital Name', 'hospitalName', 'text'],
            ['Patient Name', 'patientName', 'text'],
            ['Bill Number', 'billNumber', 'text'],
            ['Bill Date', 'billDate', 'text'],
            ['Total Amount (INR)', 'totalAmount', 'number'],
          ].map(([label, key, type]) => (
            <div key={key}>
              <label className="block text-xs font-medium text-slate-500">{label}</label>
              <input
                type={type}
                aria-label={label}
                value={meta[key]}
                onChange={(e) => setMeta({ ...meta, [key]: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4 border-t pt-4">
          {['tax', 'discount'].map((k) => (
            <label key={k} className="text-xs font-medium capitalize text-slate-600">
              Bill {k} (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                className="mt-1 block w-32 rounded-lg border px-3 py-2 text-sm"
                value={meta.adjustments?.[k] ?? 0}
                onChange={(e) =>
                  setMeta({ ...meta, adjustments: { ...meta.adjustments, [k]: e.target.value || 0 } })
                }
              />
            </label>
          ))}
          <p className="max-w-md text-xs text-slate-600">
            Enter totals in rupees, excluding percentages. Check the date (DD/MM/YYYY) for date-specific price
            checks.
          </p>
        </div>
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy-900">Extracted Bill Line Items ({items.length})</h2>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Line Item
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="review-table min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left">Item Name</th>
                <th className="px-3 py-2 text-left">Category</th>
                <th className="px-3 py-2 text-left">Qty</th>
                <th className="px-3 py-2 text-left">Unit Price</th>
                <th className="px-3 py-2 text-left">Total Price</th>
                <th className="px-3 py-2 text-left">Conf.</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <React.Fragment key={item._id || `new-${idx}`}>
                  <tr className={inScope(item) && item.needsReview && !item.confirmed ? 'bg-amber-50' : ''}>
                    <td className="px-2 py-2">
                      <input
                        aria-label={`Item name, row ${idx + 1}`}
                        value={item.itemName}
                        onChange={(e) => updateItem(idx, 'itemName', e.target.value)}
                        className="w-full min-w-[180px] rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <select
                        value={item.category}
                        onChange={(e) => updateItem(idx, 'category', e.target.value)}
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        aria-label={`Quantity, row ${idx + 1}`}
                        value={item.quantity ?? ''}
                        onChange={(e) => updateItem(idx, 'quantity', num(e.target.value))}
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        aria-label={`Unit price, row ${idx + 1}`}
                        value={item.unitPrice ?? ''}
                        onChange={(e) => updateItem(idx, 'unitPrice', num(e.target.value))}
                        className="w-24 rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        aria-label={`Line total, row ${idx + 1}`}
                        value={item.totalPrice ?? ''}
                        onChange={(e) => updateItem(idx, 'totalPrice', num(e.target.value))}
                        className="w-24 rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                    </td>
                    <td className="px-2 py-2 text-xs text-slate-500">
                      {Math.round((item.confidence || 0.7) * 100)}%
                    </td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        aria-label={`Remove row ${idx + 1}`}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                  <tr className={inScope(item) && item.needsReview && !item.confirmed ? 'bg-amber-50' : ''}>
                    <td colSpan={7} className="px-3 pb-3 text-xs text-slate-600">
                      {item.category === 'consumable' && inScope(item) && (
                        <label className="my-2 block rounded-lg bg-slate-50 p-3">
                          Printed MRP for one billed unit or pack (₹)
                          <input
                            type="number"
                            placeholder="Optional"
                            className="ml-2 w-32 rounded border p-2"
                            step="0.01"
                            min="0.01"
                            value={item.packMrp ?? ''}
                            onChange={(e) => updateItem(idx, 'packMrp', num(e.target.value))}
                          />{' '}
                          Only enter this when the billed and printed pack sizes match.
                        </label>
                      )}
                      {item.category === 'medicine' &&
                        item.sourceDocumentType !== 'medical_estimate' &&
                        (!item.sourceDocumentId ||
                          !meta.primaryDocumentId ||
                          item.sourceDocumentId === meta.primaryDocumentId) && (
                          <div className="mb-3 flex flex-wrap items-end gap-3 rounded-lg bg-teal-50 p-3">
                            <label className="font-semibold text-teal-900">
                              Individual tablets or capsules billed
                              <input
                                aria-label={'Total units for ' + item.itemName}
                                type="number"
                                min="1"
                                max="10000"
                                step="1"
                                className="mt-1 block w-44 rounded-md border p-2 font-normal"
                                placeholder="e.g. 2 strips of 10 = 20"
                                value={item.priceUnits ?? ''}
                                onChange={(e) => updateItem(idx, 'priceUnits', num(e.target.value))}
                              />
                            </label>
                            <label className="min-w-[155px] flex-1 font-semibold text-teal-900">
                              Generic formulation if the bill uses a brand
                              <input
                                className="mt-1 block w-full rounded-md border p-2 font-normal"
                                placeholder={item.itemName}
                                value={item.priceComposition || ''}
                                onChange={(e) => updateItem(idx, 'priceComposition', e.target.value)}
                              />
                            </label>
                            <Link
                              target="_blank"
                              to={'/medicines?q=' + encodeURIComponent(item.itemName)}
                              className="py-2 font-semibold text-teal-700 underline"
                            >
                              Look up medicine
                            </Link>
                            <MatchMedicine
                              key={item.itemName}
                              name={item.itemName}
                              onSelect={(value) => updateItem(idx, 'priceComposition', value)}
                            />
                            <p className="w-full">
                              {Number.isInteger(item.quantity) && item.quantity > 0 && (
                                <button
                                  type="button"
                                  className="mr-2 font-semibold text-teal-700 underline"
                                  onClick={() => updateItem(idx, 'priceUnits', item.quantity)}
                                >
                                  Use {item.quantity} individual units
                                </button>
                              )}
                              Check strength, form and release against the pack. Leave units blank to skip
                              this price check.
                            </p>
                          </div>
                        )}
                      {item.sourceDocumentId && meta.primaryDocumentId !== item.sourceDocumentId && (
                        <strong>Supporting document · </strong>
                      )}
                      {sourceLink(item.sourceDocumentId, item.pageNumber)}
                      {item.sourceText && <span> · read as “{item.sourceText}”</span>}
                      {inScope(item) && item.reviewReasons?.length > 0 && (
                        <div className="mt-1">
                          {item.reviewReasons.map((r) => (
                            <p key={r} className="text-amber-800">
                              {r}
                            </p>
                          ))}
                          <label className="mt-1 inline-flex items-center gap-2 font-semibold text-slate-800">
                            <input
                              type="checkbox"
                              checked={Boolean(item.confirmed)}
                              onChange={(e) => updateItem(idx, 'confirmed', e.target.checked)}
                            />
                            I checked this against the document
                          </label>
                        </div>
                      )}
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <details className="panel mb-6">
        <summary className="cursor-pointer font-semibold text-navy-900">
          Supporting notes · Review or add details
        </summary>
        <p className="my-2 text-xs text-slate-600">
          Check these entries against the discharge summary, prescription or test reports. Enter one item per
          line.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries({
            procedures: 'Procedures',
            diagnoses: 'Diagnoses',
            medicines: 'Medicines in typed notes',
            tests: 'Investigations',
            otherRelevantInformation: 'Other notes',
          }).map(([k, label]) => (
            <label key={k} className="text-sm">
              {label}
              <textarea
                className="mt-1 block w-full rounded-lg border p-2"
                rows={3}
                value={(dischargeSummary[k] || []).join('\n')}
                onChange={(e) =>
                  setDischargeSummary({ ...dischargeSummary, [k]: e.target.value.split('\n') })
                }
              />
            </label>
          ))}
        </div>
      </details>
      {medicines.length > 0 && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-navy-900">
            Medicines read from prescriptions and notes ({medicines.length})
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            AI can misread or invent medicine names, especially in handwriting. Compare each one with the
            original. If you cannot read it, ask the doctor or pharmacist, or remove it.
          </p>
          <ul className="mt-3 space-y-3">
            {medicines.map((m, idx) => (
              <li
                key={m._id}
                className={`rounded-lg border p-3 text-xs ${m.confirmed ? 'border-slate-200' : 'border-amber-300 bg-amber-50'}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    aria-label={`Medicine name ${idx + 1}`}
                    placeholder="Medicine name"
                    value={m.name || ''}
                    onChange={(e) => updateMedicine(idx, 'name', e.target.value)}
                    className="min-w-[200px] flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
                  />
                  <input
                    aria-label={`Strength ${idx + 1}`}
                    placeholder="Strength"
                    value={m.strength || ''}
                    onChange={(e) => updateMedicine(idx, 'strength', e.target.value)}
                    className="w-28 rounded border border-slate-300 px-2 py-1 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setMedicines(medicines.filter((_, i) => i !== idx))}
                    className="font-semibold text-slate-600 underline"
                  >
                    Remove
                  </button>
                </div>
                <p className="mt-1 text-slate-600">
                  As written: “{m.asWritten}” · {sourceLink(m.sourceDocumentId, m.page)}
                </p>
                {m.reviewReasons?.map((r) => (
                  <p key={r} className="text-amber-800">
                    {r}
                  </p>
                ))}
                <label className="mt-1 inline-flex items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    disabled={!m.name}
                    checked={Boolean(m.confirmed)}
                    onChange={(e) => updateMedicine(idx, 'confirmed', e.target.checked)}
                  />
                  I checked this against the document
                </label>
                {m.confirmed && (
                  <Link
                    className="ml-4 font-semibold text-teal-700 underline"
                    target="_blank"
                    to={`/medicines?q=${encodeURIComponent([m.name, m.strength, m.form].filter(Boolean).join(' '))}`}
                  >
                    Compare prices
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {pendingCount > 0 && (
          <p role="status" className="text-sm font-medium text-amber-800">
            {pendingCount} still to check
          </p>
        )}
        <button
          type="button"
          disabled={dirtyType || submitting || pendingCount > 0 || !items.length}
          onClick={handleSaveAndAudit}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-50"
        >
          {dirtyType
            ? 'Re-run extraction above'
            : submitting
              ? 'Checking your bill…'
              : 'Run Medical Bill Audit'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
