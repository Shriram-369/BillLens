"""Rebuild bundled Kendra and PIN data.
Usage: python3 scripts/buildReferenceData.py <dir of per-state PMBJP Kendra PDFs> <indiapins pins.json.bz2>
Needs pdfplumber. Operator names in the official list are personal data and are not kept."""
import bz2, glob, gzip, json, os, re, sys, statistics
import pdfplumber

kdir, pins_file = sys.argv[1], sys.argv[2]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
clean = lambda s: re.sub(r'\s+', ' ', s or '').strip()
rows, seen = [], set()
for f in sorted(glob.glob(os.path.join(kdir, '*.pdf'))):
    with pdfplumber.open(f) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables():
                for r in table:
                    if len(r) < 7 or not clean(r[1]).startswith('PMBJK'):
                        continue
                    code, state, district, pin, address = clean(r[1]).replace(' ', ''), clean(r[3]), clean(r[4]), re.sub(r'\D', '', r[5] or ''), clean(r[6])
                    if len(pin) == 6 and code not in seen:
                        seen.add(code); rows.append([code, state, district, pin, address])
            page.close()
    print(os.path.basename(f), len(rows), flush=True)
pts = {}
with bz2.open(pins_file, 'rt') as fh:
    text = fh.read()
dec, i, records = json.JSONDecoder(), 0, []
while i < len(text):
    while i < len(text) and text[i] in ' \r\n\t,': i += 1
    if i >= len(text): break
    v, i = dec.raw_decode(text, i)
    records.extend(v if isinstance(v, list) else [v])
for r in records:
    low = {k.lower(): v for k, v in r.items()}
    try:
        pin = str(int(low['pincode'])); lat = float(low['latitude']); lng = float(low['longitude'])
    except (KeyError, ValueError, TypeError):
        continue
    if 6 <= lat <= 37.5 and 68 <= lng <= 97.5:
        pts.setdefault(pin, []).append((lat, lng))
points = {p: [round(statistics.median(x[0] for x in v), 4), round(statistics.median(x[1] for x in v), 4)] for p, v in pts.items()}
with gzip.GzipFile(os.path.join(out, 'kendras.json.gz'), 'wb', mtime=0) as g:
    g.write(json.dumps({'asOf': '2026-10-12', 'source': 'PMBJP "Locate Kendra" state lists, janaushadhi.gov.in', 'rows': rows}, separators=(',', ':')).encode())
with gzip.GzipFile(os.path.join(out, 'pinPoints.json.gz'), 'wb', mtime=0) as g:
    g.write(json.dumps(points, separators=(',', ':')).encode())
print('kendras', len(rows), 'pins', len(points), 'records', len(records), 'sample keys', list(records[0])[:12])
