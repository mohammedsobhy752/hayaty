# -*- coding: utf-8 -*-
"""الاختبارات نفسها. كل عنصر: (اسم، جافاسكريبت بتشتغل جوه نسخة التطبيق)."""

PRIVACY = r"""
(function(){
  var realFetch = window.fetch;
  window.fetch = function(url, opts){
    if(String(url).indexOf('/api/chat')===-1){ return realFetch.apply(window, arguments); }
    try{ window.__out.sent.push({url:String(url), body:String((opts&&opts.body)||'')}); window.flush(); }catch(e){}
    return Promise.resolve({ json: function(){ return Promise.resolve({ok:true, reply:'تمام يا محمد.', action:{kind:'none'}, handoff:'', model:'stub'}); } });
  };
  var NAMES = ['أخلص سنة تانية هندسة','أخلص ٤ مواد','تسليم التقرير','الجيم','قرآن جزء','دكتور أسنان'];
  function ask(text){
    return new Promise(function(res){
      TAB='chat'; PAGE=null; render();
      var box = document.querySelector('#view #chatText');
      if(box) box.value = text;
      chatSend('page');
      setTimeout(res, 500);
    });
  }
  function lastReply(){ var m=(S.chat||[]).filter(function(x){return x.role==='assistant';}); return m.length?m[m.length-1].content:''; }
  function sentCount(){ return window.__out.sent.length; }
  ask('إيه أهدافي؟')
   .then(function(){
     ok('سؤال عن أهدافه مبيوصلش للموديل', sentCount()===0, sentCount());
     ok('وبيرد عليه بالعربي وبعدد', /[٠-٩]/.test(lastReply()), lastReply());
     return ask('إيه اللي ورايا النهارده؟');
   })
   .then(function(){
     ok('سؤال عن يومه مبيوصلش للموديل', sentCount()===0, sentCount());
     return ask('إزاي أظبط نومي؟');
   })
   .then(function(){
     ok('سؤال عن معنى أو طريقة بيروح للموديل', sentCount()===1, sentCount());
     var body = JSON.parse(window.__out.sent[0].body);
     ok('الموديل بياخد النهارده والساعة والأعداد بس',
        JSON.stringify(Object.keys(body.context).sort())==='["counts","now","today"]', Object.keys(body.context));
     var flat = JSON.stringify(body.context);
     var leaked = NAMES.filter(function(n){ return flat.indexOf(n)>-1; });
     ok('مفيش ولا اسم صف بيوصل للموديل', leaked.length===0, leaked);
     ok('مفيش تاريخ محادثة، رسالته هو بس', body.messages.length===1 && body.messages[0].role==='user', body.messages);
     ok('الأعداد من غير أي معرّف', !/[a-f0-9]{8,}/.test(flat), flat.slice(0,90));
     done();
   })
   .catch(function(e){ window.__out.err.push(String(e)); done(); });
})();
"""

NUMBERS = r"""
(function(){
  ok('num بيقرا الأرقام العربي-هندي', num('١٢٣')===123, num('١٢٣'));
  ok('num بيقرا الفاصلة العشرية العربية', num('١٢٫٥')===12.5, num('١٢٫٥'));
  ok('num بيقرا فاصلة الآلاف العربية', num('١٬٢٣٤')===1234, num('١٬٢٣٤'));
  ok('num بيقرا اللاتيني عادي', num('42')===42, num('42'));
  ok('num بيرجع صفر للكلام', num('كلام')===0, num('كلام'));
  ok('fmt بيكتب الآلاف بالفاصلة العربية', fmt(1234)==='١٬٢٣٤', fmt(1234));
  ok('fmt بيكتب عربي-هندي', fmt(12000)==='١٢٬٠٠٠', fmt(12000));
  ok('ard بيحوّل', ard(2026)==='٢٠٢٦', ard(2026));
  ok('fmt بيكتب العلامة العشرية عربية', fmt(1234.5)==='١٬٢٣٤٫٥', fmt(1234.5));
  ok('fmt بيكتب نص جنيه عربي', fmt(0.5)==='٠٫٥', fmt(0.5));
  ['today','goals','areas','money','study','topics','self','space','reports','campaigns','session','food','train','people','decisions','time','guide','more'].forEach(function(tab){
    var latin=[], threw='';
    try{
      TAB=tab; PAGE=null; render();
      var txt=document.getElementById('view').textContent||'';
      latin=(txt.match(/[0-9]+/g)||[]).slice(0,3);
    }catch(e){ threw=String(e&&e.message); }
    ok('صفحة «'+tab+'» بتفتح من غير أرقام لاتيني', !threw && latin.length===0, threw||latin);
  });
  done();
})();
"""

EMPTY = r"""
(function(){
  S.tree=[]; S.habits=[]; S.tasks=[]; S.appts=[]; S.log={}; S.qa=[]; S.reviews=[];
  S.reading={book:'',target:20,pages:{}}; S.day.open=null; save();
  TAB='today'; PAGE=null; render();
  var txt=document.getElementById('view').textContent||'';
  ok('يوم فاضي بيقول مفيش حاجة مستحقة', txt.indexOf('مفيش حاجة مستحقة النهارده')>-1, txt.slice(0,160));
  ok('والأسبوع بيقول مفيش حاجة مش صفر', txt.indexOf('الأسبوع ده: مفيش حاجة مستحقة')>-1, txt.slice(0,240));
  ok('مفيش أصفار مزيفة', txt.indexOf('٠ من ٠')===-1, '٠ من ٠');
  done();
})();
"""

OVERDUE = r"""
(function(){
  var ys = iso(new Date(Date.now()-3*86400000));
  S.tree=[]; S.habits=[]; S.log={}; S.day.open=null; S.qa=[]; S.reviews=[]; S.appts=[];
  S.tasks=[{id:'t9',name:'تسليم التقرير',area:'study',start:ys,repeat:{type:'once'}}];
  save();
  TAB='today'; PAGE=null; render();
  var txt=document.getElementById('view').textContent||'';
  ok('حاجة عدّى معادها بتظهر النهارده تحت «فات معادها»', txt.indexOf('فات معادها')>-1, txt.slice(0,200));
  ok('وبتظهر باسمها', txt.indexOf('تسليم التقرير')>-1, '');
  ok('والعدّاد بيقولها للمساعد محليًا', (function(){
      var a=localAnswer('إيه اللي ورايا النهارده؟');
      return !!(a && a.reply && a.reply.indexOf('فات')>-1);
    })(), (localAnswer('إيه اللي ورايا النهارده؟')||{}).reply);
  done();
})();
"""

BELL = r"""
(function(){
  function whenStr(d){ return iso(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes()); }
  S.tree=[]; S.habits=[]; S.tasks=[]; S.log={}; S.qa=[]; S.reviews=[]; S.day.open=null;
  S.reading={book:'',target:20,pages:{}};
  S.bell={off:{},types:{}};
  S.appts=[{id:'a1',name:'دكتور أسنان',when:whenStr(new Date(Date.now()+20*60000)),remind:30}];
  var pn=new Date(Date.now()+30*60000);
  var s=pad(pn.getHours())+':'+pad(pn.getMinutes());
  S.prayer={city:'شبين الكوم',country:'Egypt',date:iso(),times:{fajr:s,dhuhr:'23:58',asr:'23:59',maghrib:'23:59',isha:'23:59'}};
  var items=bellItems();
  var types=items.map(function(i){ return i.type; });
  ok('الموعد بيجي الأول', types[0]==='appt', types);
  ok('الصلاة بعده', types[1]==='prayer', types);
  ok('مش أكتر من اتنين في نفس الوقت', items.length<=2, items.length);
  ok('نص التنبيه من غير أرقام لاتيني', items.length>0 && !/[0-9]/.test(items[0].text), items.length?items[0].text:'');
  S.bell.types={appt:false};
  ok('قفل نوع المواعيد بيشيلها', !bellItems().some(function(i){return i.type==='appt';}), bellItems().map(function(i){return i.type;}));
  S.bell.types={}; S.bell.off={'appt-a1':iso()};
  ok('إخفاء تنبيه لليوم بيخفيه', !bellItems().some(function(i){return i.id==='appt-a1';}), bellItems().map(function(i){return i.id;}));
  S.bell.off={};
  ok('الجرس بيرجع تاني بعد ما الإخفاء بيخلص', bellItems().some(function(i){return i.id==='appt-a1';}), bellItems().map(function(i){return i.id;}));
  done();
})();
"""

PRAYER = r"""
(function(){
  var nowM=new Date().getHours()*60+new Date().getMinutes();
  var target=Math.min(nowM+90, 23*60+59);
  var s=pad(Math.floor(target/60))+':'+pad(target%60);
  S.prayer={city:'x',country:'Egypt',date:iso(),times:{fajr:s,dhuhr:s,asr:s,maghrib:s,isha:s}};
  var nx=prayerNext(S.prayer);
  ok('prayerNext بيلاقي الصلاة الجاية', !!nx && nx.diff>0, nx);
  ok('وبيقول فاضل كام دقيقة', !!nx && nx.diff===(target-nowM), nx&&nx.diff);
  S.prayer.date='2020-01-01';
  ok('مواقيت يوم قديم مبتشتغلش', prayerNext(S.prayer)===null, prayerNext(S.prayer));
  S.prayer.date=iso(); S.prayer.times=null;
  ok('من غير مواقيت مفيش تنبيه', prayerNext(S.prayer)===null, prayerNext(S.prayer));
  done();
})();
"""

