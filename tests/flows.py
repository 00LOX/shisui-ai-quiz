"""Requires Python Playwright, Pillow and Chromium. Run with python tests/flows.py. Starts its own 127.0.0.1:4173 server."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import io
import json
import threading
import shutil
import zipfile
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
URL = 'http://127.0.0.1:4173/'
B = json.loads((ROOT/'bank.js').read_text().splitlines()[0].split('=',1)[1])
errors = []
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def new(browser, legacy=None, width=1024, height=650):
    c = browser.new_context(viewport={'width':width,'height':height}, has_touch=True,
                            device_scale_factor=2, is_mobile=True, service_workers='block')
    c.grant_permissions(['clipboard-write','clipboard-read'])
    p = c.new_page()
    p.set_default_timeout(6000)
    p.on('pageerror',lambda err: errors.append(str(err)))
    p.goto(URL)
    if legacy is not None:
        p.evaluate("old=>localStorage.setItem('aiRecords',JSON.stringify(old))",legacy)
        p.reload()
    p.wait_for_selector('#begin')
    return p

def click(p, selector):
    p.locator(selector).first.click()

def pick(p, value):
    for ch in value:
        click(p,f'[data-choice="{ord(ch)-65}"]')
    go=p.locator('#go')
    assert go.is_enabled()
    pos=go.bounding_box()
    go.click()
    assert p.locator('#feedback').is_visible()
    assert not p.locator('#options .opt:enabled').count()
    assert abs(go.bounding_box()['y']-pos['y'])<2, (go.bounding_box(),pos)
    assert pos['y']+pos['height'] <= p.viewport_size['height']+1
    assert p.evaluate('scrollY')==0

def download(p, selector):
    with p.expect_download(timeout=15000) as event:
        click(p,selector)
    d=event.value
    return d.suggested_filename,d.path().read_bytes()

def test_practice_depletion(b):
    unseen=[i for i,x in enumerate(B) if x['c']=='1' and x['t']==0][-3:]
    old={str(i):int(i!=0) for i in range(len(B)) if i not in unseen}
    p=new(b,old)
    assert p.evaluate('wrongIds()')==[0]
    assert p.evaluate('new Set(drawPaper().map(id=>stems[id])).size')==140
    assert p.evaluate('records.history[0].last') is None
    click(p,'nav [data-page=errors]')
    assert '无选项记录' in p.inner_text('#mistakes')
    click(p,'nav [data-page=practice]')
    for mode in ('all','1','focus'):
        p.select_option('#mode',mode)
        assert p.inner_text('.practice strong')=='3'
    click(p,'#train')
    assert sorted(p.evaluate('session.rows.map(r=>r.id)'))==unseen
    for k in range(3):
        i=p.evaluate('session.rows[session.pos].id')
        a=B[i]['a']
        pick(p,a if k else ('B' if a=='A' else 'A'))
        click(p,'#go')
    assert p.evaluate('session===null')
    assert p.inner_text('.practice strong')=='0'
    assert '错题本' in p.inner_text('#train')
    click(p,'#return')
    click(p,'#train')
    assert p.locator('.mistake').count()==2
    p.reload()
    assert p.evaluate('wrongIds().length')==2
    click(p,'#begin')
    assert p.evaluate('session===null')
    assert '补入 140 道' in p.inner_text('#dlg')
    click(p,'#onlyNew')
    assert p.evaluate('session===null')
    assert p.inner_text('.practice strong')=='0'
    click(p,'nav [data-page=exam]')
    click(p,'#begin')
    click(p,'#allow')
    assert p.evaluate('session.exam && session.rows.length===140')
    p.evaluate('session.end=Date.now()-1;tick()')
    assert p.inner_text('#filter')=='未答 140'
    assert p.evaluate('records.exams.length')==1
    p.context.close()
    print('PASS legacy status, practice exclusions and depletion, explicit reuse, timer',flush=True)

def test_equivalent_stems(b):
    p=new(b,{'833':0,'41':1})
    assert p.evaluate('!fresh(850) && !fresh(86)')
    for _ in range(5):
        ids=p.evaluate('drawPaper()')
        assert not set(ids).intersection([41,86,833,850])
        assert p.evaluate('ids=>new Set(ids.map(id=>stems[id])).size',ids)==140
    p.context.close()
    print('PASS same-stem variants excluded',flush=True)

def test_exam(b):
    p=new(b,{'0':0,'1':1})
    click(p,'#begin')
    ids=p.evaluate('session.rows.map(r=>r.id)')
    assert len(ids)==len(set(ids))==140 and not {0,1}.intersection(ids)
    assert [[sum(1 for i in ids if B[i]['t']==t and B[i]['c']==str(c)) for c in range(1,7)] for t in range(3)]==p.evaluate('quota')
    if p.evaluate('document.fullscreenEnabled'):
        p.wait_for_function('!!document.fullscreenElement')
    assert p.is_hidden('#home')
    for k,i in enumerate(ids[:9]):
        a=B[i]['a']
        pick(p,a if k==0 else ('B' if a=='A' else 'A'))
        if k<8:click(p,'#go')
    click(p,'#hand')
    assert '131' in p.inner_text('#dlg')
    click(p,'#resume')
    click(p,'#hand')
    click(p,'#finish')
    assert p.evaluate('grade(records.exams[0].rows)')=={'score':.5,'correct':1,'wrong':8,'skipped':131,'counts':[1,0,0]}
    assert p.locator('.mistake').count()==8
    assert p.locator('.mistake h3').first.inner_text()==B[ids[1]]['q'].strip()
    assert p.locator('.mistake .choice.red').count()==8
    assert p.locator('.mistake .choice.green').count()==8
    assert p.evaluate('Object.keys(records.history).length')==11
    name,data=download(p,'.shot')
    assert name.endswith('.png') and Image.open(io.BytesIO(data)).width==1080
    name,data=download(p,'#screens')
    assert name.endswith('.zip')
    with zipfile.ZipFile(io.BytesIO(data)) as files:
        assert len(files.namelist())>1 and files.testzip() is None
        for filename in files.namelist():Image.open(io.BytesIO(files.read(filename))).verify()
    p.select_option('#filter','skipped')
    assert p.locator('.mistake').count()==15
    click(p,'#more')
    assert p.locator('.mistake').count()==30
    p.select_option('#typeFilter','1')
    assert p.locator('#retry').inner_text().strip()=='补做 20 题'
    p.select_option('#filter','wrong')
    click(p,'#plan')
    assert '131' in p.inner_text('#planPanel')
    p.select_option('#minutes','10')
    click(p,'#ask')
    text=p.input_value('#promptText')
    assert '10 分钟' in text and '#2 第' in text and '#1 第' not in text
    click(p,'#copy')
    p.wait_for_function("document.getElementById('copy').textContent.includes('已复制')")
    assert p.evaluate('navigator.clipboard.readText()')==text
    click(p,'#close')
    click(p,'[data-day="0"]')
    assert sorted(p.evaluate('session.rows.map(r=>r.id)'))==sorted(ids[1:9])
    click(p,'#hand')
    click(p,'#plan')
    click(p,'#retry')
    assert p.evaluate('session.rows.map(r=>r.id)')==ids[1:9]
    pick(p,B[ids[1]]['a'])
    click(p,'#hand')
    click(p,'#return')
    assert p.locator('.mistake').count()==8
    assert ids[1] not in p.evaluate('wrongIds()')
    click(p,'#dataBtn')
    name,data=download(p,'#export')
    assert name.endswith('.json')
    assert json.loads(data)['history'][str(ids[1])]['wrong']==1
    print('PASS quota, fullscreen, early hand-in, grading, PNG, ZIP, plan, prompt, retry, export',flush=True)
    q=new(b,width=390,height=844)
    for n in range(2):
        click(q,'#dataBtn')
        q.set_input_files('#file',{'name':name,'mimeType':'application/json','buffer':data})
        click(q,'#merge')
        q.reload()
        assert q.evaluate('records.history')==p.evaluate('records.history')
        assert q.evaluate('records.exams')==p.evaluate('records.exams')
    click(q,'#latest')
    assert q.locator('.mistake').count()==8
    click(q,'#historyBtn')
    click(q,'[data-exam="0"]')
    assert q.locator('.mistake .choice.red').count()==8
    click(q,'#dataBtn')
    q.set_input_files('#file',{'name':'bad.json','mimeType':'application/json','buffer':b'{"app":"other"}'})
    q.wait_for_function("document.getElementById('message').textContent.length>0")
    assert not q.locator('#merge').count()
    assert q.evaluate('records.history')==p.evaluate('records.history')
    p.context.close()
    q.context.close()
    print('PASS backup transfer to phone, duplicate import, reload, history and invalid file',flush=True)

def test_full_exam(b):
    p=new(b,width=1024,height=645)
    click(p,'#begin')
    p.wait_for_timeout(200)
    result = p.evaluate("""() => {
      let bounds=[], clipped=[], target=$('go').getBoundingClientRect();
      const check = () => {
        let r=$('go').getBoundingClientRect();
        if(Math.abs(r.y-target.y)>2 || Math.abs(r.x-target.x)>2 || r.bottom>innerHeight+1 || scrollY>0)
          bounds.push([session.pos,r.y,r.x,r.bottom]);
        const q=$('question');
        if(q.scrollHeight > q.clientHeight+2)
          clipped.push(session.rows[session.pos].id);
      };
      for(let i=0;i<140;i++){
        if(!session || session.pos!==i)throw Error("expected "+i);
        const x=B[session.rows[i].id];
        check();
        for(const ch of x.a)document.querySelector('[data-choice="'+letters.indexOf(ch)+'"]').click();
        check();
        $('go').click();
        check();
        $('go').click();
      }
      return {bounds,clipped};
    }""")
    assert p.evaluate('session===null')
    assert p.evaluate('grade(records.exams[0].rows)')=={'score':100,'correct':140,'wrong':0,'skipped':0,'counts':[80,20,40]}
    assert p.locator('#newPractice').count()==1
    assert not result['bounds'],result
    assert not result['clipped'],result
    click(p,'#again')
    click(p,'#begin')
    assert p.evaluate('session.rows.every(r=>fresh(r.id))')
    p.context.close()
    print('PASS full 140 questions, stationary buttons, no scrolling, perfect score and new exam',flush=True)

def test_offline(b):
    if not (ROOT/'style.css').exists() or 'app.js' not in (ROOT/'sw.js').read_text():return
    c=b.new_context()
    p=c.new_page()
    p.set_default_timeout(10000)
    p.goto(URL)
    p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    p.wait_for_function('navigator.serviceWorker.controller !== null')
    c.set_offline(True)
    p.reload()
    click(p,'#begin')
    assert p.is_visible('#go')
    c.close()
    print('PASS offline reload',flush=True)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',4173),partial(Quiet,directory=str(ROOT))) as srv:
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=shutil.which('chromium'))
            test_practice_depletion(b)
            test_equivalent_stems(b)
            test_exam(b)
            test_full_exam(b)
            test_offline(b)
            b.close()
            assert not errors,errors
        srv.shutdown()
