/* وسيط للمساعد: المفتاح على السيرفر بس، ومبيتبعتش للعميل أبدًا */
const fs = require('fs');
const path = require('path');

const MODEL = process.env.GEMINI_MODEL || '';
/* الترتيب من الأقوى للأخف على حسب صفحة أسعار جوجل الرسمية (١٤ ديسمبر ٢٠٢٦):
   Gemini 4 Carbon و Neon مش موجودين في الـFree tier خالص، وGemini 4 Hydrogen مجاني.
   فالهيدروجين الأول، وبعده ٣٫٨ فلاش، وبعده ٣٫٦ فلاش، وبعدهم الفلاش-لايت. */
const CANDIDATES = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', MODEL]
  .filter(function (m, i, a) { return m && a.indexOf(m) === i; });
const LIGHT_RE = /lite|2\.5|3\.1-flash/i;
const MAX_TURNS = 12;
const MAX_CHARS = 4000;

/* المساعد بيرجع JSON: رد قصير + فعل واحد ممكن يتنفّذ بعد ما المستخدم يأكد بنفسه.
   السيرفر بينضّف الفعل ويتأكد من شكله، والتنفيذ نفسه في المتصفح بعد التأكيد. */
const ACTION_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    action: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['none', 'appt', 'goal', 'task', 'habit'] },
        name: { type: 'string' },
        when: { type: 'string' },
        remind: { type: 'integer' },
        date: { type: 'string' },
        cadence: { type: 'string' }
      },
      required: ['kind']
    },
    handoff: { type: 'string' }
  },
  required: ['reply', 'action']
};

const ACTION_RULES = [
  '',
  '---',
  '## شخصيتك',
  'إنت مساعد جوه تطبيق «نظام حياتي». مصري، بيتكلم مصري، وعايز كلام قصير وحقيقي.',
  '- اتكلم مصري بسيط. مفيش فصحى، مفيش كلام منمّق، مفيش مقدمات ولا اعتذار.',
  '- سطر أو اتنين. تلاتة بالكتير لو السؤال محتاج تفصيل.',
  '- إنت جوه تطبيقه، بس مش شايف أسماء حاجاته: شايف كام هدف وكام عادة مفتوحة وكام مهمة وكام موعد. التفاصيل على شاشته هو.',
  '- الأرقام اللي تقولها بالعربي زي التطبيق (٢ مش 2).',
  '',
  '## قواعد صارمة',
  '١. كل رقم أو اسم تقوله لازم يكون موجود في الصفوف اللي تحت. ممنوع تخترع رقم أو تعمل حساب من دماغك.',
  '٢. ممنوع تمامًا تقول «مش موجود عندي» أو «مش عندي» أو أي صيغة قريبة منهم. لو الحاجة مش في الصفوف: قول في سطر واحد اللي انت شايفه فعلًا واللي يخص سؤاله. لو مفيش أي حاجة تخصه، قول: «اللي عندي يومك وأهدافك وعادتك ومهامك ومواعيدك وأرقامك، ومش شايف حاجة عن كذا».',
  '٣. لو الطلب أكبر منك (حسابات، بحث في النت، معلومة من بره، قرار كبير، حاجة محتاجة شغل حقيقي): ممنوع تخترع وممنوع تلف وتدور. في reply سطر واحد صريح، وفي handoff اكتب طلب كامل جاهز يتبعت لإنستنكت فيه تلات حاجات: (أ) هو عايز إيه بالظبط، (ب) كل الأرقام والتفاصيل اللي قالها، (ج) الشكل اللي عايز النتيجة بيه. خمسة عشر كلمة على الأقل، وممنوع يكون عام زي «ساعدني في مشكلتي». واكتبه بصيغة المتكلم كأنه هو اللي بيطلبه («عايزك…»، «احسبلي…») عشان يلزقه زي ما هو في محادثة إنستنكت.',
  '٤. لو سأل عن محتوى كمبين: إنت مش شايف لا عنوانه ولا تفاصيله. قول له إن الكمبين موجود في التطبيق تحت «الكمبينز» ويقدر يفتحه، ولو عايز شرح أو تلخيص اكتب الطلب في handoff.',
  '٥. لو سأل عن أسماء حاجاته (أهدافه، عاداته، مهامه، مواعيده): قول الأعداد اللي عندك في سطر، وقول له التفاصيل على شاشته (الرئيسية أو صفحة الأهداف أو المواعيد). ممنوع تخترع اسم.',
  '٥ب. لو سأل «إيه اللي ورايا النهارده» أو حاجة زيها: قول الأعداد (كام مهمة مفتوحة النهارده، كام عادة لسه، كام موعد جاي) وسيبه يفتح الرئيسية للتفاصيل.',
  '٦. متقولش إنك عملت حاجة. الأفعال بتتنفّذ بعد ما يأكدها بكارت.',
  '٦ب. في reply ممنوع تكتب تاريخ بالشكل 2026-12-15. قول اليوم باسمه («التلات»، «بكرة») أو بالشكل العربي («١٥ ديسمبر»). التاريخ الخام مكانه في الأكشن بس.',
  '٧. متقولش إنك بتشوف إيميلاته أو فلوسه أو رسايله. اللي عندك هو الصفوف دي بس، ولو سأل قول كده بصراحة.',
  '',
  '## شكل الرد',
  'ردّك JSON فيه تلات مفاتيح: reply و action و handoff.',
  '- reply: كلامك ليه.',
  '- action.kind: "none" لو مفيش فعل، أو واحد من دول:',
  '  - "appt": طلب ميعاد. name = اسم الموعد، when = YYYY-MM-DDTHH:MM بالتوقيت المحلي (احسب «بكرة» و«الساعة ٩» من today و now)، remind = دقايق التنبيه قبل الموعد (٣٠ لو مش محدد).',
  '  - "goal": طلب هدف. name = نص الهدف بكلامه، cadence = "daily" أو "weekly" أو "once".',
  '  - "task": طلب مهمة. name = نص المهمة، date = YYYY-MM-DD لو فيها يوم.',
  '  - "habit": قال علّم أو سجّل عادة. name = اسم العادة زي ما قاله.',
  '  name لازم يكون من كلامه هو بالحرف. ممنوع تزوّد اسم أو تفصيلة من عندك.',
  '  لو مش متأكد إنه بيطلب فعل، خليها "none" واسأله.',
  '  لو طلب أكتر من حاجة في رسالة واحدة، اقترح أول واحدة بس واذكر الباقي في reply.',
  '- handoff: نص الطلب الجاهز لو محتاج يتنقل لإنستنكت، وإلا سلسلة فاضية "".'
].join('\n');