PAGES = r"""
(function(){
  S.tree=[{id:'y1',level:'year',area:'study',text:'أخلص سنة تانية هندسة',date:'',parent:null,done:false}];
  S.habits=[{id:'h1',name:'الجيم',area:'body',repeat:{type:'daily'},start:'2026-11-01'}];
  S.tasks=[{id:'t1',name:'تسليم التقرير',area:'study',start:iso(),repeat:{type:'once'}}];
  save();
  TAB='goals'; PAGE=null; render();
  var el=document.querySelector('[data-act="open-node"]');
  ok('كارت الهدف بيتفتح', !!el, null);
  if(el) el.click();
  var html=document.getElementById('view').innerHTML;
  ok('وبيفتح صفحته هو', !!PAGE, PAGE);
  ok('وفيها زرار رجوع', html.indexOf('data-act="page-back"')>-1, html.slice(0,140));
  ok('واللينك بقى على الصفحة', String(location.hash).indexOf('#/')===0, location.hash);
  PAGE=null; TAB='today'; render();
  var h=document.querySelector('[data-act="open-habit"]');
  ok('كارت العادة بيتفتح', !!h, null);
  if(h) h.click();
  ok('وصفحة العادة فيها رجوع', document.getElementById('view').innerHTML.indexOf('data-act="page-back"')>-1, '');
  PAGE=null; TAB='today'; render();
  var t=document.querySelector('[data-act="open-task"]');
  ok('المهمة بتفتح صفحتها', !!t, null);
  done();
})();
"""

LOOKUPS = r"""
(function(){
  function ans(q){ var a=null; try{ a=localAnswer(q); }catch(e){ return 'THREW '+e.message; } return a ? a.reply : ''; }
  var h = ans('فاضل كام عادة؟');
  ok('سؤال عن العادات بيرد عن العادات', h.indexOf('عادة')>-1 || h.indexOf('عادات')>-1, h);
  ok('ومش بيرد عن المهام', h.indexOf('مهام')===-1, h);
  ok('وبيقول الكام', /[٠-٩]|واحدة/.test(h), h);
  var m = ans('فاضل كام مهمة؟');
  ok('سؤال عن المهام بيرد عن المهام', m.indexOf('مهام')>-1, m);
  /* موعد بكرة، عشان الاختبار مايبقاش معتمد على تاريخ النهارده */
  S.appts = [{id:'a1', name:'دكتور أسنان', when: isoAfter(1)+'T12:00', remind:30}];
  ok('المواعيد بترد بالمواعيد', ans('إيه مواعيدي؟').indexOf('دكتور أسنان')>-1, ans('إيه مواعيدي؟'));
  ok('الأهداف بترد بالأهداف', ans('إيه أهدافي؟').indexOf('هندسة')>-1, ans('إيه أهدافي؟'));
  ok('بكرة بترد عن بكرة', ans('إيه مهام بكرة؟').indexOf('بكره')>-1, ans('إيه مهام بكرة؟'));
  ok('الأرقام بترد بأرقام', ans('أرقامي إيه؟').indexOf('الأسبوع')>-1, ans('أرقامي إيه؟'));
  ok('طلب فعل بيروح للمساعد', localAnswer('احجزلي دكتور أسنان بكرة الساعة ٤')===null, 'كان المفروض null');
  ok('سؤال عن معنى بيروح للمساعد', localAnswer('إزاي أظبط نومي؟')===null, 'كان المفروض null');
  S.habits=[]; S.tasks=[]; S.tree=[]; S.appts=[]; save();
  var e = ans('فاضل كام عادة؟');
  ok('من غير عادات بيقول مفيش عادات، مش كله خلص', e.indexOf('مفيش عادات')>-1, e);
  done();
})();
"""

PUSHUI = r"""
(function(){
  ok('المانيفست مربوط', !!document.querySelector('link[rel=manifest]'), null);
  ok('وفي أيقونة آيفون', !!document.querySelector('link[rel=apple-touch-icon]'), null);
  ok('قسم إشعارات الموبايل ظاهر لأن فايربيز متظبط', pushSectionHtml().indexOf('data-act="push-on"')>-1, pushSectionHtml().slice(0,90));
  var keepCfg={}; Object.keys(FCM_CFG).forEach(function(k){ keepCfg[k]=FCM_CFG[k]; });
  FCM_CFG.senderId=''; FCM_CFG.appId=''; FCM_CFG.vapidKey='';
  ok('من غير إعدادات القسم بيختفي خالص', pushSectionHtml()==='', pushSectionHtml());
  Object.keys(keepCfg).forEach(function(k){ FCM_CFG[k]=keepCfg[k]; });
  FCM_CFG.senderId='1'; FCM_CFG.appId='1:1:web:1'; FCM_CFG.vapidKey='Bx';
  var h=pushSectionHtml();
  ok('لما يتظبط بيعرض زرار التشغيل', h.indexOf('data-act="push-on"')>-1, h);
  ok('وبكلام مصري', h.indexOf('إشعارات الموبايل')>-1, h);
  BELL_OPEN=true; TAB='today'; render();
  ok('جرس التطبيق فيه القسم', document.getElementById('view').innerHTML.indexOf('إشعارات الموبايل')>-1, '');
  BELL_OPEN=false;
  fetch('/sw.js').then(function(r){
    ok('ملف السيرفس وركر متقدّم', r.ok, r.status);
    return fetch('/manifest.webmanifest');
  }).then(function(r){
    ok('ملف المانيفست متقدّم', r.ok, r.status);
    done();
  }).catch(function(e){ window.__out.err.push(String(e)); done(); });
})();
"""


CAMPLINKS = r"""
(function(){
  /* فهرس الكمبين جوه التطبيق مبيغيّرش الهاش، وبره التطبيق بيفضل رابط عادي */
  var camp = {
    id:'t', slug:'t', title:'عنوان', subtitle:'تحت عنوان', kicker:'كمبين',
    sections:[{id:'problem', order:1, title:'المشكلة', blocks:[{type:'paragraph', text:'كلام.'}]},
              {id:'plan', order:2, title:'الخطة', blocks:[{type:'paragraph', text:'كلام تاني.'}]}],
    sources:[], review:{paragraphs:[]}
  };
  var figs = [{section:'problem', headline:'١٢٪', title:'تدريب', source:'مصدر'}];
  var inApp = window.CAMPAIGN.page(camp, {slug:'t', inApp:true, figures:figs, pdf:''});
  var out = window.CAMPAIGN.page(camp, {slug:'t', figures:figs, pdf:''});
  ok('جوه التطبيق مفيش رابط بيغيّر الهاش', inApp.indexOf('href="#sec-')===-1, inApp.slice(0,200));
  ok('جوه التطبيق الفهرس شغال بـ data-toc', inApp.indexOf('data-toc="sec-problem"')>-1 && inApp.indexOf('data-toc="sec-plan"')>-1, '');
  ok('بره التطبيق الرابط عادي', out.indexOf('href="#sec-problem"')>-1 && out.indexOf('data-toc')===-1, out.slice(0,160));
  ok('الصفحتين فيهم نفس الأقسام', inApp.indexOf('id="sec-problem"')>-1 && out.indexOf('id="sec-problem"')>-1, '');
  done();
})();
"""

BACKUP = r"""
(function(){
  try{ Object.keys(localStorage).filter(function(k){ return k.indexOf('hayaty.snap.')===0; }).forEach(function(k){ localStorage.removeItem(k); }); }catch(e){}
  localStorage.removeItem('hayaty.snapmark');
  snapTake();
  var one = snapsList().length;
  snapTake();
  var two = snapsList().length;
  ok('نسخة واحدة في اليوم مهما فتح', one === 1 && two === 1, one + '/' + two);
  ok('النسخة فيها اللي متحفظ', (localStorage.getItem(snapsList()[0].key)||'').length > 100, '');
  ok('سطر النسخة بيقول النهارده', snapLine().indexOf('النهارده') > -1, snapLine());
  ['2026-01-01','2026-01-02','2026-01-03','2026-01-04','2026-01-05','2026-01-06','2026-01-07','2026-01-08','2026-01-09','2026-02-01'].forEach(function(d){
    localStorage.setItem('hayaty.snap.' + d, '{"tree":[]}');
  });
  snapPrune();
  var dailies = snapsList().filter(function(x){ return !/\d{4}-\d{2}-01$/.test(x.date); }).length;
  ok('التقليم بيسيب ٧ أيام', dailies <= 7, dailies);
  ok('وسايب أول الشهر', snapsList().filter(function(x){ return /\d{4}-\d{2}-01$/.test(x.date); }).length >= 1, '');
  TAB='more'; PAGE=null; render();
  ok('صفحة كل الأدوات فيها سطر النسخة', document.getElementById('view').textContent.indexOf('نسخة احتياطية') > -1, '');
  done();
})();
"""

REVIEW = r"""
(function(){
  S.tasks = [{id:'t1', name:'تسليم', start: isoAfter(-1), repeat:{type:'once'}}];
  S.habits = [{id:'h1', name:'الجيم', start: isoAfter(-6), repeat:{type:'daily'}}];
  S.qa = [{id:'q1', q:'س', a:'ج', due: isoAfter(-1)}];
  S.money = [{id:'m1', type:'expense', amount:100, date: isoAfter(-2), category:'أكل'}];
  var n = weekNums();
  ok('أرقام الأسبوع بتحسب المهام', n.totT === 1 && n.doneT === 0, n.totT + '/' + n.doneT);
  ok('وبتحسب العادات', n.totH >= 6, n.totH);
  ok('وبتحسب المصروف', n.spent === 100, n.spent);
  ok('وبتحسب الأسئلة المستحقة', n.qDue === 1, n.qDue);
  var sk = weekReviewSkeleton();
  ok('المراجعة فيها تلات أسئلة', (sk.match(/[١٢٣]\)/g) || []).length === 3, sk.slice(0, 60));
  ok('وفيها أرقامه في أول سطر', /مهمة|مهام/.test(sk) && /عادة|عادات/.test(sk), sk.slice(0, 40));
  TAB = 'write'; PAGE = null; render();
  var ta = document.getElementById('rev-weekly');
  ok('الخانة بتفتح مليانة بالأسئلة', !!ta && ta.value.indexOf('إيه اللي اتحرك') > -1, ta ? ta.value.slice(0, 30) : 'none');
  ok('وفوقها شريط الأرقام', document.getElementById('view').textContent.indexOf('مصروف') > -1, '');
  S.reviews = [{id:'r1', period:'weekly', date: iso(), notes:'ملاحظة قديمة'}];
  render();
  var ta2 = document.getElementById('rev-weekly');
  ok('ومبتكتبش فوق اللي هو كتبه', !!ta2 && ta2.value === 'ملاحظة قديمة', ta2 ? ta2.value : 'none');
  done();
})();
"""

