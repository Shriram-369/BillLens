import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import ProgressStepper from '../components/ProgressStepper';
import FileUploader from '../components/FileUploader';
import { auditApi } from '../services/api';

export default function AnalyzePage() {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);

  const [statusMessage, setStatusMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  useEffect(() => { auditApi.health().then((r) => setAiAvailable(Boolean(r.data.services?.documentAi))).catch(() => {}); }, []);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');

    if (files.length === 0) {
      setError('Please add at least one document (a hospital bill is the most useful).');
      return;
    }

    try {
      setLoading(true);
      setStatusMessage('Creating secure audit session...');
      const sessionRes = await auditApi.createSession(aiConsent);
      const sessionId = sessionRes.data.data.sessionId;

      setStatusMessage('Uploading documents...');
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));

      await auditApi.uploadDocuments(sessionId, formData, (evt) => {
        if (evt.total) {
          setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      });

      setStatusMessage('Running OCR and structuring bill items...');
      await auditApi.extractData(sessionId);

      navigate(`/audit/${sessionId}/review`);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.message ||
          'Failed to process documents. Check backend connection.'
      );
    } finally {
      setLoading(false);
      setStatusMessage('');
      setUploadProgress(0);
    }
  };

  const handleRunDemo = async () => {
    setError('');
    try {
      setLoading(true);
      setStatusMessage('Loading synthetic demo hospital bill & discharge summary...');
      const demoRes = await auditApi.createDemoSession();
      const sessionId = demoRes.data.data.sessionId;

      setStatusMessage('Extracting synthetic demo documents...');
      await auditApi.extractData(sessionId);

      navigate(`/audit/${sessionId}/review`);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Failed to start demo session. Ensure backend and MongoDB are running.'
      );
    } finally {
      setLoading(false);
      setStatusMessage('');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <ProgressStepper currentStep={0} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Upload Medical Documents</h1>
          <p className="mt-1 text-sm text-slate-600">
            All files uploaded here are grouped into a single audit session.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={handleRunDemo}
          className="inline-flex items-center gap-2 rounded-lg border border-teal-600 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" /> Try Synthetic Demo Bill
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleAnalyze} className="space-y-6">
        <FileUploader
          label="Your documents"
          description="Drop everything together: hospital bill, discharge summary, pharmacy bills, estimates, prescriptions or test reports (PDF, JPG, PNG). BillLens works out what each one is, and you can correct it on the next screen."
          required
          files={files}
          onChange={setFiles}
        />

        {aiAvailable ? (
          <label className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
            <input type="checkbox" className="mt-1" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} />
            <span><b className="text-navy-900">Use Google Gemini to read scans, photos and handwriting.</b> Images of those pages are sent to Google as they are, including any names on them. Typed PDF text has identity lines removed first. Leave this unticked to keep everything on this server; scans are then read by basic OCR, which cannot read handwriting.</span>
          </label>
        ) : <p className="text-sm text-slate-600">AI reading is off on this server. Documents stay here; scans and photos are read with basic OCR.</p>}

        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-medium text-navy-900">{statusMessage}</p>
            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-teal-600 transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-50"
          >
            {loading ? 'Processing...' : 'Extract & Review Bill Data'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
