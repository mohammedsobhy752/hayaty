#!/usr/bin/env python3
"""بينفّذ كل الاختبارات مرة واحدة: صفحات التطبيق في كروم من غير نت، وقواعد الإشعارات في نود.
الاستخدام: python3 tests/harness.py [اسم اختبار ...]
"""
import html as htmlmod
import http.server
import json
import pathlib
import re
import socketserver
import subprocess
import sys
import threading

HERE = pathlib.Path(__file__).resolve().parent
APP = HERE.parent
PORT = 0
CHROME = 'google-chrome'

STUB = """<script>
function _px(){
  var f=function(){ return _px(); };
  return new Proxy(f,{
    get:function(t,k){
      if(k==='then') return function(cb){ try{ if(cb) cb(_px()); }catch(e){} return Promise.resolve(_px()); };
      if(k==='catch') return function(){ return Promise.resolve(_px()); };
      if(k===Symbol.toPrimitive) return function(){ return ''; };
      if(k==='toString') return function(){ return ''; };
      return _px();
    },
    apply:function(){ return _px(); }
  });
}
window.firebase=_px();
</script>
"""

BOOT = """<script>
try{ localStorage.setItem('hayaty.v1', %s); }catch(e){}
/* البوابة مفتوحة على طول: التطبيق بيحاول يقفلها بعد ٦ ثواني لو مفيش حساب */
try{ Object.defineProperty(window,'AUTH_GATE',{configurable:true,get:function(){ return 'ready'; },set:function(){}}); }catch(e){}
try{ S = migrate(Object.assign(blank(), JSON.parse(localStorage.getItem('hayaty.v1')||'{}'))); saveLocalOnly(); }catch(e){}
setTimeout(function(){ try{ window.FBUSER={uid:'preview-uid',email:'preview@local'}; render(); }catch(e){ document.title='ERR '+e.message; } }, 200);
</script>"""

REPORT = """<script>
(function(){
  var pre=document.createElement('pre'); pre.id='testreport';
  pre.textContent=JSON.stringify({pass:[],fail:[],err:[],sent:[],done:false});
  document.body.appendChild(pre);
  window.__out=JSON.parse(pre.textContent);
  window.flush=function(){ pre.textContent=JSON.stringify(window.__out); };
  window.ok=function(name,cond,got){ (cond?window.__out.pass:window.__out.fail).push(name+(cond?'':' | got='+JSON.stringify(got))); window.flush(); };
  window.done=function(){ window.__out.done=true; window.flush(); };
})();
</script>"""


def build_preview():
    src = (APP / 'index.html').read_text(encoding='utf-8')
    src = re.sub(r'<script src="https://www\.gstatic\.com/firebasejs/[^"]*"></script>\s*', '', src)
    src = src.replace('<script>', STUB + '<script>', 1)
    seed = json.loads((HERE / 'seed.json').read_text(encoding='utf-8'))
    src = src.replace('</body>', (BOOT % json.dumps(json.dumps(seed, ensure_ascii=False), ensure_ascii=False)) + '</body>')
    return src


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(APP), **kw)

    def log_message(self, *a):
        pass


def run_suite(name, js):
    page = APP / ('_t_' + name + '.html')
    page.write_text(build_preview().replace('</body>', REPORT + '<script>' + js + '</script></body>'), encoding='utf-8')
    url = 'http://127.0.0.1:%d/_t_%s.html' % (PORT, name)
    try:
        dom = subprocess.run(
            [CHROME, '--headless=new', '--disable-gpu', '--no-sandbox', '--window-size=390,900',
             '--user-data-dir=/tmp/hayaty-test-profile', '--virtual-time-budget=40000', '--dump-dom', url],
            capture_output=True, text=True, timeout=180).stdout
    finally:
        page.unlink(missing_ok=True)
    m = re.search(r'<pre id="testreport">(.*?)</pre>', dom, re.S)
    if not m:
        return {'pass': [], 'fail': [name + ': no report (page did not run)'], 'err': [], 'sent': [], 'done': False}
    try:
        return json.loads(htmlmod.unescape(m.group(1)))
    except Exception as e:
        return {'pass': [], 'fail': [name + ': report not JSON: %s' % e], 'err': [], 'sent': [], 'done': False}


def main(argv):
    import suites
    only = set(argv[1:])
    srv = Server(('127.0.0.1', PORT), Quiet)
    globals()['PORT'] = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    total_pass = total_fail = 0
    failed_suites = []
    for name, js in suites.SUITES:
        if only and name not in only:
            continue
        r = run_suite(name, js)
        p, f = len(r.get('pass', [])), len(r.get('fail', []))
        total_pass += p
        total_fail += f
        errs = r.get('err', [])
        flag = 'ok  ' if (f == 0 and not errs and r.get('done')) else 'FAIL'
        print('%s %-12s %2d passed, %d failed%s' % (flag, name, p, f, '' if r.get('done') else ' (did not finish)'))
        for x in r.get('fail', []):
            print('       x ' + x)
        for x in errs:
            print('       ! ' + str(x)[:300])
        if f or errs or not r.get('done'):
            failed_suites.append(name)

    for node_suite in ('push_rules', 'chat_rules'):
        label = node_suite.replace('_', '-')
        node = subprocess.run(['node', str(HERE / 'node' / (node_suite + '.js'))], capture_output=True, text=True)
        print(('ok  ' if node.returncode == 0 else 'FAIL') + ' %-12s' % label + ' ' + (node.stdout.strip().splitlines() or [''])[-1])
        if node.returncode != 0:
            print(node.stdout)
            print(node.stderr[-800:])
            failed_suites.append(label)

    srv.shutdown()
    print('\n%d passed, %d failed' % (total_pass, total_fail))
    if failed_suites:
        print('failed: ' + ', '.join(failed_suites))
        return 1
    print('all suites green')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