SEARCH = r"""
(function(){
  S.people = [{id:'p1', name:'أحمد الشيمي', notes:''}];
  S.decisions = [{id:'d1', text:'أسيب التدريب ولا لأ', date: iso()}];
  S.journal = [{date: isoAfter(-1), did:'خلصت الفصل الأول', avoided:'', hard:''}];
  S.space = {thoughts:[{id:'s1', text:'فكرة عن مشروع صغير', date: iso()}], ideas:[]};
  S.study = [{id:'st1', name:'إحصاء', unit:'', target:0, done:0}];
  S.inbox = [{id:'i1', text:'كلم الدكتور عن المشروع', date: iso()}];
  function find(q){ return palItems().filter(function(x){ return x.t.indexOf(q) > -1; }); }
  ok('البحث بيلاقي ناس', find('أحمد').length > 0, '');
  ok('البحث بيلاقي قرار', find('التدريب').length > 0, '');
  ok('البحث بيلاقي يومية', find('الفصل الأول').length > 0, '');
  ok('البحث بيلاقي المساحة', find('مشروع صغير').length > 0, '');
  ok('البحث بيلاقي مادة', find('إحصاء').length > 0, '');
  ok('البحث بيلاقي الصندوق', find('كلم الدكتور').length > 0, '');
  var p = find('أحمد')[0];
  p.run();
  ok('وضغط النتيجة بيفتح صفحة الشخص', PAGE && PAGE.kind === 'person' && PAGE.id === 'p1', PAGE ? PAGE.kind : 'none');
  ok('والتاب بتاعه صح', TAB === 'people', TAB);
  var d = find('التدريب')[0]; d.run();
  ok('والقرار بيفتح صفحته', PAGE && PAGE.kind === 'dec', PAGE ? PAGE.kind : 'none');
  done();
})();
"""

RECUR = r"""
(function(){
  S.money = []; S.recurring = [];
  ok('الداتا القديمة بتاخد مصفوفة فاضية', Array.isArray(migrate({}).recurring), '');
  const twoAgo = (function(){ const d = new Date(); d.setMonth(d.getMonth() - 2); return iso(d); })();
  S.recurring = [{id:'r1', name:'النت', amount:300, type:'expense', day:5, from:twoAgo, last:'', active:true}];
  const posted = recurPost();
  ok('المتكرر بيترحّل', posted === true, posted);
  const mine = S.money.filter(function(x){ return x.recur === 'r1'; });
  ok('وبيتكرر عن كل شهر من بدايته', mine.length === 3, mine.length);
  ok('والمبلغ صح', mine[0].amount === 300, mine[0].amount);
  ok('والتاريخ في نفس اليوم', String(mine[0].date).slice(8) === '05', mine[0].date);
  const again = recurPost();
  ok('ولو اتنفذ تاني مبيضاعفش', again === false && S.money.filter(function(x){ return x.recur === 'r1'; }).length === 3, S.money.length);
  S.recurring[0].active = false;
  S.money = [];
  ok('الموقوف مش بيترحّل', recurPost() === false && S.money.length === 0, S.money.length);
  S.recurring[0].active = true;
  S.money = [];
  recurPost();
  const t = moneyTotals();
  ok('وبيدخل في حساب المصروف', t.exp >= 900, t.exp);
  TAB='money'; PAGE=null; render();
  ok('والشاشة فيها كارت المتكرر', document.getElementById('view').textContent.indexOf('المتكرر') > -1, '');
  ok('وفيه القاعدة', document.getElementById('view').textContent.indexOf('النت') > -1, '');
  done();
})();
"""

SLEEPLINK = r"""
(function(){
  S.habits = [{id:'h1', name:'الجيم', start: isoAfter(-20), repeat:{type:'daily'}}];
  S.log = {};
  S.sleep = {bed:'23:00', wake:'07:00', log:{}};
  S.log['h1'] = {};
  function night(n, bed, wake, tickNext){
    S.sleep.log[isoAfter(-n)] = {bed:bed, wake:wake};
    if(tickNext) S.log['h1'][isoAfter(-n + 1)] = true;
  }
  /* ٤ ليالي قصيرة واليوم اللي بعدها من غير تعليم، و٤ كفاية واليوم اللي بعدها متعلّم */
  [2,4,6,8].forEach(function(n){ night(n, '01:00', '06:00', false); });
  [10,12,14,16].forEach(function(n){ night(n, '23:00', '07:00', true); });
  var r = sleepNextDay();
  ok('الحساب بيرجع رقمين', !!r && typeof r.short === 'number' && typeof r.ok === 'number', r ? r.short + '/' + r.ok : 'null');
  ok('الليلة القصيرة أقل من الكفاية', r.short < r.ok, r.short + '/' + r.ok);
  ok('والسطر بيقول الأرقام', /[٠-٩]/.test(sleepNextLine()) && sleepNextLine().indexOf('٪') > -1, sleepNextLine().slice(0, 40));
  S.sleep.log = {};
  ok('ومع بيانات قليلة بيطلب ٤ ليالي', sleepNextDay() === null && sleepNextLine().indexOf('٤') > -1, sleepNextLine().slice(0, 30));
  TAB='sleep'; PAGE=null; render();
  ok('والسطر ظاهر في كارت النوم', document.getElementById('view').textContent.indexOf('الليلة القصيرة') > -1 || document.getElementById('view').textContent.indexOf('ليالي') > -1, '');
  done();
})();
"""

MONTHCMP = r"""
(function(){
  S.habits = [{id:'h1', name:'الجيم', start: isoAfter(-70), repeat:{type:'daily'}}];
  S.log = {h1:{}};
  S.tasks = []; S.money = [];
  /* الشهر ده: تعليم كل يوم. الشهر اللي فات: ولا يوم */
  const thisYm = iso().slice(0, 7);
  for(let i = 0; i < 28; i++){
    const k = isoAfter(-i);
    if(k.slice(0, 7) === thisYm) S.log.h1[k] = true;
  }
  S.money = [
    {id:'m1', type:'expense', amount:1000, date: thisYm + '-02'},
    {id:'m2', type:'expense', amount:400, date: (function(){ const d = new Date(); d.setMonth(d.getMonth() - 1); return iso(d).slice(0,7) + '-02'; })()}
  ];
  const c = monthCompare();
  ok('فيه مقارنة', !!c, '');
  ok('عادات الشهر ده أعلى', c.a.habitPct > c.b.habitPct, c.a.habitPct + '/' + c.b.habitPct);
  ok('والمصروف اتقرأ صح', c.a.spent === 1000 && c.b.spent === 400, c.a.spent + '/' + c.b.spent);
  const html = monthCompareHtml();
  ok('الكارت فيه التلات أرقام', html.indexOf('عادات') > -1 && html.indexOf('مهام') > -1 && html.indexOf('مصروف') > -1, html.slice(0, 60));
  ok('ومكتوب بالأرقام العربي', html.indexOf('١٠٠٠') > -1 && html.indexOf('٤٠٠') > -1, html.slice(0, 80));
  TAB='today'; PAGE=null; render();
  ok('والكارت مش على النهارده', document.getElementById('view').textContent.indexOf('مقابل اللي فات') === -1, '');
  done();
})();
"""

SYNCSTAMP = r"""
(function(){
  /* الختم لازم يتحدث مع أي تغيير محلي، مش مع المزامنة بس. من غيره: لو قفل
     التطبيق قبل ما المزامنة تطلع، النسخة القديمة على السيرفر بتغلب الحذف
     اللي عمله، والحاجة المحذوفة بترجع تاني. */
  S = migrate(Object.assign(blank(), {}));
  S.tasks = [{id:'t1', text:'مهمة', date: iso(), done:false}, {id:'t2', text:'تانية', date: iso(), done:false}];
  saveLocalOnly();
  const before = num(S.stamp);
  S.tasks = S.tasks.filter(function(x){ return x.id!=='t2'; });
  save();
  const after = num(S.stamp);
  ok('الحذف بيعمل ختم جديد', after > before, before + ' -> ' + after);
  let stored = 0;
  try{ stored = num(JSON.parse(localStorage.getItem('hayaty.v1')).stamp); }catch(e){ stored = 0; }
  ok('والختم محفوظ على الجهاز', stored === after, stored + '/' + after);
  const w = stateWeight(S);
  ok('والوزن قل مع الحذف', w === 1, w);
  ok('والختم أحدث من الوزن', after > before && w < 2, after + ' / ' + w);
  done();
})();
"""

WINDOWDAYS = r"""
(function(){
  /* «آخر ٧ أيام» لازم يتقاس بالأيام مش بعدد السطور. لو سجّل قراية يوم -٤٠
     والنهارده بس، الكود القديم كان بيحسب كل الصفحات من الأول كأنها الأسبوع ده. */
  S = migrate(Object.assign(blank(), {}));
  S.reading = {book:'', target:20, pages:{}};
  S.reading.pages[isoAfter(-40)] = 100;
  S.reading.pages[isoAfter(0)] = 130;
  ok('قراية آخر ٧ أيام = اللي اتقرا فيهم', readingSum(7) === 30, readingSum(7));
  S.reading.pages = {};
  S.reading.pages[isoAfter(-2)] = 40;
  S.reading.pages[isoAfter(0)] = 60;
  ok('ونفس الحاجة لما تكون السطور جوه الأسبوع', readingSum(7) === 20, readingSum(7));
  S.reading.pages[isoAfter(-40)] = 10;
  ok('والخط الأساسي هو آخر سطر قبل الأسبوع', readingSum(7) === 50, readingSum(7));
  S.sleep = {bed:'23:00', wake:'07:00', log:{}};
  S.sleep.log[isoAfter(-20)] = {bed:'23:00', wake:'07:00'};
  S.sleep.log[isoAfter(0)] = {bed:'02:00', wake:'06:00'};
  const a = sleepAvg(7);
  ok('متوسط النوم آخر ٧ أيام من أيام الأسبوع بس', a !== null && Math.abs(a - 4) < 0.01, a);
  done();
})();
"""