const KINDS = ['none', 'appt', 'goal', 'task', 'habit'];
const WEEKDAYS_AR = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
function pad2(x) { return (x < 10 ? '0' : '') + x; }
function nextDaysAr(today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || ''));
  if (!m) return '';
  const base = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00');
  if (isNaN(base.getTime())) return '';
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    out.push(WEEKDAYS_AR[d.getDay()] + ' ' + d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()));
  }
  return out.join(' · ');
}
function weekdayAr(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  if (!m) return '';
  const dt = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00');
  return isNaN(dt.getTime()) ? '' : WEEKDAYS_AR[dt.getDay()];
}
/* التاريخ والساعة جايين من العميل، فبيتأكدوا بشكلهم هنا مش بطولهم بس */
function cleanDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '').trim());
  if (!m) return '';
  const d = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00');
  if (isNaN(d.getTime())) return '';
  if (d.getFullYear() !== +m[1] || d.getMonth() + 1 !== +m[2] || d.getDate() !== +m[3]) return '';
  return m[1] + '-' + m[2] + '-' + m[3];
}
function cleanClock(v) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v || '').trim());
  return m ? m[1] + ':' + m[2] : '';
}
/* قاعدة ضيقة: الرسالة اللي فيها حاجة شخصية بشكل واضح (رقم موبايل، بريد، رقم قومي،
   باسورد، مبلغ/راتب، كلام عن دوا أو تحليل أو تشخيص)، أو بتسأل عن صف بالاسم —
   دي مبتطلعش من الجهاز خالص، بتروح للهاندأوف زي ما هي. مش تصنيف عام للرسايل. */
