/* وسيط للمساعد: المفتاح على السيرفر بس، ومبيتبعتش للعميل أبدًا */
const fs = require('fs');
const path = require('path');

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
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

  let upstream;
  try {
    upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 700 }
      })
    });
  } catch (e) {
    return json(res, 502, { ok: false, reason: 'upstream_unreachable' });
  }

  if (!upstream.ok) {
    return json(res, 502, { ok: false, reason: 'upstream_error', status: upstream.status });
  }

  let data;
  try { data = await upstream.json(); } catch (e) { return json(res, 502, { ok: false, reason: 'bad_upstream_json' }); }

  const cand = (data.candidates && data.candidates[0]) || null;
  const parts = (cand && cand.content && cand.content.parts) || [];
  const reply = parts.map(function (p) { return p && p.text ? p.text : ''; }).join('').trim();
  if (!reply) return json(res, 502, { ok: false, reason: 'empty_reply' });

  return json(res, 200, { ok: true, reply: reply });
};