WEEKTASKS = r"""
(function(){
  /* مراجعة الأسبوع: المهمة كانت بتتحسب «متعملتش» لو خلصت في يومها ومش
     النهارده، والمهمة اليومية كانت بتتحسب مرة واحدة بس مهما اتعملت. */
  S = migrate(Object.assign(blank(), {}));
  S.log = {};
  S.tasks = [
    {id:'tA', name:'يومية', area:'study', repeat:{type:'daily'}, start: isoAfter(-3), end:'', goal:'g'},
    {id:'tB', name:'مرة واحدة', area:'study', repeat:{type:'once'}, start: isoAfter(-2), end:'', goal:'g'}
  ];
  S.log['tA'] = {}; S.log['tA'][iso()] = true; S.log['tA'][isoAfter(-1)] = true;
  S.log['tB'] = {}; S.log['tB'][isoAfter(-2)] = true;
  const n = weekNums();
  ok('المهام بتتحسب لكل يوم في الأسبوع', n.totT === 5, n.totT);
  ok('والمخلّصة بتتحسب في يومها', n.doneT === 3, n.doneT);
  /* مهمة لسه مبدأتش في الأسبوع ده */
  S.tasks.push({id:'tC', name:'بكرة', area:'study', repeat:{type:'daily'}, start: isoAfter(2), end:'', goal:'g'});
  ok('ومهمة لسه مبدأتش مش بتتحسب', weekNums().totT === 5, weekNums().totT);
  done();
})();
"""

MONTHTASKS = r"""
(function(){
  /* مقارنة الشهر: المهمة اليومية كانت بتتحسب مرة واحدة على الشهر، وخلاصها
     كان بيتقاس على يوم بدايتها بس — فكانت بتظهر «متعملتش» لو خلصت في أي يوم تاني. */
  const ym = iso().slice(0,7);
  const dayNum = Number(iso().slice(8,10));
  const d2 = ym + '-' + (dayNum > 2 ? String(dayNum-2) : '01');
  const pad2 = function(x){ return x < 10 ? '0'+x : ''+x; };
  S = migrate(Object.assign(blank(), {}));
  S.log = {};
  S.tasks = [
    {id:'a', name:'يومية', area:'study', repeat:{type:'daily'}, start: ym + '-01', end:'', goal:'g'},
    {id:'b', name:'مرة', area:'study', repeat:{type:'once'}, start: d2, end:'', goal:'g'}
  ];
  S.log['a'] = {}; S.log['a'][iso()] = true;
  S.log['b'] = {}; S.log['b'][d2] = true;
  const f = monthFigures(ym);
  ok('المهمة اليومية المخلّصة في يومها بتتحسب', f.tasks >= 1, f.tasks);
  ok('والمهمة اللي مرة واحدة كمان', f.tasks === 2, f.tasks);
  /* مهمة يومية من غير أي خلاص */
  S.log['a'] = {}; S.log['b'] = {};
  ok('واللي متعملتش مش بتتحسب', monthFigures(ym).tasks === 0, monthFigures(ym).tasks);
  done();
})();
"""

PEOPLEDATE = r"""
(function(){
  /* الالتزامات كانت بتطبع التاريخ الخام 2026-12-20 بدل «٢٠ ديسمبر» زي باقي التطبيق */
  S = migrate(Object.assign(blank(), {}));
  const d = isoAfter(3);
  S.people = [{id:'p1', name:'أحمد', what:'أبعت الملف', due:d, dir:'mine', done:false}];
  TAB='people'; PAGE=null; render();
  const txt = document.getElementById('view').innerText;
  ok('التاريخ مكتوب عربي مش خام', txt.indexOf(d) === -1, txt.slice(0,120));
  ok('وفيه اسم اليوم', txt.indexOf(dLabel(d)) > -1, dLabel(d));
  done();
})();
"""

HOMETASKS = r"""
(function(){
  /* نفس غلطة الأسبوع كانت في «أرقامك» على الرئيسية وفي أرقام المساعد:
     المهمة اليومية بتتحسب مرة واحدة، وخلاصها بيتقاس على النهارده بس. */
  const t = iso();
  S = migrate(Object.assign(blank(), {}));
  S.log = {};
  S.tasks = [{id:'a', name:'يومية', area:'study', repeat:{type:'daily'}, start: isoAfter(-2), end:'', goal:'g'}];
  S.log['a'] = {}; S.log['a'][t] = true;
  const w = weekNumbers();
  ok('أرقام المساعد: المستحق لكل يوم', w.tasksTotal === 3, w.tasksTotal);
  ok('أرقام المساعد: المخلص في يومه', w.tasksDone === 1, w.tasksDone);
  const html = cardNumbers();
  ok('كارت الرئيسية بيقول ١ من ٣', html.indexOf(ard(1)+' <small>من '+ard(3)) > -1, html.slice(0, 140));
  /* مهمة خلصت امبارح ومش النهارده لازم تتحسب */
  S.log['a'] = {}; S.log['a'][isoAfter(-1)] = true;
  ok('واللي خلصت امبارح بتتحسب', weekNumbers().tasksDone === 1, weekNumbers().tasksDone);
  done();
})();
"""

OVERDUEDONE = r"""
(function(){
  /* مهمة مرة واحدة خلصها في يومها كانت بترجع تاني تحت «فات معادها» تاني يوم،
     والمساعد كان بيقول له إنها فايتة — لأن الخلاص كان بيتقاس على النهارده. */
  const ys = isoAfter(-3);
  S = migrate(Object.assign(blank(), {}));
  S.log = {}; S.tree = []; S.habits = []; S.qa = []; S.reviews = []; S.appts = []; S.day.open = null;
  S.tasks = [{id:'t9', name:'تسليم التقرير', area:'study', start:ys, repeat:{type:'once'}}];
  S.log['t9'] = {}; S.log['t9'][ys] = true;
  TAB='today'; PAGE=null; render();
  let txt = document.getElementById('view').textContent || '';
  ok('المهمة اللي خلصت في يومها مش «فات معادها»', txt.indexOf('فات معادها') === -1, txt.slice(0,120));
  let a = localAnswer('إيه اللي ورايا النهارده؟') || {};
  ok('والمساعد مش بيقولها فايتة', String(a.reply||'').indexOf('فات') === -1, String(a.reply||'').slice(0,80));
  S.log['t9'] = {};
  render();
  txt = document.getElementById('view').textContent || '';
  ok('واللي متعملتش لسه بتظهر', txt.indexOf('فات معادها') > -1, txt.slice(0,80));
  a = localAnswer('إيه اللي ورايا النهارده؟') || {};
  ok('والمساعد بيقولها', String(a.reply||'').indexOf('فات') > -1, String(a.reply||'').slice(0,80));
  done();
})();
"""

CAMPHASH = r"""
(function(){
  /* لينك الكمبين لازم يشتغل بالاسم زي ما بيتكتب ويتبعت: #/campaigns/ghafla */
  location.hash = '#/campaigns/ghafla';
  TAB='today'; PAGE=null;
  applyHash();
  ok('اللينك بيفتح الكمبين مش القايمة', !!(PAGE && PAGE.kind==='camp' && PAGE.id==='ghafla'), JSON.stringify(PAGE));
  location.hash = '#/campaigns/camp-ghafla';
  PAGE=null; applyHash();
  ok('والشكل القديم لسه شغال', !!(PAGE && PAGE.kind==='camp' && PAGE.id==='ghafla'), JSON.stringify(PAGE));
  location.hash = '#/campaigns';
  PAGE=null; applyHash();
  ok('ولينك القايمة لوحده يفضل قايمة', PAGE===null, JSON.stringify(PAGE));
  location.hash = '#/money';
  PAGE=null; applyHash();
  ok('وباقي التابات زي ما هي', TAB==='money' && PAGE===null, TAB+'/'+JSON.stringify(PAGE));
  location.hash = '';
  done();
})();
"""

