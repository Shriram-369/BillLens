import React, { useRef, useState } from 'react';
import { Camera, Upload, ScanBarcode, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { auditApi } from '../services/api';

export default function MedicineScanner({ onSelectKey, onSearchText }) {
  const fileRef = useRef(null);
  const [mode, setMode] = useState('photo'); // 'photo' | 'barcode'
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [aiConsent, setAiConsent] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [readText, setReadText] = useState('');
  React.useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const [scanResult, setScanResult] = useState(null);

  const onFilePick = (e) => {
    const picked = e.target.files?.[0];
    setError('');
    setScanResult(null);
    if (!picked) return;
    if (!['image/jpeg', 'image/png'].includes(picked.type)) {
      setError('Please choose a JPG or PNG photo of the medicine strip, box, or bottle.');
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      setError('Choose an image under 10 MB.');
      return;
    }
    setAiConsent(false);
    setFile(picked);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(picked));
  };

  const clearPhoto = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview('');
    setScanResult(null);
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const scanPhoto = async (e) => {
    e.preventDefault();
    setError('');
    setScanResult(null);
    if (!file) {
      setError('Choose a medicine package photo first.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('aiConsent', String(aiConsent));
      const r = await auditApi.scanMedicinePackage(fd);
      setScanResult(r.data.data);
      setReadText(r.data.data.extracted.searchQuery || '');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not read the package photo right now.');
    }
    setBusy(false);
  };

  const detectBarcodeFromFile = async (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError('');
    if (!('BarcodeDetector' in window)) {
      setError(
        'Automatic barcode reading is not supported in this browser. Type the printed barcode digits below.',
      );
      return;
    }
    try {
      const detector = new window.BarcodeDetector();
      const bitmap = await createImageBitmap(picked);
      const found = await detector.detect(bitmap);
      if (found?.[0]?.rawValue) {
        setBarcode(found[0].rawValue);
        onSearchText(found[0].rawValue, { barcode: found[0].rawValue });
      } else {
        setError('No barcode detected in that image. Try clearer lighting or type the number manually.');
      }
    } catch {
      setError('Could not decode barcode from image. Type the number manually.');
    }
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-navy-900">Scan medicine</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Upload a strip, box, bottle photo, or search by barcode.
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('photo');
                setError('');
              }}
              className={`rounded-md px-2.5 py-1 ${mode === 'photo' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'}`}
            >
              Photo
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('barcode');
                setError('');
              }}
              className={`rounded-md px-2.5 py-1 ${mode === 'barcode' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'}`}
            >
              Barcode
            </button>
          </div>
        </div>

        {mode === 'photo' ? (
          <form onSubmit={scanPhoto} className="mt-4 space-y-3">
            {!preview && (
              <label className="flex cursor-pointer justify-center gap-2 rounded-xl border p-2 text-sm font-semibold text-teal-800">
                <Camera size={18} />
                Take a photo
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  capture="environment"
                  onChange={onFilePick}
                  className="sr-only"
                />
              </label>
            )}
            {!preview ? (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-teal-600">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                  <Camera className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="mt-2 text-sm font-semibold text-navy-900">
                  Upload strip, box, or bottle photo
                </span>
                <span className="mt-0.5 text-xs text-slate-500">JPG or PNG · Camera supported on mobile</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png"

                  onChange={onFilePick}
                  className="sr-only"
                />
              </label>
            ) : (
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={preview}
                  alt="Selected medicine package"
                  className="mx-auto max-h-36 rounded-lg object-contain"
                />
                <button
                  type="button"
                  onClick={clearPhoto}
                  aria-label="Remove photo"
                  className="absolute right-3 top-3 rounded-full bg-white/90 p-1 text-slate-700 shadow-sm hover:text-red-700"
                >
                  <X className="h-4 w-4" />
                </button>
                <p className="mt-1 truncate text-center text-[11px] text-slate-500">{file?.name}</p>
              </div>
            )}

            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => setAiConsent(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
              />
              <span>
                Optional · Send this package image to Google Gemini for reading. Leave unchecked for local OCR
                on the BillLens server. Crop out any personal details.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || !file}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Reading package…' : 'Identify medicine'}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (barcode.trim().length >= 4) onSearchText(barcode.trim(), { barcode: barcode.trim() });
              }}
              className="space-y-2.5"
            >
              <label className="block text-xs font-medium text-slate-700">
                Enter GTIN / EAN barcode number
                <input
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 32))}
                  placeholder="e.g. 8901234567890"
                  inputMode="numeric"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </label>
              <button
                type="submit"
                disabled={barcode.trim().length < 4}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-navy-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <ScanBarcode className="h-4 w-4" aria-hidden="true" />
                Look up barcode
              </button>
            </form>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              Read barcode from photo (browser support required)
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={detectBarcodeFromFile}
                className="sr-only"
              />
            </label>
            <p className="text-[11px] text-slate-500">
              Barcode lookup matches entries where a GTIN/EAN barcode has been recorded in the catalog.
            </p>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </p>
        )}

        {scanResult && (
          <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/60 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-teal-900">
              {scanResult.extracted.uncertain ? (
                <AlertTriangle className="h-4 w-4 text-amber-700" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-teal-700" />
              )}
              <span>Confirm extracted details</span>
              <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] text-slate-600">
                Confidence {Math.round((scanResult.extracted.confidence || 0) * 100)}%
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
              {scanResult.extracted.brandName && (
                <div>
                  <dt className="text-slate-500">Brand</dt>
                  <dd className="font-medium">{scanResult.extracted.brandName}</dd>
                </div>
              )}
              {scanResult.extracted.genericName && (
                <div>
                  <dt className="text-slate-500">Generic</dt>
                  <dd className="font-medium">{scanResult.extracted.genericName}</dd>
                </div>
              )}
              {scanResult.extracted.composition && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Composition</dt>
                  <dd className="font-medium">{scanResult.extracted.composition}</dd>
                </div>
              )}
              {scanResult.extracted.manufacturer && (
                <div>
                  <dt className="text-slate-500">Manufacturer</dt>
                  <dd className="font-medium">{scanResult.extracted.manufacturer}</dd>
                </div>
              )}
              {scanResult.extracted.dosageForm && (
                <div>
                  <dt className="text-slate-500">Form</dt>
                  <dd className="font-medium capitalize">{scanResult.extracted.dosageForm}</dd>
                </div>
              )}
              {scanResult.extracted.releaseType && (
                <div>
                  <dt>Release</dt>
                  <dd>{scanResult.extracted.releaseType}</dd>
                </div>
              )}
            </dl>
            <label className="mt-3 block">
              Check or edit the search text
              <input
                value={readText}
                className="mt-1 w-full rounded border p-2"
                onChange={(e) => setReadText(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="mt-2 font-semibold text-teal-700 underline"
              disabled={!readText.trim()}
              onClick={() => onSearchText(readText.trim())}
            >
              Search edited text
            </button>
            {scanResult.extracted.notes && (
              <p className="mt-1.5 text-amber-800">{scanResult.extracted.notes}</p>
            )}
            {scanResult.matches?.length > 0 && readText === scanResult.extracted.searchQuery ? (
              <div className="mt-3 space-y-1.5">
                <p className="font-semibold text-navy-900">Possible matches — select one to open profile:</p>
                {scanResult.matches.slice(0, 4).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => onSelectKey(m.key)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left transition hover:border-teal-600"
                  >
                    <span className="block font-semibold text-navy-900">{m.title}</span>
                    <span className="block text-[11px] text-slate-500">
                      {m.dosageForm} · matched via {m.matchedVia}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-slate-600">Check the text above and try a shorter search if needed.</p>
              </div>
            )}
            <p className="mt-2 text-[10px] text-slate-500">{scanResult.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}
