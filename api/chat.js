/* وسيط للمساعد: المفتاح على السيرفر بس، ومبيتبعتش للعميل أبدًا */
const fs = require('fs');
const path = require('path');

const MODEL = process.env.GEMINI_MODEL || '';
const CANDIDATES = [MODEL, 'gemini-flash-latest', 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-flash']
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

  const messages = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  if (!messages.length) return json(res, 400, { ok: false, reason: 'empty' });

  const context = (body.context && typeof body.context === 'object') ? body.context : {};
  const contents = messages.map(function (m) {
    return {
      role: m && m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String((m && m.content) || '').slice(0, MAX_CHARS) }]
    };
  });

  const rows = JSON.stringify(context).slice(0, 12000);
  const instruction = systemInstruction() +
    '\n\n---\n## صفوفه دلوقتي (JSON)\n' + rows +
    '\n\nدي كل اللي عندك. أي رقم مش فيها، متقولوش.';

  let upstream = null, data = null, lastStatus = 0, usedModel = '';
  const call = async function (model, budget) {
    const gen = { temperature: 0.4, maxOutputTokens: 700 };
    if (budget !== null) gen.thinkingConfig = { thinkingBudget: budget };
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: contents,
        generationConfig: gen
      })
    });
  };
  for (let i = 0; i < CANDIDATES.length && !data; i++) {
    for (const budget of [0, null]) {
      try { upstream = await call(CANDIDATES[i], budget); }
      catch (e) { return json(res, 502, { ok: false, reason: 'upstream_unreachable' }); }
      lastStatus = upstream.status;
      if (!upstream.ok) continue;
      try { data = await upstream.json(); } catch (e) { data = null; }
      if (data) { usedModel = CANDIDATES[i]; break; }
    }
  }
  if (!data) return json(res, 502, { ok: false, reason: 'upstream_error', status: lastStatus });

  const cand = (data.candidates && data.candidates[0]) || null;
  const parts = (cand && cand.content && cand.content.parts) || [];
  const reply = parts.map(function (p) { return p && p.text ? p.text : ''; }).join('').trim();
  if (!reply) return json(res, 502, { ok: false, reason: 'empty_reply' });

  return json(res, 200, { ok: true, reply: reply, model: usedModel });
};