TAHARORR = r"""
(function(){
  function get(u){ return fetch(u, {cache:'no-store'}).then(function(r){ return r.json(); }); }
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n){ return String(n).replace(/[0-9]/g, function(d){ return AR[Number(d)]; }); }
  Promise.all([get('campaigns/index.json'), get('campaigns/taharror.json'), get('campaigns/ghafla.json'), get('campaigns/sleep.json')])
  .then(function(res){
    var idx = res[0], t = res[1], al = res[2], sl = res[3];
    var slugs = idx.map(function(x){ return x.slug; });
    ok('القايمة فيها «للتحرر»', slugs.indexOf('taharror') > -1, slugs.join(','));
    ok('ومفيش كمبين مستقل اسمه ghafla', slugs.indexOf('ghafla') === -1, slugs.join(','));
    ok('ghafla إشارة للتحرر وبيفتح أول فكرة', al.alias_of === 'taharror' && al.alias_sec === t.sections[1].id, JSON.stringify(al));

    ok('الشكل محاور والوحدة فكرة', t.shape === 'themes' && t.unit === 'فكرة', t.shape + '/' + t.unit);
    var themes = (t.sections || []).filter(function(s){ return s.blocks && s.blocks.length; });
    ok('٥٤ فكرة مكتوبة', themes.length === 54, themes.length);

    var ideasSec = (t.sections || []).filter(function(s){ return s.ideas && s.ideas.length; });
    ok('فهرس واحد بس', ideasSec.length === 1, ideasSec.length);
    var ideas = ideasSec[0].ideas;
    ok('وفيه ٥٤ فكرة', ideas.length === 54, ideas.length);
    ok('مرقّمة على طول من ١ لـ٥٤', ideas.every(function(it, i){ return it.n === i + 1; }), ideas[0].n + '..' + ideas[ideas.length-1].n);
    ok('وكل فكرة ليها جملة شرح', ideas.every(function(it){ return it.gloss && it.gloss.length > 10; }), '');
    var ids = {}; themes.forEach(function(s){ ids[s.id] = 1; });
    ok('وكل سطر بيفتح الفكرة بتاعته', ideas.every(function(it){ return ids[it.id]; }), '');
    ok('ومفيش فكرة مكررة في الفهرس', (function(){ var seen = {}; return ideas.every(function(it){ if(seen[it.title]) return false; seen[it.title] = 1; return true; }); })(), '');

    var html = window.CAMPAIGN.page(t, {slug:'taharror'});
    ok('الفهرس ٥٤ سطر و٥٤ شرح', (html.match(/class="toc-idea"/g) || []).length === 54 && (html.match(/class="toc-gloss"/g) || []).length === 54,
       (html.match(/class="toc-idea"/g) || []).length + '/' + (html.match(/class="toc-gloss"/g) || []).length);
    ok('ومفيش عناوين مجموعات في الفهرس', (html.match(/toc-gt/g) || []).length === 0, (html.match(/toc-gt/g) || []).length);
    ok('ومفيش اسم حلقة في الفهرس', (html.match(/toc-from/g) || []).length === 0, '');
    var toc = html.slice(html.indexOf('doc-toc'), html.indexOf('doc-sec-first'));
    ok('الفهرس فيه سطر «المحتويات» مرة واحدة', (toc.match(/toc-h/g) || []).length === 1, '');
    ok('ومفيش أسماء حلقات جوه الفهرس', toc.indexOf('من حلقة') === -1 && toc.indexOf('أفكار الحلقة') === -1, '');

    ok('كل فكرة مرسومة بقسمها', themes.every(function(s){ return html.indexOf('id="sec-' + s.id + '"') > -1; }), '');
    var pos = themes.map(function(s){ return html.indexOf('id="sec-' + s.id + '"'); });
    ok('وبترتيب الحلقات', pos.every(function(x, i){ return x > -1 && (i === 0 || x > pos[i-1]); }), '');
    ok('وكل فكرة مكتوب فوقها الحلقة اللي جت منها بالكلام',
       themes.every(function(s){ return s.kicker && s.kicker.indexOf('من حلقة') === 0; }), themes[0].kicker);

    var srcCount = (html.match(/class="cp-src"/g) || []).length;
    ok('قايمة مصادر واحدة في آخر الكمبين بعد آخر فكرة', (html.match(/cp-sources/g) || []).length === 1 && srcCount === t.sources.length && html.lastIndexOf('cp-sources') > html.lastIndexOf('id="sec-' + themes[themes.length-1].id + '"'),
       srcCount + '/' + t.sources.length);
    ok('والمصادر مش مكررة (البخاري ٦٥٣٠ مرة واحدة)',
       (html.match(/6530/g) || []).length === 1, (html.match(/6530/g) || []).length);
    ok('صفحة المصادر قسم كبير لوحده', /doc-sec doc-sec-major" id="sec-sources"/.test(html), '');

    ok('مفيش موضع في التسجيل في أي نص',
       !/[0-9]{1,2}:[0-9]{2}/.test(html) && html.indexOf('الدقيقة ٠') === -1 && html.indexOf('الدقيقة 0') === -1, '');
    ok('ولا «الحلقة ن» كعنوان', (html.match(/الحلقة [٠-٩]/g) || []).length === 0, '');

    var card = window.CAMPAIGN.card(t);
    ok('الكارت بيقول ٥٤ فكرة و١٦٣ مصدر', card.indexOf(ar(54) + ' فكرة') > -1 && card.indexOf(ar(163) + ' مصدر') > -1 && card.indexOf('نقطة بدليل') === -1, card);
    ok('والغلاف بيقول ٨٣ دقيقة قراية', html.indexOf(ar(83) + ' دقيقة قراية') > -1, '');

    var hFlat = window.CAMPAIGN.page(sl, {slug:'sleep', pdf:'campaigns/sleep/campaign-sleep.pdf'});
    ok('الكمبين القديم زي ما هو', hFlat.indexOf('doc-dl') > -1 && hFlat.indexOf('doc-sub') === -1, '');
    done();
  }).catch(function(e){ ok('تحميل ملفات الكمبين', false, String(e && e.message || e)); done(); });
})();
"""


STANDARD = r"""
(function(){
  function get(u){ return fetch(u, {cache:'no-store'}).then(function(r){ return r.json(); }); }
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n){ return String(n).replace(/[0-9]/g, function(d){ return AR[Number(d)]; }); }
  Promise.all([get('campaigns/sleep.json'), get('campaigns/paths.json'), get('campaigns/taharror.json')])
  .then(function(res){
    var sl = res[0], pa = res[1], ta = res[2];

    ok('٩ دقايق', window.CAMPAIGN.minuteWord(9) === 'دقايق', window.CAMPAIGN.minuteWord(9));
    ok('١٤ دقيقة', window.CAMPAIGN.minuteWord(14) === 'دقيقة', window.CAMPAIGN.minuteWord(14));
    ok('٧٥ دقيقة', window.CAMPAIGN.minuteWord(75) === 'دقيقة', window.CAMPAIGN.minuteWord(75));
    ok('وسطر الغلاف بيستخدمها', window.CAMPAIGN.page(pa, {slug:'paths'}).indexOf(ar(14) + ' دقيقة قراية') > -1, '');

    var c1 = window.CAMPAIGN.counts(sl), c2 = window.CAMPAIGN.counts(pa), c3 = window.CAMPAIGN.counts(ta);
    ok('نوم: ٥ أقسام · ١٠ نقاط · ٢٣ مصدر · ٩ دقايق',
       c1.sections === 5 && c1.claims === 10 && c1.sources === 23 && c1.minutes === 9, JSON.stringify(c1));
    ok('الطريق: ٥ أقسام · ٩ نقاط · ٢٣ مصدر · ١٤ دقيقة',
       c2.sections === 5 && c2.claims === 9 && c2.sources === 23 && c2.minutes === 14, JSON.stringify(c2));
    ok('للتحرر: ٥٤ فكرة · ١٦٣ مصدر · ٨٣ دقيقة',
       c3.sections === 55 && c3.ideas === 54 && c3.sources === 163 && c3.minutes === 83, JSON.stringify(c3));

    var hp = window.CAMPAIGN.page(ta, {slug:'taharror'});
    var card = window.CAMPAIGN.card(ta);
    ok('غلاف للتحرر فيه عدد المصادر', hp.indexOf(ar(163) + ' مصدر') > -1, '');
    ok('والكارت بنفس الرقم', card.indexOf(ar(163) + ' مصدر') > -1, '');
    ok('وكارت نوم بنفس أرقامه',
       window.CAMPAIGN.card(sl).indexOf(ar(23) + ' مصدر') > -1 && window.CAMPAIGN.card(sl).indexOf(ar(10) + ' نقطة بدليل') > -1,
       window.CAMPAIGN.card(sl));

    var clone = JSON.parse(JSON.stringify(pa));
    clone.sections.forEach(function(x){ if(x.id === 'measure') x.id = 'writer_named_it_otherwise'; });
    ok('المراجعة بتظهر لو الكاتب سمّى قسم القياس غير كده',
       window.CAMPAIGN.page(clone, {slug:'paths'}).indexOf('cp-review') > -1, '');

    return fetch('print.css', {cache:'no-store'}).then(function(r){ return r.text(); }).then(function(css){
      var block = css.slice(css.indexOf('@media print'));
      ok('لينك المصدر مش أزرق في الطباعة', block.indexOf('#3a3a8a') === -1 && /\.cp-srcurl\s*\{[^}]*#333/.test(block), '');
      ok('والفيجَرز مش بتتطبع', /\.doc-fig[^{]*\{[^}]*display:\s*none/.test(block), '');
      ok('وشريط الأرقام كمان', /\.doc-nums[^{]*\{[^}]*display:\s*none/.test(block), '');
      ok('ومفتاح العادة مش بيتطبع', /\.cp-ref[^{]*\{[^}]*display:\s*none/.test(block), '');
      ok('والتاريخ/النسخة آخر صفحة مش على الغلاف',
         window.CAMPAIGN.page(pa, {slug:'paths'}).indexOf('doc-foot') > -1, '');
      done();
    });
  }).catch(function(e){ ok('تحميل ملفات الكمبينز', false, String(e && e.message || e)); done(); });
})();
"""

