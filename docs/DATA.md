# Reference data and interpretation

## Snapshot inventory

| Data | Coverage in this release | How BillLens uses it |
| --- | --- | --- |
| [CGHS October 2025 rate circular hosted by ESIC](https://esic.gov.in/attachments/circularfile/CGHS_rates_applicable_for_treatment_at_healthcare_organisation_English_1767682307.pdf) | 1,998 codes in the supplied rate table, nine numeric cells each | The new page index links each code to the three city tables. Exact codes, unique normalised labels and limited aliases qualify. From the effective date, a difference above 35% of the highest matched semi-private benchmark raises a review question. Scheme eligibility and hospital terms still need verification. |
| NPPA ceiling file supplied in the source archive | 935 rows, 432 unrevised tablet or capsule rows with comparison keys | An automatic medicine comparison requires a supported formulation, confirmed individual quantity, applicable date and unambiguous ceiling. Rates exclude tax. The existing GST assumptions are screening allowances. Verify the actual order with [Pharma Sahi Daam](https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine). Verification labels come from the supplied file. |
| NPPA notified retail data | 68 manufacturer-specific rows | Displayed separately with sources. These cannot establish a universal retail price. |
| [Jan Aushadhi product list](https://janaushadhi.gov.in/product-portfolio/product-mrp-list) | Supplied 21 December 2026 snapshot, 2,453 rows, 1,158 with parsed formulation, pack count and MRP | Whole-pack cost for a supported medicine. The list stops contributing to savings after 180 days. Zero or unreadable prices do not count. |
| PMBJP directory | Supplied 12 October 2026 snapshot, 20,681 outlets | Approximate PIN-centre distances only. Verify outlet details, current stock and price directly. |
| [Drugs@FDA data files](https://www.fda.gov/drugs/drug-approvals-and-databases/drugsfda-data-files) | New 21 December 2026 snapshot, 8,517 filtered US product rows | Separate examples matched by ingredient, strength and ordinary oral tablet or capsule form. The US records cannot establish approval of the Indian product. An absent record leaves status unknown. |
| Curated summaries | 33 ingredient groups in medicineKnowledge.js | Educational use and safety notes, subject to clinical review. A catalogue hit alone supplies no clinical guidance. |

The Maharashtra package lists reviewed did not give a consistent rate for every shared code. No current PM-JAY package pricing or Maharashtra-wide survey markup threshold is inferred for real bills. Compare a consumable to the MRP on the matching billed pack. Do not interpret a missing rate as a clean price check. The built-in demo has simulated examples.

The [historical source notes](../backend/data/source/HISTORY_SOURCES.md) describe the comparison snapshots, including the inferred date of the older NPPA file. Only the primary bill is audited at a time. An estimate change can reflect different services, quantities, tax or discounts. It is not recoverable expenditure.

## Rebuild the two added evidence files

From the backend folder, use Python 3 and Poppler with the CGHS circular above and the [FDA archive](https://www.fda.gov/media/89850/download).

    python3 scripts/buildEvidence.py CGHS.pdf DrugsAtFDA.zip

The builder checks the raw file digests before extracting. A later download may be a new edition. Preserve each source release, verify the layout and sample records, review the source terms and update the pins, dates, tests and release notes together. The CGHS check verifies the numbers against the PDF, leaving the supplied descriptions and matching rules subject to review. FDA rows require NDA or ANDA, an approved original application, marketing status 1 or 2, a plain oral form, one simple active ingredient and a numeric strength. An application date is distinct from the date a specific presentation entered the market.

## Optional brand and pharmacy data

The [Indian brand source](https://github.com/junioralive/Indian-Medicine-Dataset) is fetched separately. The tested file contained 253,973 input listings, including discontinued products and duplicates. Brand listing prices are historical. The downloader checks the snapshot fingerprint before replacing a download. For a separately licensed CSV, review the importer column mapping and use the import command with that path. Include the appropriate attribution and review redistribution rights before publishing.

A pharmacy feed requires permission from the provider. Supply one row per quote using the [CSV header](quotes-template.csv). Use an explicit generic formulation including strength and form, a product name, a shop name, channel local or online, a six-digit local PIN, positive integer pack count, pack price in INR, yes or no for stock, and an observation date in YYYY-MM-DD format. The newest observation replaces older stock information for the same offering. Older prices remain available in history. User quotes are account-private.

## Release checks

The six small parser fixtures and thirteen deterministic audit cases are synthetic. The four demonstration PDFs can be regenerated using `node backend/scripts/createExamples.js`. The integration test exercises classification, isolated totals, source links, UUID and ObjectId access, stale updates, private prices and report download. Measure accuracy separately on consented, de-identified documents from multiple hospitals, with manual ground truth for dates, amounts, units, repeated procedures, missing documentation and price eligibility. Track wrong matches and missed eligible lines separately.
