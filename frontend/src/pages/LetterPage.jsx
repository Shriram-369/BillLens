import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ProgressStepper from '../components/ProgressStepper';
import LoadingSpinner from '../components/LoadingSpinner';
import LetterEditor from '../components/LetterEditor';
import { auditApi } from '../services/api';

export default function LetterPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [letter, setLetter] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchLetter = async () => {
      try {
        const res = await auditApi.generateLetter(id);
        setLetter(res.data.data.letter);
      } catch (err) {
        setError(err.response?.data?.error || 'Could not generate clarification letter.');
      } finally {
        setLoading(false);
      }
    };
    fetchLetter();
  }, [id]);

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const res = await auditApi.downloadLetterPdf(id, letter);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `BillLens-Clarification-Letter-${id.slice(0, 8)}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to download PDF letter.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return <LoadingSpinner message="Drafting polite billing clarification letter..." />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <ProgressStepper currentStep={3} />

      <div className="mb-5">
        <Link
          to={`/audit/${id}/results`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Audit Dashboard
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <LetterEditor
        value={letter}
        onChange={setLetter}
        onDownloadPdf={handleDownloadPdf}
        downloading={downloading}
      />
    </div>
  );
}
