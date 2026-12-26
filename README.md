# BillLens | Audit release candidate 1

BillLens helps families check an Indian hospital bill against the supporting documents from the same visit. Start with a charge, open its original page and take a precise question to the billing desk. A finding is a request for clarification. The software cannot establish fraud, determine medical necessity or approve a medicine substitution.

## Run locally

Use Node.js 24, npm and MongoDB 7. From the extracted BillLens folder run the following once.

    node setup.mjs

This runs `npm ci` in both apps, writes a random local signing secret and defaults to `mongodb://127.0.0.1:27017/billlens`. It preserves existing environment files. Start MongoDB locally or set `MONGODB_URI` in `backend/.env`. Keep the same database and JWT secret if upgrading an existing install. Back up the existing database before upgrading.

Start each service in its own terminal from the project root.

    npm --prefix backend run dev

    npm --prefix frontend run dev

Open [BillLens](http://localhost:5173), create a test account and choose **Analyze your bill**. Check [API readiness](http://localhost:5000/api/health/ready) if sign-in fails. Use localhost for both services. Gemini, Cloudinary and the extra brand import are optional.

## Try the four PDFs together

1. Select all four files in `examples/` in the same upload. A PIN is optional. Use `411001` to exercise the directory.
2. Choose the hospital bill as the primary document. Verify the bill date, amounts, document types and supporting notes. Set the paracetamol line to 10 individual tablets. For a synthetic MRP test, enter 90 per billed cannula pack. Review any highlighted items.
3. Run the audit. Expect six final lines, a subtotal of INR 11,630, discount of INR 130, and a printed and calculated total of INR 11,500. The separate INR 20 receipt stays outside the calculation.
4. Expand the estimate. The estimate is INR 9,700 and the increase is INR 1,800. MRI alone increased by INR 1,500. Review the repeated blood count and the MRI missing from the supporting note.
5. Ask BillLens `MRI Brain Plain`. A line lookup works locally. Open the evidence, download the PDF and edit the clarification letter. Use Profile to reopen or delete the audit.

The separate **Try a sample bill** button uses the original demonstration. Only that built-in audit can use the simulated rates in `referencePrices.json`. Re-extraction replaces edits when it succeeds. If you change a document type, run extraction again.

## How the review works

- Digital PDF pages go through PDF.js. Scans use local Tesseract with the included English model. A document can contain both. The defaults allow 10 files of 10 MB each, 150 pages per PDF and 15 image pages per PDF for OCR. Split larger or slow jobs. Check every extraction notice.
- Review is required before analysis. Typed notes remain editable. Confirm uncertain amounts, OCR and AI medicine readings against the originals. Enter one supporting item per line. Leave medicine units blank to skip a price check. Confirm tablets or capsules individually, even when the hospital charged by strip.
- Only the selected final bill and manual rows count. Audit other receipts by selecting them in Review and re-running. Estimates use exact grouped charge names. Missing or renamed items remain unmatched. The printed estimate total comes from extraction.
- Reconciliation uses integer paise and a one-rupee rounding tolerance. When the unadjusted subtotal fits better, the UI flags that tax and discounts may already be included. Duplicate candidates require the same document, description, category, quantities, amounts and service date or both dates missing. Repeated treatment can be legitimate.
- A missing note, missing benchmark and price difference are distinct outcomes. The risk labels rank questions for review. Confidence values are rule or reader estimates, not calibrated probabilities.
- Review writes use an owner-scoped database lease. The web client sends the review revision. A stale tab receives HTTP 409 and must reload. Existing ObjectId links and public session UUIDs both work.

## Medicine Intelligence

Search by brand, ingredient, common alias, chemical name, strength or composition. Scan a label or enter a barcode. Check and edit the extracted text before selecting a profile. Search works with the supplied data. Full profiles, uses, barcodes and regulatory checks have partial coverage.

The optional historical Indian brand index expands search. Review the [source notes](docs/DATA.md) and licence before distribution. Run these commands from the project root.

    npm --prefix backend run fetch:brands
    npm --prefix backend run import:medicines -- data/external/updated_indian_medicine_data.csv

Restart the API after import. The importer upserts by a stable product key. Legacy imports without that key need a duplicate review in staging before reimport. There is no need to clear the database.

**Pharmacy prices** come from private quotes and authorised feeds. An outlet address never establishes stock. A lower local quote must be in stock when recorded, no more than seven days old and within the same PIN or about 15 km between PIN centres. Prices may change and delivery fees are excluded. The bill compares the cost of enough whole packs for each line. Differences across rows should not be added together as guaranteed savings. Confirm alternatives with a pharmacist or prescriber.

To test an authorised feed, use the header in `docs/quotes-template.csv`. Validate before importing. Omit `--dry-run` to write validated rows.

    npm --prefix backend run import:quotes -- ../docs/quotes-template.csv --supplier "Provider name" --dry-run

## Optional AI and storage

Leave `GEMINI_DOCUMENT_PROCESSING=false` for local processing. To enable AI, configure a server-side `GEMINI_API_KEY`, set the switch to true, and choose models available to your account using `GEMINI_MODEL` and `GEMINI_VISION_MODEL`. Restart the API. Test with synthetic documents. Organisation approval, suitable data handling terms and user consent are essential before transmitting sensitive records.

Document consent is per audit. Gemini can receive unredacted images and partially redacted text, and can assist with extraction, explanations and letters. Text-only consent on the results page covers questions and explanations. The package scanner has a separate opt-in. Redaction cannot guarantee anonymity. No Google key belongs in frontend code. Cloudinary is an independent operator choice and uses authenticated assets. See [deployment and retention](docs/DEPLOY.md).

## Verify

    npm --prefix backend test
    npm --prefix frontend test
    node backend/tests/bench/run.js
    node backend/tests/bench/audit.js
    npm --prefix frontend run build

Use an isolated test database and a local API on port 5000 with AI and Cloudinary off for `node tests/e2e.mjs`. The integration suite creates synthetic accounts and data. The fixture results establish regression coverage only. Real patient deployment still requires human validation on representative redacted records, current regional references, privacy controls and operational testing.
