import React from 'react';
import { X, HelpCircle, FileCheck2, Info } from 'lucide-react';
import RiskBadge from './RiskBadge';
import { formatINR } from '../utils/formatters';

import EvidencePanel from './EvidencePanel';
import { Link } from 'react-router-dom';
import { auditApi } from '../services/api';

const HOW = {
  duplicate_charge: [
    'Same item name, quantity and unit price appear more than once.',
    'Whether each occurrence was a separate, real service.',
  ],
  arithmetic_mismatch: [
    'Quantity × unit price was recalculated and compared with the line total.',
    'Discounts or taxes that may explain the difference.',
  ],
  missing_documentation: [
    'The item was compared with the discharge summary and other uploaded records.',
    'Records you did not upload. Absence here does not prove the service was not given.',
  ],
  consumable_markup: [
    'The unit price was compared with a benchmark of the same item and pack size.',
    'Brand, MRP and negotiated rates. Benchmarks are indicative, not price ceilings.',
  ],
  reference_price_deviation: [
    'The unit price was compared with a matched reference entry.',
    'Whether the reference applies to this patient, hospital and date.',
  ],
  no_reference_available: [
    'No exact product match was found in the loaded reference data.',
    'Everything about price: this is an unverified item, not a problem.',
  ],
};

export default function FindingDetails({ finding, onClose, auditId }) {
  if (!finding) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 p-4 xl:pointer-events-none xl:justify-end xl:bg-transparent xl:p-0">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl xl:pointer-events-auto xl:h-screen xl:max-h-screen xl:w-[34rem] xl:max-w-none xl:rounded-none xl:border-l xl:border-slate-200">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {finding.findingType !== 'no_reference_available' && <RiskBadge level={finding.riskLevel} />}
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {finding.findingCategoryLabel}
              </span>
              <span className="text-xs text-slate-500">
                Confidence: {Math.round(finding.confidence * 100)}%
              </span>
            </div>
            <h2 className="mt-2 text-xl font-bold text-navy-900">{finding.itemName}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-slate-700">
          <div>
            <h3 className="flex items-center gap-1.5 font-semibold text-navy-900">
              <Info className="h-4 w-4 text-teal-600" /> Plain-Language Explanation
            </h3>
            <p className="mt-1.5 leading-relaxed text-slate-600">
              {finding.aiExplanation || finding.description}
            </p>
          </div>

          {(finding.hospitalPrice !== null || finding.referencePrice !== null) && (
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Hospital Charge</p>
                <p className="font-bold text-navy-900">{formatINR(finding.hospitalPrice)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Reference Benchmark</p>
                <p className="font-bold text-teal-700">{formatINR(finding.referencePrice)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Difference</p>
                <p className="font-bold text-amber-700">
                  {formatINR(finding.priceDifference)}{' '}
                  {finding.percentageDifference !== null && `(${finding.percentageDifference}%)`}
                </p>
              </div>
            </div>
          )}

          <div>
            <h3 className="flex items-center gap-1.5 font-semibold text-navy-900">
              <FileCheck2 className="h-4 w-4 text-navy-700" /> Audit Evidence & Source
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
              {(finding.evidence || []).map((ev, idx) => (
                <li key={idx}>{ev}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-500">
              <strong>Source:</strong> {finding.referenceSource}
            </p>
            {finding.sources?.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {finding.sources.map((s, i) => (
                  <li key={i}>
                    <strong>Found in:</strong>{' '}
                    {s.documentId ? (
                      <a
                        className="font-semibold text-teal-700 underline"
                        target="_blank"
                        rel="noreferrer"
                        href={`${auditApi.documentFileUrl(auditId, s.documentId)}${/\.pdf$/i.test(s.documentName) ? `#page=${s.page}` : ''}`}
                      >
                        {s.documentName}, page {s.page}
                      </a>
                    ) : (
                      s.documentName
                    )}
                    {s.text && <span> · “{s.text}”</span>}
                  </li>
                ))}
              </ul>
            )}
            {finding.category === 'medicine' && (
              <Link
                to={`/medicines?q=${encodeURIComponent(finding.itemName)}`}
                className="mt-2 inline-block text-xs font-semibold text-teal-700 underline"
              >
                Compare prices for this medicine
              </Link>
            )}
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4">
            <h3 className="flex items-center gap-1.5 font-semibold text-teal-900">
              <HelpCircle className="h-4 w-4 text-teal-700" /> Questions to Ask the Hospital
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-teal-900">
              {(finding.suggestedQuestions || [finding.recommendation]).map((q, idx) => (
                <li key={idx}>{q}</li>
              ))}
            </ul>
          </div>
        </div>
        {auditId && <EvidencePanel auditId={auditId} findingId={finding._id} />}
        <section className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          <h3 className="font-semibold text-slate-900">How this was checked</h3>
          <p className="mt-1">
            {(HOW[finding.findingType] || ['A deterministic rule on the extracted bill data.'])[0]}
          </p>
          {HOW[finding.findingType] && (
            <p className="mt-1">
              <b>What we cannot tell:</b> {HOW[finding.findingType][1]}
            </p>
          )}
          <p className="mt-1">
            Risk shows how much a finding deserves a question. Confidence shows how sure the check is. They
            are separate.
          </p>
        </section>
      </div>
    </div>
  );
}
