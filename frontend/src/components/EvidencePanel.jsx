import React, { useEffect, useState } from 'react';
import { auditApi } from '../services/api';

export default function EvidencePanel({ auditId, findingId }) {
  const [matches, setMatches] = useState(null);
  const [size, setSize] = useState(null);
  useEffect(() => {
    auditApi.getEvidence(auditId)
      .then((r) => setMatches(r.data.data.find((e) => e.findingId === findingId)?.matches || []))
      .catch(() => setMatches([]));
  }, [auditId, findingId]);
  if (!matches) return null;
  if (!matches.length) return <p className="mt-5 text-sm text-slate-500">No matching line was located on an uploaded bill image. This works for photos and scans, not typed text files or PDFs.</p>;
  const docId = matches[0].documentId, boxes = matches.filter((m) => m.documentId === docId);
  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-slate-900">On your bill</h3>
      <div className="relative mt-2 inline-block max-w-full overflow-hidden rounded-lg border border-slate-200">
        <img src={auditApi.documentFileUrl(auditId, docId)} alt="Uploaded bill with the flagged lines outlined" className="block max-w-full"
          onLoad={(e) => setSize({ w: e.target.naturalWidth, h: e.target.naturalHeight })} />
        {size && boxes.map((m, i) => (
          <div key={i} title={m.text} className="absolute rounded border-2 border-amber-500 bg-amber-300/30"
            style={{ left: `${(m.bbox.x0 / size.w) * 100}%`, top: `${(m.bbox.y0 / size.h) * 100}%`, width: `${((m.bbox.x1 - m.bbox.x0) / size.w) * 100}%`, height: `${((m.bbox.y1 - m.bbox.y0) / size.h) * 100}%` }} />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">{boxes.length} matching {boxes.length === 1 ? 'line' : 'lines'}. Position comes from OCR and may be slightly off.</p>
    </section>
  );
}
