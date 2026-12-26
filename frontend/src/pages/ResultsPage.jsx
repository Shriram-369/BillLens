import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Download, Mail, AlertCircle } from 'lucide-react';
import ProgressStepper from '../components/ProgressStepper';
import LoadingSpinner from '../components/LoadingSpinner';
import SummaryCard from '../components/SummaryCard';
const RiskChart = React.lazy(() => import('../components/RiskChart'));
import ReviewSummary from '../components/ReviewSummary';
import BillPrices from '../components/BillPrices';
const PriceComparison = React.lazy(() => import('../components/PriceComparison'));
import FindingsTable from '../components/FindingsTable';
import FindingDetails from '../components/FindingDetails';
import AskPanel from '../components/AskPanel';
import { auditApi } from '../services/api';
import { formatINR } from '../utils/formatters';

export default function ResultsPage() {
  const { id } = useParams();
  const [pin, setPin] = useState(() => sessionStorage.getItem('area-' + id) || '');
  useEffect(() => {
    sessionStorage.setItem('area-' + id, pin);
  }, [pin, id]);
  const [charts, setCharts] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');
  const [selectedFinding, setSelectedFinding] = useState(null);

  useEffect(() => {
    const loadResults = async () => {
      try {
        const res = await auditApi.getFindings(id);
        setData(res.data.data);
      } catch (err) {
        setError(err.response?.data?.error || 'Could not load audit findings.');
      } finally {
        setLoading(false);
      }
    };
    loadResults();
  }, [id]);

  if (loading) return <LoadingSpinner message="Loading audit results dashboard..." />;
  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-red-700">
        <AlertCircle className="mx-auto h-8 w-8" />
        <p className="mt-2 font-medium">{error}</p>
      </div>
    );
  }

  const { session, itemsCount, categoryBreakdown, findings: allFindings } = data;
  const findings = allFindings.filter((f) => f.findingType !== 'no_reference_available');
  const gaps = allFindings.filter((f) => f.findingType === 'no_reference_available');
  const highCount = findings.filter((f) => f.riskLevel === 'high').length;
  const mediumCount = findings.filter((f) => f.riskLevel === 'medium').length;
  const lowCount = findings.filter((f) => f.riskLevel === 'low').length;

  const filteredFindings =
    filter === 'coverage'
      ? gaps
      : filter === 'all'
        ? findings
        : findings.filter((f) => f.riskLevel === filter);

  return (
    <div className={`mx-auto max-w-7xl px-4 py-10 sm:px-6 ${selectedFinding ? 'xl:pr-[35rem]' : ''}`}>
      <ProgressStepper currentStep={2} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Audit results</h1>
          <p className="mt-1 text-sm text-slate-600">
            {session.hospitalName || 'Hospital'} • Bill #{session.billNumber || 'N/A'} •{' '}
            {session.patientName || 'Patient'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link className="text-sm font-semibold text-teal-700" to={`/audit/${id}/review`}>
            Edit bill
          </Link>
          <a
            href={auditApi.getReportDownloadUrl(id) + (pin ? '?pin=' + pin : '')}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Download PDF Report
          </a>
          <Link
            to={`/audit/${id}/letter`}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Mail className="h-4 w-4" /> Generate Clarification Letter
          </Link>
        </div>
      </div>

      <div
        className={`mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 ${selectedFinding ? 'lg:grid-cols-3' : 'lg:grid-cols-6'}`}
      >
        <SummaryCard title="Total Bill" value={formatINR(session.totalAmount)} accent="navy" />
        <SummaryCard title="Items Analyzed" value={itemsCount} accent="navy" />
        <SummaryCard title="Findings" value={findings.length} accent="teal" />
        <SummaryCard title="High Risk" value={highCount} accent="red" />
        <SummaryCard title="Medium Risk" value={mediumCount} accent="amber" />
        <SummaryCard title="Low Risk" value={lowCount} accent="teal" />
      </div>

      <ReviewSummary review={data.review} id={id} demo={session.isDemo} />
      <BillPrices id={id} pin={pin} setPin={setPin} />
      <details
        open={charts}
        onToggle={(e) => setCharts(e.currentTarget.open)}
        className="panel mb-6 min-w-0 overflow-hidden"
      >
        <summary className="cursor-pointer font-semibold">Charge breakdown &amp; risk charts</summary>
        {charts && (
          <React.Suspense fallback={<p>Loading charts…</p>}>
            <div className="mt-6 space-y-6">
              <RiskChart findings={findings} categoryBreakdown={categoryBreakdown} />
              <PriceComparison findings={findings} />
            </div>
          </React.Suspense>
        )}
      </details>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-navy-900">
          Detailed Audit Findings{' '}
          <span className="text-xs font-normal text-slate-500">(Click any row for full evidence)</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {['all', 'high', 'medium', 'low', ...(gaps.length ? ['coverage'] : [])].map((lvl) => (
            <button
              key={lvl}
              onClick={() => setFilter(lvl)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === lvl
                  ? 'bg-navy-900 text-white'
                  : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {lvl === 'coverage'
                ? 'No reference (' + gaps.length + ')'
                : lvl === 'all'
                  ? 'All Findings'
                  : `${lvl} Risk`}
            </button>
          ))}
        </div>
      </div>

      <FindingsTable findings={filteredFindings} onSelect={setSelectedFinding} />

      <p className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-4 text-xs text-slate-600">
        <strong>Disclaimer:</strong> This report is an automated preliminary billing review. It is not a legal
        determination of overcharging, fraud, or medical necessity. Reference prices may have specific
        eligibility and applicability conditions. All flagged items should be verified with the hospital and
        relevant authorities.
      </p>

      <AskPanel auditId={id} />
      <FindingDetails auditId={id} finding={selectedFinding} onClose={() => setSelectedFinding(null)} />
    </div>
  );
}
