/* وسيط للمساعد: المفتاح على السيرفر بس، ومبيتبعتش للعميل أبدًا */
const fs = require('fs');
const path = require('path');

const MODEL = process.env.GEMINI_MODEL || '';
const CANDIDATES = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-pro', MODEL, 'gemini-2.5-flash-lite', 'gemini-flash-latest']
  .filter(function (m, i, a) { return m && a.indexOf(m) === i; });
const MAX_TURNS = 12;
const MAX_CHARS = 4000;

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
  const contents = [{ role: 'user', parts: [{ text: String(lastUser.content || '').slice(0, MAX_CHARS) }] }];

  /* السماح بعدد محدود من الحقول: تاريخ النهارده، الأهداف، والمهام. أي حاجة تانية بتتشال قبل ما تطلع. */
  const raw = (body.context && typeof body.context === 'object') ? body.context : {};
  const clip = function (v) { return String(v === null || v === undefined ? '' : v).slice(0, 200); };
  const context = { today: clip(raw.today) };
  if (Array.isArray(raw.goals)) {
    context.goals = raw.goals.slice(0, 200).map(function (g) {
      return { level: clip(g && g.level), text: clip(g && g.text), done: !!(g && g.done) };
    });
  }
  if (Array.isArray(raw.tasks)) {
    context.tasks = raw.tasks.slice(0, 200).map(function (t) {
      return { name: clip(t && t.name), doneToday: !!(t && t.doneToday) };
    });
  }

  const rows = JSON.stringify(context);
  const instruction = systemInstruction() +
    '\n\n---\n## صفوفه دلوقتي (JSON)\n' + rows +
    '\n\nدي كل اللي عندك. أي رقم مش فيها، متقولوش.';

  let upstream = null, data = null, lastStatus = 0, usedModel = '', upstreamDetail = '';
  /* مفيش استنزاف: كل نداء ليه سقف وقت، والمجموع كله ليه سقف كمان،
     عشان لو موديل علّق المستخدم ميقعدش مستني دقيقة ونص على شاشة فاضية. */
  const DEADLINE = Date.now() + 20000;
  const CALL_MS = 9000;
  const call = async function (model, budget) {
    const left = DEADLINE - Date.now();
    if (left < 1500) throw new Error('deadline');
    const gen = { temperature: 0.4, maxOutputTokens: 700 };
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
      if (data) { usedModel = CANDIDATES[i]; break; }
    }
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
    let detail = '';
    try { detail = String(upstreamDetail || '').slice(0, 300); } catch (e) { detail = ''; }
    return json(res, 502, { ok: false, reason: 'upstream_error', status: lastStatus, detail: detail });
  }

  const cand = (data.candidates && data.candidates[0]) || null;
  const parts = (cand && cand.content && cand.content.parts) || [];
  const reply = parts.map(function (p) { return p && p.text ? p.text : ''; }).join('').trim();
  if (!reply) return json(res, 502, { ok: false, reason: 'empty_reply' });

  return json(res, 200, { ok: true, reply: reply, model: usedModel });
};