THEMES = r"""
(function(){
  function get(u){ return fetch(u, {cache:'no-store'}).then(function(r){ return r.json(); }); }
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n){ return String(n).replace(/[0-9]/g, function(d){ return AR[Number(d)]; }); }

  /* أي نص في المتن فيه دقيقة أو «الدقيقة» = الشكل القديم اللي اترفض.
     الشكل الجديد بيتكلم بالمحاور، والمصدر بيتسمى باسمه (سورة، آية / البخاري، رقم). */
  /* اللي ممنوع: موضع في التسجيل (00:41:09، الدقيقة ٤٢). أما «في نفس الدقيقة»
     فهي كلمة عادية في الجملة، مش إحالة لتوقيت. */
  var TIME_RE = /([^0-9]|^)[0-9]{1,2}:[0-9]{2}/;
  var MINUTE_POS = /الدقيقة[ ]*[0-9٠-٩]|[0-9٠-٩][ ]*الدقيقة|من الدقيقة|عند الدقيقة|دقيقة[ ]*[0-9٠-٩]/;
  function walk(v, out){
    if (typeof v === 'string') { if (TIME_RE.test(v) || MINUTE_POS.test(v)) out.push(v); return out; }
    if (Object.prototype.toString.call(v) === '[object Array]') { v.forEach(function(x){ walk(x, out); }); return out; }
    if (v && typeof v === 'object') { Object.keys(v).forEach(function(k){ walk(v[k], out); }); }
    return out;
  }
  function textAudit(camp){
    var hits = [];
    (camp.sections || []).forEach(function(sec){ walk(sec, hits); });
    (camp.blocks || []).forEach(function(b){ walk(b, hits); });
    return hits;
  }

  ok('محور: ٣ محاور', window.CAMPAIGN.unitWord(3, 'محور') === 'محاور', window.CAMPAIGN.unitWord(3, 'محور'));
  ok('ومحور: ١١ محور', window.CAMPAIGN.unitWord(11, 'محور') === 'محور', window.CAMPAIGN.unitWord(11, 'محور'));
  ok('و٢ محاور', window.CAMPAIGN.unitWord(2, 'محور') === 'محاور', window.CAMPAIGN.unitWord(2, 'محور'));

  var fixture = {
    slug: 'themefixture', title: 'تجربة', kicker: 'كمبين · تجربة', shape: 'themes',
    lede: 'محاور.',
    sources: [ {id:'s1', label:'صحيح البخاري، ١'}, {id:'s2', label:'سورة الكهف، ١٠'} ],
    blocks: [ {type:'source_list', title:'المصادر'} ],
    sections: [
      {id:'t1', order:1, title:'المحور الأول', hook:'من حلقة الغفلة مع أمجد سمير',
       blocks:[ {type:'para', text:'فقرة أولى.'}, {type:'para', text:'فقرة تانية.'} ]},
      {id:'t2', order:2, title:'المحور التاني', blocks:[ {type:'para', text:'فقرة.'} ]},
      {id:'t3', order:3, title:'المحور التالت', blocks:[ {type:'para', text:'فقرة.'} ]}
    ]
  };

  var card = window.CAMPAIGN.card(fixture);
  ok('كارت المحاور: ٣ محاور · ٢ مصدرين', card.indexOf(ar(3) + ' محاور · ' + ar(2) + ' مصدرين') > -1, card);
  ok('ومفيش «نقطة بدليل» في كارت المحاور', card.indexOf('نقطة بدليل') === -1, card);

  var html = window.CAMPAIGN.page(fixture, {slug:'themefixture'});
  ok('أول محور بعد الغلاف بيبدأ صفحة', html.indexOf('doc-sec doc-sec-first') > -1, '');
  ok('والباقي بيمشي وراه مش صفحة صفحة', (html.match(/doc-sec-major/g) || []).length === 0, '');
  ok('قايمة المصادر مرة واحدة على مستوى الكمبين', (html.match(/class="cp-src"/g) || []).length === 2, (html.match(/class="cp-src"/g) || []).length);
  ok('وغلاف المحاور بيقول عدد المحاور', html.indexOf(ar(3) + ' محاور') > -1, '');
  ok('وسطر المصدر تحت العنوان بالكلام مش برقم', html.indexOf('من حلقة الغفلة مع أمجد سمير') > -1, '');

  /* الشكل اللي جاي من العيّنة: سطر صغير فوق العنوان، محتويات بالأفكار، طاج، صفحة مصادر */
  var sample = JSON.parse(JSON.stringify(fixture));
  sample.unit = 'فكرة';
  sample.preline = 'ست حلقات';
  sample.sections = [
    {id:'ideas1', order:1, title:'أفكار الحلقة', from:'التحرر من الغفلة · فاهم ٥٤ · أمجد سمير',
     ideas:[
       {n:1, title:'فكرة أولى.', gloss:'شرح الفكرة الأولى في سطر.'},
       {n:2, title:'فكرة تانية.', gloss:'شرح الفكرة التانية في سطر.', tag:'العيّنة', id:'th2'}
     ]},
    {id:'th2', order:2, kicker:'الفكرة ٢ · من التحرر من الغفلة', tag:'العيّنة',
     title:'سطر أول.\nسطر تاني.',
     blocks:[{type:'para', text:'متن.'}, {type:'quote', text:'نص الآية', source:'سورة مريم، ٨٤'},
             {type:'note', text:'تنبيه على الأرقام.'}]}
  ];
  sample.tail = {id:'sources', kicker:'مراجع الملف', title:'المصادر', blocks:[{type:'source_list'}]};
  var sh = window.CAMPAIGN.page(sample, {slug:'themefixture'});
  ok('محتويات بالأفكار: سطر لكل فكرة وجملة شرح تحتها',
     (sh.match(/class="toc-idea"/g) || []).length === 2 && (sh.match(/class="toc-gloss"/g) || []).length === 2,
     (sh.match(/class="toc-idea"/g) || []).length + '/' + (sh.match(/class="toc-gloss"/g) || []).length);
  ok('والطاج بيظهر في الفهرس وفي عنوان الفكرة', (sh.match(/class="doc-tag"/g) || []).length === 2, (sh.match(/class="doc-tag"/g) || []).length);
  ok('والعنوان سطرين', sh.indexOf('<span class="t2">') > -1, '');
  ok('والسطر اللي فوق العنوان بيترسم', sh.indexOf('doc-pre') > -1 && sh.indexOf('ست حلقات') > -1, '');
  ok('وصفحة المصادر قسم كبير لوحده', /doc-sec doc-sec-major" id="sec-sources"/.test(sh), '');
  ok('والآية والتنبيه بيترسمو', sh.indexOf('cp-quote') > -1 && sh.indexOf('doc-note') > -1, '');
  ok('والفكرة المكتوبة مش سطر مكرر في الفهرس', (sh.match(/toc-group/g) || []).length === 1, '');
  ok('ووحدة الأفكار بتجمع صح', window.CAMPAIGN.unitWord(8, 'فكرة') === 'أفكار' && window.CAMPAIGN.unitWord(1, 'فكرة') === 'فكرة', '');
  ok('والمصدر بيجمع صح: ١ مصدر، ٢ مصدرين، ٥ مصادر، ٢٣ مصدر',
     window.CAMPAIGN.sourceWord(1) === 'مصدر' && window.CAMPAIGN.sourceWord(2) === 'مصدرين' &&
     window.CAMPAIGN.sourceWord(5) === 'مصادر' && window.CAMPAIGN.sourceWord(23) === 'مصدر', '');

  ok('مدقّق الوقت بيمسك «الدقيقة 00:41:09»',
     textAudit({sections:[{id:'x', blocks:[{type:'callout', tag:'الدقيقة 00:41:09', text:'كلام'}]}]}).length === 1, '');
  ok('وبيمسك 12:30 في نص عادي',
     textAudit({sections:[{id:'x', blocks:[{type:'para', text:'عند 12:30 قال'}]}]}).length === 1, '');
  ok('وبيسيب النص النضيف',
     textAudit({sections:[{id:'x', blocks:[{type:'para', text:'قال إن الإدمان مش إرادة.'}]}]}).length === 0, '');
  ok('وبيمسك «الدقيقة ٤٢»',
     textAudit({sections:[{id:'x', blocks:[{type:'para', text:'عند الدقيقة ٤٢ قال'}]}]}).length === 1, '');
  ok('وبيسيب «في نفس الدقيقة» لأنها كلمة عادية',
     textAudit({sections:[{id:'x', blocks:[{type:'para', text:'مفيش اتنين منها في نفس الدقيقة.'}]}]}).length === 0, '');

  /* ترقيم المصادر بييجي من الملف: الدفعات بتزود مصادر من غير ما ترقّم من الأول */
  var campT = {shape:'themes', slug:'t', title:'ت', kicker:'ك', unit:'فكرة',
    sections:[{id:'a', order:0, title:'محور', blocks:[{type:'para', text:'كلام'}]}],
    sources:[{id:'s1', n:7, title:'مصدر سبعة'}, {id:'s2', title:'مصدر من غير رقم'}],
    tail:{id:'sources', title:'المصادر', blocks:[{type:'source_list'}]}};
  var htmlT = window.CAMPAIGN.page(campT, {slug:'t'});
  ok('رقم المصدر من الملف', htmlT.indexOf(ar(7)) > -1 && htmlT.indexOf(ar(2)) > -1, '');

  return get('campaigns/index.json').then(function(idx){
    return Promise.all(idx.map(function(it){ return get('campaigns/' + it.slug + '.json'); }));
  }).then(function(camps){
    var themes = camps.filter(function(c){ return c.shape === 'themes'; });
    var hits = [];
    themes.forEach(function(c){ textAudit(c).forEach(function(t){ hits.push(c.slug + ': ' + t.slice(0, 40)); }); });
    ok('ومفيش ولا دقيقة في أي كمبين محاور منشور', hits.length === 0, hits.slice(0, 3).join(' | ') + ' (' + themes.length + ' كمبين)');
    return fetch('print.css', {cache:'no-store'}).then(function(r){ return r.text(); }).then(function(css){
      var block = css.slice(css.indexOf('@media print'));
      var secRule = (block.match(/\.doc-sec\s*\{[^}]*\}/) || [''])[0];
      ok('الأقسام العادية مش بتاخد صفحة جديدة', secRule && secRule.indexOf('break-before') === -1, secRule);
      ok('بس القسم الكبير بياخد', /\.doc-sec-first,\s*\.doc-sec-major\s*\{[^}]*break-before:\s*page/.test(block), '');
      ok('وخط فاصل فوق عنوان المحور', secRule && /border-top/.test(secRule), '');
      /* كتلة الأفكار بتمتد على صفحات؛ منع الفصل جواها بيزقها لصفحة جديدة ويسيب فاضية */
      ok('ومجموعة الأفكار مسموح تتقسم على صفحات',
         /\.toc-group\s*\{[^}]*break-inside:\s*auto/.test(block), '');
      done();
    });
  }).catch(function(e){ ok('تحميل ملفات الكمبينز', false, String(e && e.message || e)); done(); });
})();
"""