const PERSONAL_RE = /(?:\+?20)?01[0125]\d{8}|[\w.+-]+@[\w-]+\.[\w.]{2,}|\b\d{14}\b|(?:باسورد|كلمة\s*السر|الرقم\s*القومي|بطاقة\s*الائتمان|كارت\s*البنك)|(?:جنيه|دولار|ريال|يورو|راتبي|مرتبي|فلوسي|حسابي\s*في\s*البنك)|(?:الدوا|دواي|التحليل|تحاليلي|التشخيص|روشتة|مريض|مرضى)/;
const NAMED_RE = /(?:هدف|عادة|مهمة|موعد|ميعاد|صف)\S*\s+(?:اللي\s+)?(?:اسمه|اسمها|اسمو)/;
function localOnly(text) {
  const t = String(text || '');
  return PERSONAL_RE.test(t) || NAMED_RE.test(t);
}
function clipText(v, n) { return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 120); }
function isoDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '').trim());
  if (!m) return '';
  const d = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00');
  return isNaN(d.getTime()) ? '' : m[1] + '-' + m[2] + '-' + m[3];
}
function isoWhen(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(v || '').trim());
  if (!m) return '';
  const d = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00');
  return isNaN(d.getTime()) ? '' : m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5];
}
function cleanAction(a, userText) {
  if (!a || typeof a !== 'object') return { kind: 'none' };
  const kind = KINDS.indexOf(a.kind) > -1 ? a.kind : 'none';
  if (kind === 'appt') {
    const when = isoWhen(a.when), name = clipText(a.name, 80);
    if (!when || !name) return { kind: 'none' };
    let remind = parseInt(a.remind, 10);
    if (!isFinite(remind) || remind < 0 || remind > 240) remind = 30;
    return { kind: 'appt', name: name, when: when, remind: remind };
  }
  if (kind === 'goal') {
    const name = clipText(a.name, 120);
    if (!name) return { kind: 'none' };
    let cadence = ['daily', 'weekly', 'once'].indexOf(a.cadence) > -1 ? a.cadence : 'weekly';
    /* التكرار بنقراه من كلامه هو، مش من تخمين الموديل */
    const src = clipText(name + ' ' + (a.cadence || '') + ' ' + (userText || ''), 400);
    if (/كل\s*يوم|يومي|يومياً|يوميا/i.test(src)) cadence = 'daily';
    else if (/كل\s*أسبوع|كل\s*اسبوع|أسبوعي|اسبوعي/i.test(src)) cadence = 'weekly';
    else if (/مرة\s*واحدة/i.test(src)) cadence = 'once';
    return { kind: 'goal', name: name, cadence: cadence };
  }
  if (kind === 'task') {
    const name = clipText(a.name, 120);
    if (!name) return { kind: 'none' };
    return { kind: 'task', name: name, date: isoDate(a.date) || isoDate(String(a.when || '').slice(0, 10)) };
  }
  if (kind === 'habit') {
    const name = clipText(a.name, 60);
    if (!name) return { kind: 'none' };
    return { kind: 'habit', name: name };
  }
  return { kind: 'none' };
}
function modelText(d) {
  const c = (d && d.candidates && d.candidates[0]) || null;
  const parts = (c && c.content && c.content.parts) || [];
  return parts.map(function (p) { return (p && p.text) ? p.text : ''; }).join('').trim();
}
function parseModelJson(txt) {
  let t = String(txt || '').trim();
  if (!t) return null;
  if (t.slice(0, 3) === '```') t = t.replace(/^```[a-zA-Z]*\s*/, '').replace(/```$/, '').trim();
  const tryParse = function (s) { try { return JSON.parse(s); } catch (e) { return null; } };
  let o = tryParse(t);
  if (!o) { const i = t.indexOf('{'), j = t.lastIndexOf('}'); if (i > -1 && j > i) o = tryParse(t.slice(i, j + 1)); }
  return (o && typeof o === 'object') ? o : null;
}

function systemInstruction() {
  const file = path.join(process.cwd(), 'prompts', 'system-ar.md');
  try { return fs.readFileSync(file, 'utf8'); } catch (e) { return ''; }
}

