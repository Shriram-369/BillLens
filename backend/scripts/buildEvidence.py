"""Reproduce the page index and US product extract from the pinned government downloads.
Usage: python3 scripts/buildEvidence.py CGHS.pdf DrugsAtFDA.zip
Run from backend. Requires Poppler pdftotext.
"""
import csv,io,json,gzip,re,zipfile,hashlib,subprocess,sys
from pathlib import Path
base=Path(__file__).resolve().parents[1]/'data'/'source'
def save(name,body):
    raw=json.dumps(body,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()
    (base/name).write_bytes(gzip.compress(raw,mtime=0))
def verify(file,digest):
    if hashlib.sha256(Path(file).read_bytes()).hexdigest()!=digest:
        raise ValueError('Unexpected snapshot. Validate the new edition and change the manifest before rebuilding.')
def cghs(file):
    verify(file,'85a56151184d0862a3be8cf61f1020286a9966bddd88d06328b1216f15fd4eaf')
    pages=subprocess.check_output(['pdftotext','-layout',file,'-']).decode().split('\f')
    original=json.load(gzip.open(base/'cghs_rates_2025.json.gz'))
    observed={}
    for page,section in enumerate(pages,1):
        for line in section.splitlines():
            m=re.search(r'\b([A-Z]{2}\d{3})\b',line)
            if m:
                observed.setdefault(m[1],[]).append([page,line[m.end():]])
    index={}
    for r in original:
        code=r['code']
        seen=observed.get(code,[])
        if len(seen)!=3:continue
        verified=[]
        for (page,line),name,(lo,hi) in zip(seen,['tier1_x_city','tier2_y_city','tier3_z_city'],[(7,111),(112,214),(215,320)]):
            amounts=[r['tiers'].get(name,{}).get(k) for k in ('rate_non_nabh','rate_nabh','rate_super_speciality')]
            if not (lo<=page<=hi and all(type(a)==int and a>0 for a in amounts)): break
            if not re.search(r'(?<![.\d])'+r'\s+'.join(map(str,amounts))+r'(?![.\d])',line):break
            verified.append(page)
        if len(verified)==3:index[code]=verified
    if len(index)<1000:raise ValueError('Unexpected CGHS coverage')
    print('CGHS',len(index),len(original),'unmatched aliases',set('LB012 LB124 LB123 LB125 LB161 LB122 LB070 LB058 LB001 CI001 RI001 RI034 RI020 RI062 RI089 RI090 AG045'.split())-index.keys())
    save('cghs_checked_pages.json.gz',index)
def us(file):
    verify(file,'f96ca64661edb19972a4f521977d36abd20a652e1169dbcc45ee37b4019c1b53')
    z=zipfile.ZipFile(file)
    def rows(name):
        with z.open(name+'.txt') as f:
            yield from csv.DictReader(io.TextIOWrapper(f,'cp1252',errors='replace'),delimiter='\t',quoting=csv.QUOTE_NONE)
    status={(r['ApplNo'],r['ProductNo']):r['MarketingStatusID'] for r in rows('MarketingStatus') if r['MarketingStatusID'] in ('1','2')}
    approved={r['ApplNo']:r['SubmissionStatusDate'][:10] for r in rows('Submissions') if r['SubmissionType']=='ORIG' and r['SubmissionStatus']=='AP' and r['SubmissionNo']=='1'}
    apps={r['ApplNo']:[r['ApplType'],r['SponsorName']] for r in rows('Applications') if r['ApplType'] in ('NDA','ANDA')}
    products=[]
    for r in rows('Products'):
        key=(r['ApplNo'],r['ProductNo'])
        if key not in status or key[0] not in approved or key[0] not in apps: continue
        if r['Form'] not in ('TABLET;ORAL','CAPSULE;ORAL'):continue
        if not re.fullmatch(r'[A-Z][A-Z -]+',r['ActiveIngredient']) or not re.fullmatch(r'\d*\.?\d+(?:MG|MCG|G)',r['Strength']):continue
        products.append([*key,*apps[key[0]],r['DrugName'],r['ActiveIngredient'],r['Strength'],r['Form'].split(';')[0],approved[key[0]]])
    if len(products)<1000:raise ValueError('Unexpected US data coverage')
    print('US application product rows',len(products))
    save('us_oral_products.json.gz',products)
if __name__=='__main__':
    cghs(sys.argv[1]);us(sys.argv[2])
