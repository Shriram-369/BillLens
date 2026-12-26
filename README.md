# BillLens — AI-Powered Medical Bill Auditing System

> **Don't Just Pay Your Medical Bill. Understand It.**

BillLens is a full-stack MERN prototype that helps patients and families review hospital bills for potential duplicate charges, arithmetic mismatches, missing supporting documentation, and indicative consumable price deviations.

## AI reading and privacy
| Page type | Read by |
|---|---|
| Digital PDF page | `pdf-parse`, on your server |
| Scanned PDF page, photo | Gemini Vision, only if enabled and consented |
| Fallback | Tesseract (optional dependency; `TESSERACT_ENABLED=false` turns it off) |

Nothing from a document goes to Google unless **both** `GEMINI_DOCUMENT_PROCESSING=true` is set and the person ticks the box for that audit. Text sent is stripped of identity lines (best effort, not a guarantee). **Images are sent whole.** The API call is sent inline; the Files API is not used.

Before enabling it, read the current [Gemini API terms](https://ai.google.dev/gemini-api/terms):
- Unpaid use: Google may use content to improve products, human reviewers may read it, and you are told not to submit sensitive or personal information. Use only synthetic documents there.
- Paid use: prompts are not used to improve products, but are logged for a limited period.
- The terms bar use in clinical practice or to provide medical advice. Get advice on how this applies to your product.

Indian law (DPDP Act) obligations are not covered by this code.

## Review before audit
Every line keeps its document, page and printed text. Lines that fail quantity × unit price, are handwritten or uncertain, or have missing numbers must be confirmed. Every medicine read from a prescription or note must be confirmed, however it was read. The server refuses to run the audit (HTTP 409) until then.

## Medicine comparison
Two products are compared only if every ingredient, strength, form (tablet or capsule) and release type match (`services/composition.js`). Anything not fully understood is left out. No substitution is ever approved.

| Data | Contents | Limits |
|---|---|---|
| Jan Aushadhi MRP list, 21 Dec 2026 | 2,453 products | Not every name can be matched automatically. Copied from a public GitHub project that mirrors the PMBI list |
| NPPA ceiling prices | 935 rows | Not verified against the gazette |
| NPPA notified retail prices | 68 rows from 3 notifications (31 Jul, 27 Aug, 2 Nov 2026) | Transcribed from the NPPA PDFs by an AI tool: **check before relying**. Far from complete |
| Kendra list, 12 Oct 2026 | All-state PMBJP lists, via a public GitHub mirror | Operator names removed. No stock data |
| PIN code points | From the `indiapins` Python package | Distances are approximate. Check the licence before distributing |
| Brand products (~254k) | junioralive/Indian-Medicine-Dataset (MIT) | Old listing prices, origin of prices unclear. Most rows list at most two ingredients |

Online and local prices come only from quotes users record, or a feed a pharmacy agrees to share (`npm run import:quotes -- feed.csv`). Pharmacy sites are linked, not scraped.

### Load the brand data (once, and again after this version)
    cd backend
    npm run fetch:brands
    npm run import:medicines -- data/external/updated_indian_medicine_data.csv   # needs MONGODB_URI

Without this step, Jan Aushadhi, NPPA and Kendra results still work; brand names do not.

## Prerequisites
- Node.js 22.13 or newer
- MongoDB Atlas connection string
- Google Gemini API key with billing enabled (optional; see "AI reading and privacy")
- Cloudinary credentials (optional — local temp storage used if omitted)

## 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MONGODB_URI and GEMINI_API_KEY
npm run dev
```

Verify backend health at `http://localhost:5000/api/health`.

## 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

## 3. End-to-End Hackathon Demo Flow
1. Click **Analyze Your Bill** on the landing page.
2. Upload your own PDF/JPG/PNG medical documents, or click **Try Synthetic Demo Bill** to load the bundled synthetic hospital bill and discharge summary (`backend/data/demo/`).
3. Review and edit the extracted line items on `/audit/:id/review`.
4. Click **Run Medical Bill Audit** to execute the deterministic rule engine + Gemini plain-language explanations.
5. Inspect the dashboard charts, filter findings by risk level, click any row for evidence, download the **PDF Audit Report**, and open the **Clarification Letter Generator** to edit and export a polite hospital inquiry letter.

## Important Disclaimer
This project is an automated preliminary billing review prototype built for demonstration. The sample bills and `referencePrices.json` are synthetic demonstration data; the medicine price datasets are described above and are unverified. Findings require verification with the hospital and do not constitute legal determinations of fraud or overcharging.

## Price age, history and checks
- **Savings** use only dated prices: a Jan Aushadhi list up to 180 days old, or a shop price up to 90 days old. Brand dataset prices are undated and never count. These limits are in `backend/services/freshness.js`.
- **History:** keep each new PMBI list in `backend/data/source/janaushadhi_product_mrp_list_YYYY-MM-DD.csv`; the newest is current, older ones show as history.
- **Re-import brands after upgrading**, because ingredient naming rules changed: `npm run import:medicines -- data/external/updated_indian_medicine_data.csv`
- **Pharmacy feed** (only from a pharmacy that has agreed in writing): `npm run import:quotes -- feed.csv --supplier "Name" --dry-run`, then without `--dry-run`.
- **Check NPPA ceilings** against an official PDF: `python3 scripts/verifyNppa.py list.pdf --label "NPPA list dated dd.mm.yyyy"`, review `nppa-verification.csv`, then add `--apply`.