ARCOUNT = r"""
(function(){
  /* العربي بيجمع على ٣-١٠ وبيفرد على ١١+؛ قبل كده كان بيقول «٣ يوم» و«٣ دقيقة» */
  ok('nAr: واحد', nAr(1,'يوم واحد','يومين','أيام','يوم')==='يوم واحد', nAr(1,'يوم واحد','يومين','أيام','يوم'));
  ok('nAr: اتنين من غير رقم', nAr(2,'يوم واحد','يومين','أيام','يوم')==='يومين', nAr(2,'يوم واحد','يومين','أيام','يوم'));
  ok('nAr: ٣-١٠ جمع', nAr(3,'يوم واحد','يومين','أيام','يوم')==='٣ أيام' && nAr(10,'يوم واحد','يومين','أيام','يوم')==='١٠ أيام', nAr(10,'يوم واحد','يومين','أيام','يوم'));
  ok('nAr: ١١+ مفرد', nAr(11,'يوم واحد','يومين','أيام','يوم')==='١١ يوم' && nAr(30,'يوم واحد','يومين','أيام','يوم')==='٣٠ يوم', nAr(11,'يوم واحد','يومين','أيام','يوم'));
  ok('nAr بيقرا الرقم العربي-هندي', nAr('٥','دقيقة','دقيقتين','دقايق','دقيقة')==='٥ دقايق', nAr('٥','دقيقة','دقيقتين','دقايق','دقيقة'));
  ok('nAr مش بيرمي على صفر', nAr(0,'يوم','يومين','أيام','يوم')==='٠ يوم', nAr(0,'يوم','يومين','أيام','يوم'));

  /* سلسلة ٣ أيام على الرئيسية */
  const t = iso();
  S = migrate(Object.assign(blank(), {}));
  S.log = {};
  S.habits = [{id:'h1', name:'الجيم', area:'body', start: isoAfter(-6), repeat:{type:'daily'}}];
  S.log['h1'] = {}; S.log['h1'][isoAfter(-2)] = true; S.log['h1'][isoAfter(-1)] = true; S.log['h1'][t] = true;
  TAB = 'today'; PAGE = null; render();
  const txt = document.getElementById('view').textContent || '';
  var at = txt.indexOf('عادات النهارده');
  if(at < 0) at = 0;
  ok('سلسلة ٣ أيام بتتجمع', txt.indexOf(ard(3) + ' أيام') > -1, 'streak=' + streak('h1') + ' | ' + txt.slice(at, at + 120));
  ok('ومفيش «٣ يوم» في الصفحة', txt.indexOf(ard(3) + ' يوم') === -1, txt.slice(at, at + 120));
  done();
})();
"""


RESTRUCTURE = r"""
(function(){
  /* الهيكل الجديد: أربع تابات على الشريط، وكل قديم ليه بيت جديد */
  ok('الشريط أربع تابات', RAIL.map(function(x){return x.id;}).join(',') === 'today,plans,write,campaigns', RAIL.map(function(x){return x.id;}).join(','));
  ok('وكل واحدة ليها صفحة', RAIL.every(function(x){ return typeof VIEWS[x.id] === 'function'; }), RAIL.map(function(x){return x.id;}).join(','));
  var olds = ['goals','areas','study','topics','week','self','space','reports','time','guide'];
  ok('كل عنوان قديم بيوصل لصفحة موجودة', olds.every(function(id){ return typeof VIEWS[realTab(id)] === 'function'; }), olds.map(function(id){ return id + '->' + realTab(id); }).join(' '));
  /* شخصيتي فضلت لأنها عنده كويسة، بس في الأدراج مش على الشريط */
  var gone = olds.filter(function(id){ return id !== 'self'; });
  ok('ومفيش تاب قديم اسمه لسه على الشريط', gone.every(function(id){ return !RAIL.some(function(x){ return x.id === id; }) && !RAILTOOLS.some(function(x){ return x.id === id; }); }), '');
  ok('وشخصيتي موجودة في الأدراج', RAILTOOLS.some(function(x){ return x.id === 'self'; }), '');
  ok('والدليل مش موجود', typeof window.viewGuide === 'undefined' && !VIEWS.guide, typeof window.viewGuide);

  /* كل قديم بيوصل لبيته */
  goTab('goals');
  ok('الأهداف بتفتح الخطط', TAB === 'plans', TAB);
  goTab('areas');
  ok('العادات بتفتح الخطط', TAB === 'plans', TAB);
  goTab('topics');
  ok('المواضيع بتفتح الخطط', TAB === 'plans', TAB);
  goTab('space');
  ok('المساحة الحرة بتفتح الكتابة', TAB === 'write', TAB);
  goTab('reports');
  ok('المراجعة بتفتح النهارده', TAB === 'today', TAB);
  goTab('guide');
  ok('الدليل بيوصل لكل الأدوات', TAB === 'more', TAB);

  /* النهارده: مفيش داشبورد */
  S = migrate(Object.assign(blank(), {}));
  S.tree = [
    {id:'y1', level:'year', area:'study', text:'خطة سنة', parent:null, done:false},
    {id:'q1', level:'quarter', area:'study', text:'خطة ربع', parent:'y1', done:false},
    {id:'w1', level:'week', area:'study', text:'خطة أسبوع', parent:'q1', done:false}
  ];
  S.habits = [{id:'h1', name:'عادة', area:'body', repeat:{type:'daily'}, start: isoAfter(-5), goal:'w1'}];
  S.tasks = [{id:'t1', name:'مهمة', area:'study', start: iso(), repeat:{type:'once'}, goal:'w1'}];
  save();
  TAB='today'; PAGE=null; render();
  var view = document.getElementById('view');
  var txt = view.textContent || '';
  ok('النهارده فيها المهمة', txt.indexOf('مهمة') > -1, txt.slice(0, 120));
  ok('والعادة', txt.indexOf('عادة') > -1, '');
  var rows = Array.prototype.slice.call(view.querySelectorAll('.item'));
  var taskRow = rows.filter(function(r){ return r.textContent.indexOf('مهمة') > -1; })[0];
  ok('وكل مهمة مكتوب تحتها خطتها', !!taskRow && taskRow.textContent.indexOf('تحت: خطة أسبوع') > -1, taskRow ? taskRow.textContent.slice(0, 60) : 'none');
  ok('مفيش كروت أرقام على النهارده', txt.indexOf('نسبة أهداف السنة') === -1 && txt.indexOf('مقابل اللي فات') === -1 && txt.indexOf('أرقامك') === -1, '');
  ok('ومفيش حكمة ولا عدّاد يوم', txt.indexOf('فاضل من يومك') === -1 && txt.indexOf('حكمة') === -1, '');
  ok('ومفيش كارت نوم ولا قراية', txt.indexOf('الليلة القصيرة') === -1 && txt.indexOf('آخر صفحة') === -1, '');

  /* مهمة من غير خطة لازم تتقال صريح */
  S.tasks.push({id:'t2', name:'من غير خطة', area:'study', start: iso(), repeat:{type:'once'}, goal:''});
  render();
  var txt2 = document.getElementById('view').textContent || '';
  ok('والمهمة اللي من غير خطة بتقول كده', txt2.indexOf('من غير خطة') > -1, '');

  /* الخطط: كل حاجة شغال عليها في صفحة واحدة */
  S.topics = [{id:'tp1', name:'موضوعي', why:'', method:'', progress:40, notes:''}];
  S.study = [{id:'s1', subject:'مادتي', unit:'صفحات', target:100, done:40}];
  S.plans = {}; S.plans[weekKey()] = 'خطة الأسبوع المكتوبة';
  TAB='plans'; PAGE=null; render();
  var pl = document.getElementById('view');
  var ptxt = pl.textContent || '';
  ok('الخطط فيها خطة السنة', ptxt.indexOf('خطة سنة') > -1, '');
  ok('ومفيش قسم مواضيع في الخطط', ptxt.indexOf('مواضيع') === -1, '');
  ok('ومفيش قسم مواد وامتحانات', ptxt.indexOf('مواد وامتحانات') === -1, '');
  ok('ومفيش محاور', ptxt.indexOf('المحور') === -1, '');
  ok('وخطة الأسبوع بتتكتب هنا', !!document.getElementById('plan') && document.getElementById('plan').value === 'خطة الأسبوع المكتوبة', '');
  ok('والعادة بتتضاف من النهارده', (function(){ TAB='today'; render(); return !!document.querySelector('[data-act="add-habit-simple"]'); })(), '');
  ok('وتضيف مهمة من النهارده', (function(){ TAB='today'; render(); return !!document.getElementById('taskGoal'); })(), '');

  /* الكتابة: خواطر وأفكار ويوميات في قايمة واحدة */
  S.space = {thoughts:[{id:'x1', text:'خاطرة محفوظة', date: iso()}], ideas:[{id:'i1', text:'فكرة محفوظة', date: iso()}]};
  S.journal = [{date: isoAfter(-1), did:'يومية محفوظة', avoided:'', hard:''}];
  TAB='write'; PAGE=null; render();
  var wtxt = document.getElementById('view').textContent || '';
  ok('الكتابة فيها الخاطرة', wtxt.indexOf('خاطرة محفوظة') > -1, '');
  ok('والفكرة', wtxt.indexOf('فكرة محفوظة') > -1, '');
  ok('واليومية', wtxt.indexOf('يومية محفوظة') > -1, '');
  ok('ومراجعة الأسبوع اللي بيكتبها', !!document.getElementById('rev-weekly'), '');

  /* مفيش تابين بيعملوا نفس الحاجة */
  ok('مفيش تاب عادات لوحده', !VIEWS.areas, '');
  ok('مفيش تاب مواضيع لوحده', !VIEWS.topics, '');
  ok('مفيش تاب مراجعة لوحده', !VIEWS.reports, '');
  done();
})();
"""



