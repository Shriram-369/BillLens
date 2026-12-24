"""Automated accessibility scan (axe-core) of key pages in headless Firefox.
Needs: pip install selenium; npm i axe-core; env FIREFOX, GECKODRIVER (paths), AXE (path to axe.min.js).
Run with the API (:5000) and frontend (:5173) up. Automated checks find only part of the issues; also test with a keyboard and a screen reader."""
import os, time, json
from selenium import webdriver
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.common.by import By
o = Options(); o.add_argument('-headless')
if os.environ.get('FIREFOX'): o.binary_location = os.environ['FIREFOX']
d = webdriver.Firefox(options=o, service=Service(os.environ['GECKODRIVER']) if os.environ.get('GECKODRIVER') else None)
d.set_window_size(1366, 900); B = 'http://localhost:5173'; axe = open(os.environ['AXE']).read()
def scan(name):
    time.sleep(2); d.execute_script(axe)
    r = d.execute_async_script("const cb=arguments[arguments.length-1];axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa']}).then(r=>cb(r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,ex:v.nodes[0].target.join(' '),msg:v.nodes[0].failureSummary.split('\\n')[1]||''}))))")
    print(f'== {name}: {len(r)} issue types'); [print(' ', json.dumps(x)[:230]) for x in r]
def theme(t): d.execute_script(f"localStorage.setItem('theme','{t}')"); d.refresh()
d.get(B); theme('light'); scan('landing light'); theme('dark'); scan('landing dark')
d.get(B + '/analyze'); scan('sign-in dark'); theme('light'); scan('sign-in light')
d.find_element(By.NAME, 'email').send_keys(f'a{int(time.time())}@example.com'); d.find_element(By.NAME, 'password').send_keys('synthetic-password')
d.find_element(By.CSS_SELECTOR, 'button[value=register]').click(); time.sleep(2.5)
aid = d.execute_async_script("""const cb=arguments[arguments.length-1];(async()=>{const o={credentials:'include',method:'POST'};const a='http://localhost:5000/api/audits';
const id=(await (await fetch(a+'/demo',o)).json()).data._id;await fetch(a+'/'+id+'/extract',o);await fetch(a+'/'+id+'/analyze',o);cb(id)})()""")
d.get(f'{B}/audit/{aid}/results'); scan('results light'); theme('dark'); scan('results dark')
d.get(f'{B}/profile'); scan('profile dark')
d.quit()
