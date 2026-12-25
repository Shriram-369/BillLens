# BillLens

## Medicine data (import once)

    cd backend
    npm run import:nppa                                   # rebuilds data/nppaCeiling2026.json from data/source/*.csv
    npm run import:medicines -- path/to/indian_medicine_data.csv   # needs MONGODB_URI; about 254k rows

After pulling this version, re-run the medicine import once: search-as-you-type needs the new `tokens` field.

The NPPA list is not yet checked against the gazette, and the brand file's source and licence are unknown, so it is not committed. Check both before real use.
 — AI-Powered Medical Bill Auditing System

> **Don't Just Pay Your Medical Bill. Understand It.**

BillLens is a full-stack MERN prototype that helps patients and families review hospital bills for potential duplicate charges, arithmetic mismatches, missing supporting documentation, and indicative consumable price deviations.

## Prerequisites
- Node.js v18+
- MongoDB Atlas connection string
- Google Gemini API key (optional — deterministic fallbacks run if omitted)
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
This project is an automated preliminary billing review prototype built for demonstration. All bundled reference prices and sample bills are synthetic demonstration data. Findings require verification with the hospital and do not constitute legal determinations of fraud or overcharging.
