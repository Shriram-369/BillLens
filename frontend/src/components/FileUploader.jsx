import React, { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import DocumentCard from './DocumentCard';

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'text/plain'];
const MAX_BYTES = 10 * 1024 * 1024;

export default function FileUploader({ label, description, required = false, files = [], onChange }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = (incoming) => {
    setError('');
    const valid = [];
    for (const file of Array.from(incoming)) {
      if (!ALLOWED.includes(file.type)) {
        setError(`"${file.name}" is not a supported format (PDF, JPG, PNG).`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" exceeds the 10 MB size limit.`);
        continue;
      }
      if (!file.size || files.length + valid.length >= 10) {
        setError('Choose up to 10 nonempty files.');
        continue;
      }
      if (
        [...files, ...valid].some(
          (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified,
        )
      ) {
        setError('This file has already been added.');
        continue;
      }
      valid.push(file);
    }
    if (valid.length > 0) {
      onChange([...files, ...valid]);
    }
  };

  return (
    <div className="panel">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-navy-900">
            {label}{' '}
            {required ? (
              <span className="text-xs font-medium text-red-600">*</span>
            ) : (
              <span className="text-xs font-normal text-slate-400">(Optional)</span>
            )}
          </h3>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
      </div>

      <div
        tabIndex={0}
        role="button"
        aria-label="Choose documents"
        onKeyDown={(e) => {
          if (['Enter', ' '].includes(e.key)) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`dropzone cursor-pointer rounded-xl border-2 border-dashed px-4 py-16 text-center transition ${
          dragOver ? 'border-teal-600 bg-teal-50/50' : 'border-slate-300 bg-slate-50 hover:border-navy-700'
        }`}
      >
        <UploadCloud className="mx-auto h-12 w-12 text-teal-700" />
        <p className="mt-4 text-base font-semibold text-slate-700">
          Drag & drop files here, or <span className="text-teal-700 underline">browse</span>
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          PDF, JPG, PNG or TXT · 10 MB per file · 10 files max
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.txt"
          className="hidden"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {error && <p className="mt-4 text-base font-semibold text-red-600">{error}</p>}

      {files.length > 0 && (
        <div className="mt-3 space-y-2">
          {files.map((file, idx) => (
            <DocumentCard
              key={`${file.name}-${idx}`}
              file={file}
              onRemove={() => onChange(files.filter((_, i) => i !== idx))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