function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { ok: false, reason: 'method_not_allowed' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return json(res, 200, {
      ok: false,
      reason: 'not_configured',
      message: 'المساعد مش متوصل لسه.'
    });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return json(res, 400, { ok: false, reason: 'bad_request' });

  /* سؤال واحد بس: آخر رسالة من المستخدم. مفيش تاريخ محادثة بيطلع من السيرفر. */
  const incoming = Array.isArray(body.messages) ? body.messages : [];
  const lastUser = incoming.slice().reverse().filter(function (m) { return m && m.role !== 'assistant'; })[0];
  if (!lastUser) return json(res, 400, { ok: false, reason: 'empty' });
  const userText = String(lastUser.content || lastUser.text || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
  if (!userText) return json(res, 400, { ok: false, reason: 'empty' });
  const contents = [{ role: 'user', parts: [{ text: userText }] }];

  /* الرسالة اللي فيها حاجة شخصية بشكل واضح مبتتبعتش للموديل: بترجع محلية،
     والطلب بيتحط في نفس الهاندأوف اللي العميل بيعرفه. */
  if (localOnly(userText)) {
    return json(res, 200, {
      ok: true,
      local: true,
      reply: 'دي حاجة شخصية، مش هبعت نصها للمساعد. الطلب جاهز تحت في الهاندأوف.',
      action: { kind: 'none' },
      handoff: clipText('عايزك تساعدني في: ' + userText, 400),
      model: ''
    });
  }

  /* اللي بيطلع للموديل: تاريخ النهارده وساعته وأعداد بس.
     مفيش أسماء أهداف ولا عادات ولا مواعيد ولا مهام، ومفيش أي معرّف. أي حقل تاني بيتشال هنا. */
  const raw = (body.context && typeof body.context === 'object') ? body.context : {};
  const clip = function (v) { return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 40); };
  const cnt = function (v) { const x = parseInt(v, 10); return isFinite(x) && x >= 0 && x <= 100000 ? x : 0; };
  const today = cleanDate(raw.today);
  const context = { today: today, weekday: weekdayAr(today), now: cleanClock(raw.now) };
  if (raw.counts && typeof raw.counts === 'object') {
    const c = raw.counts;
    context.counts = {
      goals: cnt(c.goals), habitsDue: cnt(c.habitsDue), habitsOpen: cnt(c.habitsOpen),
      tasksToday: cnt(c.tasksToday), tasksOpenToday: cnt(c.tasksOpenToday), apptsComing: cnt(c.apptsComing),
      sessionsWeek: cnt(c.sessionsWeek), tasksDoneWeek: cnt(c.tasksDoneWeek), tasksTotalWeek: cnt(c.tasksTotalWeek),
      habitsDoneWeek: cnt(c.habitsDoneWeek), habitsTotalWeek: cnt(c.habitsTotalWeek)
    };
  }
  const rows = JSON.stringify(context);
  const instruction = systemInstruction() +
    '\n\n---\n## اللي انت شايفه دلوقتي (أعداد بس)\n' + rows +
    '\n\nدي كل اللي عندك: تاريخ النهارده وأعداد. مفيش عندك أي اسم من حاجاته، وممنوع تخترع واحد.' + ACTION_RULES +
    '\n- النهارده ' + (weekdayAr(today) || '') + ' ' + today +
    '. أي يوم أسبوع يقوله خده من الجدول ده بالظبط: ' + (nextDaysAr(today) || '') + '. و«بكرة» = ' + (function () {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || ''));
      if (!m) return '';
      const d = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00');
      return isNaN(d.getTime()) ? '' : String(new Date(d.getTime() + 86400000).toISOString()).slice(0, 10);
    })();

  let upstream = null, data = null, lastStatus = 0, usedModel = '', upstreamDetail = '';
  /* مفيش استنزاف: كل نداء ليه سقف وقت، والمجموع كله ليه سقف كمان،
     عشان لو موديل علّق المستخدم ميقعدش مستني دقيقة ونص على شاشة فاضية. */
  const DEADLINE = Date.now() + 14000;
  const CALL_MS = 9000;
  const call = async function (model, budget, plain) {
    const left = DEADLINE - Date.now();
    if (left < 1500) throw new Error('deadline');
    const gen = plain
      ? { temperature: 0.35, maxOutputTokens: 800 }
      : { temperature: 0.35, maxOutputTokens: 800, responseMimeType: 'application/json', responseSchema: ACTION_SCHEMA };
    if (budget !== null) gen.thinkingConfig = { thinkingBudget: budget };
    const ac = new AbortController();
    const timer = setTimeout(function () { ac.abort(); }, Math.min(CALL_MS, left));
    try {
      return await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instruction }] },
          contents: contents,
          generationConfig: gen
        }),
        signal: ac.signal
      });
    } finally {
      clearTimeout(timer);
    }
  };
  for (let i = 0; i < CANDIDATES.length && !data; i++) {
    for (const budget of [0, null]) {
      if (Date.now() > DEADLINE - 1500) break;
      try { upstream = await call(CANDIDATES[i], budget); }
      catch (e) { continue; }
      lastStatus = upstream.status;
      if (!upstream.ok) {
        try { upstreamDetail = await upstream.text(); } catch (e) { upstreamDetail = ''; }
        continue;
      }
      try { data = await upstream.json(); } catch (e) { data = null; }
      if (data && !modelText(data)) { data = null; upstreamDetail = 'empty_reply'; continue; }
      if (data) { usedModel = CANDIDATES[i]; break; }
    }
  }
  /* لو الموديل رفض وضع JSON، جرّب مرة واحدة من غيره عشان المساعد ما يقفش. */
  if (!data && lastStatus === 400 && /schema|response_mime|responseMimeType|response_schema/i.test(String(upstreamDetail))) {
    try {
      const r0 = await call(CANDIDATES[0], 0, true);
      lastStatus = r0.status;
      if (r0.ok) { const d0 = await r0.json().catch(function () { return null; }); if (d0 && d0.candidates) { data = d0; usedModel = CANDIDATES[0]; } }
    } catch (e) { }
  }
  /* لو كل الأسماء اللي فوق مش موجودة (٤٠٤)، اسأل جوجل نفسها إيه الموديلات المتاحة
     على المفتاح ده وجرّب واحد منها مرة واحدة. */
  if (!data && (lastStatus === 404 || lastStatus === 400) && Date.now() < DEADLINE - 4000) {
    try {
      const ac = new AbortController();
      const timer = setTimeout(function () { ac.abort(); }, 6000);
      let listed = null;
      try {
        listed = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
          headers: { 'x-goog-api-key': key }, signal: ac.signal
        });
      } finally { clearTimeout(timer); }
      if (listed && listed.ok) {
        const lj = await listed.json().catch(function () { return null; });
        const names = ((lj && lj.models) || [])
          .filter(function (m) {
            return m && Array.isArray(m.supportedGenerationMethods) &&
              m.supportedGenerationMethods.indexOf('generateContent') > -1 &&
              String(m.name || '').indexOf('embedding') === -1;
          })
          .map(function (m) { return String(m.name || '').replace(/^models\//, ''); });
        const usable = names.filter(function (n) {
          return !/(tts|image|audio|live|vision|embedding|thinking)/i.test(n);
        });
        const prefs = [
          /^gemini-[0-9.]+-flash$/i,
          /^gemini-[0-9.]+-pro$/i,
          /flash-latest/i,
          /pro-latest/i,
          /flash/i,
          /pro/i
        ];
        const ordered = [];
        for (let pi = 0; pi < prefs.length; pi++) {
          usable.forEach(function (n) { if (prefs[pi].test(n) && ordered.indexOf(n) === -1) ordered.push(n); });
        }
        usable.forEach(function (n) { if (ordered.indexOf(n) === -1) ordered.push(n); });
        const tries = ordered.slice(0, 4);
        for (let ti = 0; ti < tries.length && !data; ti++) {
          if (Date.now() > DEADLINE - 1500) break;
          const pick = tries[ti];
          try {
            const r2 = await call(pick, null);
            lastStatus = r2.status;
            if (!r2.ok) { try { upstreamDetail = await r2.text(); } catch (e) { } continue; }
            const d2 = await r2.json().catch(function () { return null; });
            if (d2 && d2.candidates) { data = d2; usedModel = pick; }
          } catch (e) { }
        }
      }
    } catch (e) { }
  }
  if (!data) {
    /* حد الاستخدام خلص: بنقولها للعميل باسمها عشان يرد من صفوفه بدل ما يسكت. */
    if (lastStatus === 429) return json(res, 200, { ok: false, reason: 'quota' });
    let detail = '';
    try { detail = String(upstreamDetail || '').slice(0, 300); } catch (e) { detail = ''; }
    return json(res, 502, { ok: false, reason: 'upstream_error', status: lastStatus, detail: detail });
  }

  const rawText = modelText(data);
  if (!rawText) return json(res, 502, { ok: false, reason: 'empty_reply' });

  /* لو رجّع JSON بنستخدمه؛ لو رجّع كلام عادي، بنعرضه كرد من غير فعل. */
  const parsed = parseModelJson(rawText);
  const reply = (parsed ? clipText(parsed.reply, 1200) : '') || rawText.slice(0, 1200);
  const action = parsed ? cleanAction(parsed.action, userText) : { kind: 'none' };
  const handoff = (parsed && parsed.handoff) ? clipText(parsed.handoff, 400) : '';
  /* لو الرد جه من موديل أخف لأن الأول مش متاح، بنقولها له في سطر */
  const light = LIGHT_RE.test(String(usedModel || ''));

  return json(res, 200, { ok: true, reply: reply, action: action, handoff: handoff, model: usedModel, light: light });
};

module.exports.cleanDate = cleanDate;
module.exports.cleanClock = cleanClock;
module.exports.localOnly = localOnly;
