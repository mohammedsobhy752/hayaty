/* مواقيت الصلاة: بنسأل Aladhan (مجاني، من غير مفتاح) مرة في اليوم وبنحفظ الرد في الذاكرة.
   السيرفر بيغطي أي مشكلة CORS، والعميل بياخد خمس مواقيت بس. */
const CITY_DEFAULT = 'Shibin al Kawm';
const COUNTRY_DEFAULT = 'Egypt';
const METHOD = 5; /* الهيئة المصرية العامة للمساحة */
const cache = new Map();

function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.end(JSON.stringify(body));
}

function dmy(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
  if (!m) return '';
  return m[3] + '-' + m[2] + '-' + m[1];
}

module.exports = async function handler(req, res) {
  const q = req.query || {};
  const city = String(q.city || CITY_DEFAULT).slice(0, 60);
  const country = String(q.country || COUNTRY_DEFAULT).slice(0, 60);
  const date = String(q.date || '').slice(0, 10);
  const key = city + '|' + country + '|' + date;

  if (cache.has(key)) return json(res, 200, cache.get(key));

  const dm = dmy(date);
  const url = 'https://api.aladhan.com/v1/timingsByCity/' + (dm ? dm + '?' : '?') +
    'city=' + encodeURIComponent(city) +
    '&country=' + encodeURIComponent(country) +
    '&method=' + METHOD;

  const ac = new AbortController();
  const timer = setTimeout(function () { ac.abort(); }, 7000);
  let data = null;
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { 'Accept': 'application/json' } });
    if (r.ok) data = await r.json();
  } catch (e) { data = null; } finally { clearTimeout(timer); }

  const t = data && data.data && data.data.timings;
  if (!t) return json(res, 200, { ok: false, reason: 'no_timings' });

  const pick = function (k) { return String(t[k] || '').slice(0, 5); };
  const body = {
    ok: true,
    city: city,
    country: country,
    date: date || new Date().toISOString().slice(0, 10),
    times: {
      fajr: pick('Fajr'),
      dhuhr: pick('Dhuhr'),
      asr: pick('Asr'),
      maghrib: pick('Maghrib'),
      isha: pick('Isha')
    }
  };
  cache.set(key, body);
  if (cache.size > 60) { const first = cache.keys().next().value; cache.delete(first); }
  return json(res, 200, body);
};