PLANSCOUNT = r"""
(function(){
  /* عدّاد الخطة: رقمها هي، بيمشي مع الشغل، وبيبان على النهارده لحد ما تخلص */
  S = migrate(Object.assign(blank(), {}));
  S.log = {}; S.tasks = []; S.habits = []; S.appts = [];
  S.tree = [
    {id:'y1', level:'year', area:'study', text:'أخلص تشريح', parent:null, done:false, target:12, unit:'فصل', count:3},
    {id:'p1', level:'piece', area:'study', text:'الفصل الأول', parent:'y1', done:false},
    {id:'p2', level:'piece', area:'study', text:'الفصل التاني', parent:'y1', done:false}
  ];
  save();
  TAB='today'; PAGE=null; render();
  var txt = document.getElementById('view').textContent || '';
  ok('العدّاد ظاهر على النهارده من غير ما يفتح الخطة', txt.indexOf('عدّاداتك') > -1, txt.slice(0,120));
  ok('والرقم مجموع الأجزاء اللي هو عملها', txt.indexOf(ard(0)+' من '+ard(2)) > -1, txt.slice(0,200));

  /* خلّص جزء: الرقم بيمشي لوحده */
  S.tree.filter(function(n){ return n.id==='p1'; })[0].done = true;
  save(); render();
  txt = document.getElementById('view').textContent || '';
  ok('وخلاص جزء بيرفع الرقم', txt.indexOf(ard(1)+' من '+ard(2)) > -1, txt.slice(0,200));

  /* من غير أجزاء: الرقم اللي هو كتبه هو */
  S.tree = [{id:'y1', level:'year', area:'study', text:'كتاب التشريح', parent:null, done:false, target:12, unit:'فصل', count:3}];
  save(); render();
  txt = document.getElementById('view').textContent || '';
  ok('من غير أجزاء بيقرا العدد اللي هو كتبه', txt.indexOf(ard(3)+' من '+ard(12)) > -1, txt.slice(0,200));
  ok('والوحدة بتتكتب مع الرقم', txt.indexOf('فصل') > -1, '');

  /* +١ من النهارده */
  const plus = document.querySelector('[data-act="count-plus"]');
  ok('وفيه زرار +١ على النهارده', !!plus, '');
  if(plus){ plus.click(); }
  ok('والزرار بيزوّد العدد', num(S.tree[0].count) === 4, S.tree[0].count);

  /* خطة خلصت بتختفي */
  S.tree[0].count = 12;
  save(); render();
  txt = document.getElementById('view').textContent || '';
  ok('الخطة اللي خلصت بتختفي من النهارده', txt.indexOf('عدّاداتك') === -1, txt.slice(0,160));

  /* الأجزاء: بتتضاف بأي عمق، وليها عدّادها */
  S.tree = [{id:'y1', level:'year', area:'study', text:'تشريح', parent:null, done:false},
            {id:'p1', level:'piece', area:'study', text:'الوحدة الأولى', parent:'y1', done:false},
            {id:'p2', level:'piece', area:'study', text:'الفصل الأول', parent:'p1', done:false}];
  save();
  TAB='plans'; PAGE=null; render();
  var tree = document.getElementById('view').innerHTML;
  ok('الجزء جوه الجزء بيبان', tree.indexOf('الفصل الأول') > -1, '');
  ok('وفيه زرار + جزء على الخطة', tree.indexOf('data-act="add-piece"') > -1, '');
  var root = S.tree[0];
  ok('وعدّاد الخطة مجموع أجزائها', nodeCount(root).total === 1, JSON.stringify(nodeCount(root)));

  /* الكتابة: نوايا + يوميات */
  S.space = {thoughts:[], ideas:[], intents:[{id:'n1', text:'أتعلم التصميم', date: iso()}]};
  S.journal = [{date: isoAfter(-1), did:'يومية', avoided:'', hard:''}];
  TAB='write'; PAGE=null; render();
  var w = document.getElementById('view').textContent || '';
  ok('الكتابة فيها خانة النوايا', !!document.getElementById('sp-new-intents'), '');
  ok('والنايا ظاهرة في القايمة', w.indexOf('أتعلم التصميم') > -1, '');
  ok('واليوميات جنبها', w.indexOf('يومية') > -1, '');

  /* مفيش حاجة مكتوبة بتضيع: كل مفتاح قديم بيفضل موجود بعد الحفظ */
  S.topics = [{id:'t1', name:'موضوع', why:'لأنه', method:'طريقة', progress:20, notes:'ملاحظة'}];
  S.study = [{id:'s1', subject:'مادة', unit:'صفحات', target:10, done:2}];
  S.exams = [{id:'e1', name:'امتحان', date: isoAfter(5)}];
  S.reviews = [{id:'r1', period:'weekly', date: iso(), notes:'مراجعة قديمة'}];
  S.timelog = [{id:'l1', area:'study', mins:30, date: iso()}];
  S.people = [{id:'pp1', name:'أحمد', what:'ملف', due: isoAfter(2), dir:'mine', done:false}];
  S.decisions = [{id:'d1', title:'قرار', opts:[], date: iso()}];
  S.meals = {plan:{sun:{f:'فول'}}}; S.train = {plan:{sun:'جيم'}, log:{}};
  S.money = [{id:'m1', type:'expense', amount:50, date: iso()}];
  save();
  var raw = JSON.parse(localStorage.getItem('hayaty.v1') || '{}');
  ok('المواضيع لسه متخزنة', (raw.topics||[]).length === 1, '');
  ok('والمواد', (raw.study||[]).length === 1, '');
  ok('والامتحانات', (raw.exams||[]).length === 1, '');
  ok('ومراجعاته اللي كتبها', (raw.reviews||[]).length === 1, '');
  ok('وسجل الوقت', (raw.timelog||[]).length === 1, '');
  ok('والالتزامات', (raw.people||[]).length === 1, '');
  ok('والقرارات', (raw.decisions||[]).length === 1, '');
  ok('والأكل والرياضة', !!raw.meals && !!raw.train, '');
  ok('والفلوس', (raw.money||[]).length === 1, '');
  ok('والنوايا', (raw.space.intents||[]).length === 1, '');
  done();
})();
"""



DAYNODESCORE = r"""
(function(){
  /* مهمة على يوم في الشجرة بتتحسب في أرقام اليوم، زيّ المهمة والعادة:
     نفس اليوم ما يطلعش رقمين مختلفين في شاشتين */
  S = migrate(Object.assign(blank(), {}));
  S.log = {}; S.tasks = []; S.habits = []; S.appts = []; S.money = []; S.sessions = []; S.journal = [];
  S.space = {thoughts:[],ideas:[],intents:[]};
  S.tree = [{id:'y1', level:'year', area:'study', text:'هدف', parent:null, done:false},
            {id:'d1', level:'day', area:'study', text:'مذاكرة فصل ٤', parent:'y1', done:false, date: iso()}];
  save();
  ok('مهمة اليوم في الشجرة مستحقة في يومها', dayStats(iso()).due === 1, JSON.stringify(dayStats(iso())));
  ok('ومش منجزة قبل ما تتعلّم', dayStats(iso()).done === 0, '');
  ok('فالتزام الأسبوع بيبدأ من صفر', weekScore() === 0, String(weekScore()));
  S.tree[1].done = true; save();
  ok('ولما تتعلّم اليوم يبقى ١٠٠٪', dayStats(iso()).pct === 100, JSON.stringify(dayStats(iso())));
  ok('والتزام الأسبوع بيمشي معاها', weekScore() === 100, String(weekScore()));
  var n = weekNums();
  ok('وعدّاد المهام في المراجعة بيشوفها', n.totT === 1 && n.doneT === 1, JSON.stringify({t:n.totT,d:n.doneT}));
  S.tree = [{id:'d2', level:'day', area:'study', text:'بكرة', parent:null, done:false, date: isoAfter(3)}];
  save();
  ok('ومهمة يوم جاي مش بتتحسب النهارده', dayStats(iso()).due === 0, JSON.stringify(dayStats(iso())));
  S.tree = []; S.tasks = [{id:'t1', name:'شيت', area:'study', start: iso(), repeat:{type:'once'}}];
  save();
  ok('والمهمة العادية لسه بتتحسب', dayStats(iso()).due === 1, JSON.stringify(dayStats(iso())));
  done();
})();
"""


SUITES = [    ('privacy', PRIVACY),
    ('numbers', NUMBERS),
    ('empty', EMPTY),
    ('overdue', OVERDUE),
    ('bell', BELL),
    ('prayer', PRAYER),
    ('pages', PAGES),
    ('lookups', LOOKUPS),
    ('pushui', PUSHUI),
    ('camplinks', CAMPLINKS),
    ('backup', BACKUP),
    ('review', REVIEW),
    ('search', SEARCH),
    ('recur', RECUR),
    ('sleeplink', SLEEPLINK),
    ('monthcmp', MONTHCMP),
    ('syncstamp', SYNCSTAMP),
    ('windowdays', WINDOWDAYS),
    ('weektasks', WEEKTASKS),
    ('monthtasks', MONTHTASKS),
    ('peopledate', PEOPLEDATE),
    ('hometasks', HOMETASKS),
    ('overduedone', OVERDUEDONE),
    ('camphash', CAMPHASH),
    ('taharror', TAHARORR),
    ('standard', STANDARD),
    ('arcount', ARCOUNT),
    ('themes', THEMES),
    ('restructure', RESTRUCTURE),
    ('planscount', PLANSCOUNT),
    ('daynodescore', DAYNODESCORE),
]
