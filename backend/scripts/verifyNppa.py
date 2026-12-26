"""Compare the bundled NPPA ceiling prices with an official PDF list and mark the rows that agree.
Usage: python3 scripts/verifyNppa.py <official.pdf> [more.pdf] --label "NPPA list dated dd.mm.yyyy" [--apply]
Without --apply nothing changes. Needs pdfplumber (pip install pdfplumber)."""
import argparse, csv, datetime, json, os, re

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'nppaCeiling2026.json')
norm = lambda s: re.sub(r'[^a-z0-9.%+]', '', str(s or '').lower().replace('gm', 'g')).strip('.')
key = lambda drug, form, unit: (norm(drug), norm(form), norm(unit))

def pdf_rows(path):
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables():
                for r in table:
                    c = [re.sub(r'\s+', ' ', x or '').strip() for x in r]
                    # Sl.No, Medicine, Dosage form and strength, Unit, Ceiling price, S.O. no, Date
                    if len(c) >= 7 and re.match(r'^\d+\.?$', c[0]):
                        try: price = float(c[4].replace(',', ''))
                        except ValueError: continue
                        yield {'drug': c[1], 'form': c[2], 'unit': c[3], 'price': price, 'so': c[5]}
            page.close()

def compare(ours, official):
    by = {}
    for o in official: by.setdefault(key(o['drug'], o['form'], o['unit']), []).append(o)
    out = []
    for r in ours:
        found = by.get(key(r['drug'], r['form'], r['unit']), [])
        # The order column in the official table cites the earlier order being revised, so only the price is compared.
        same = [o for o in found if abs(o['price'] - r['ceiling']) < 0.005]
        status = 'confirmed' if same else 'differs' if found else 'not_found'
        out.append((r, status, found))
    return out

def main():
    p = argparse.ArgumentParser(); p.add_argument('pdf', nargs='+'); p.add_argument('--label', required=True); p.add_argument('--apply', action='store_true')
    a = p.parse_args()
    data = json.load(open(DATA, encoding='utf-8'))
    official = [row for path in a.pdf for row in pdf_rows(path)]
    if not official: raise SystemExit('No price rows could be read from this PDF. Nothing changed.')
    result = compare(data['rows'], official)
    count = {s: sum(1 for _, st, _ in result if st == s) for s in ('confirmed', 'differs', 'not_found')}
    with open('nppa-verification.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(['no', 'drug', 'form', 'unit', 'our_price', 'our_order', 'status', 'official_prices_and_orders'])
        for r, st, found in result:
            w.writerow([r['no'], r['drug'], r['form'], r['unit'], r['ceiling'], r['order'], st, '; '.join(f"{o['price']} {o['so']}" for o in found)])
    print(f"Read {len(official)} official rows. {count}. Details: nppa-verification.csv")
    if a.apply:
        today = datetime.date.today().isoformat()
        for r, st, _ in result:
            r['verified'] = st == 'confirmed'
            r['verifiedAgainst'] = a.label if st == 'confirmed' else None
            r['verifiedOn'] = today if st == 'confirmed' else None
        data['meta']['verified'] = count['confirmed'] == len(result)
        with open(DATA, 'w', encoding='utf-8') as f: json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        print(f"Marked {count['confirmed']} rows as checked.")

if __name__ == '__main__': main()
