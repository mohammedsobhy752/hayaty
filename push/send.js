'use strict';
/* بيقرا صفوف محمد من Firestore، ويحسب نفس تنبيهات الجرس، ويبعت اللي مستحق
   كإشعار موبايل حقيقي عن طريق FCM. مفيش أي حاجة شخصية بتروح لموديل. */
const crypto = require('crypto');

const PROJECT = process.env.FCM_PROJECT || 'hayaty-app-7ff70';
const TZ = 'Africa/Cairo';
const SITE = 'https://hayaty-mu.vercel.app';
const MAX_ITEMS = 2;

function b64u(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));
  const unsigned = header + '.' + claim;
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + encodeURIComponent(unsigned + '.' + b64u(sig))
  });
  const j = await r.json().catch(function () { return {}; });
  if (!j.access_token) throw new Error('oauth ' + r.status + ' ' + String(j.error || '').slice(0, 60));
  return j.access_token;
}

/* Firestore REST بيرجع قيم متلفّلة بنوعها */
function dec(v) {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(dec);
  if ('mapValue' in v) {
    const o = {};
    const f = (v.mapValue && v.mapValue.fields) || {};
    Object.keys(f).forEach(function (k) { o[k] = dec(f[k]); });
    return o;
  }
  return null;
}

function listUsers(tok) {
  const out = [];
  let pageToken = '';
  const step = async function () {
    const url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/users?pageSize=100' +
      (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const r = await fetch(url, { headers: { Authorization: 'Bearer ' + tok } });
    if (!r.ok) throw new Error('firestore list ' + r.status);
    const j = await r.json();
    (j.documents || []).forEach(function (d) { out.push({ name: d.name, fields: d.fields || {} }); });
    pageToken = j.nextPageToken || '';
    if (pageToken && out.length < 300) return step();
  };
  return step().then(function () { return out; });
}

function cairoNow() {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  });
  const p = {};
  fmt.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
  const hour = Number(p.hour) % 24;
  return {
    date: p.year + '-' + p.month + '-' + p.day,
    hour: hour,
    mins: hour * 60 + Number(p.minute)
  };
}

function pad2(n) { return (n < 10 ? '0' : '') + n; }
function ard(x) { return String(x).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); }
function isoOf(d) { return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()); }
function dayBefore(dateISO) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateISO || ''));
  if (!m) return '';
  return isoOf(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) - 1)));
}

/* نفس منطق dueOn في التطبيق */
function dueOn(item, dateISO) {
  const r = item.repeat || { type: 'daily' };
  const start = item.start || '';
  if (!start) return true;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
  const ms = /^(\d{4})-(\d{2})-(\d{2})$/.exec(start);
  if (!m || !ms) return true;
  const d = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const s0 = Date.UTC(Number(ms[1]), Number(ms[2]) - 1, Number(ms[3]));
  if (d < s0) return false;
  if (item.end && dateISO > item.end) return false;
  const days = Math.round((d - s0) / 86400000);
  if (r.type === 'daily') return true;
  if (r.type === 'every2') return days % 2 === 0;
  if (r.type === 'every3') return days % 3 === 0;
  if (r.type === 'weekly') return days % 7 === 0;
  if (r.type === 'days') return (r.days || []).indexOf(new Date(d).getUTCDay()) > -1;
  if (r.type === 'once') return dateISO === start;
  return true;
}

function habitDone(state, hid, day) {
  const v = (state.log || {})[hid];
  if (!v) return false;
  if (Array.isArray(v)) return v.indexOf(day) > -1;
  return !!v[day];
}

function naiveMins(when) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(when || ''));
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) / 60000;
}

async function prayerTimes(state, now) {
  const pr = state.prayer || {};
  if (pr.times && pr.date === now.date) return { times: pr.times, date: pr.date };
  try {
    const url = SITE + '/api/prayer?date=' + now.date +
      '&city=' + encodeURIComponent(pr.city || 'شبين الكوم') +
      '&country=' + encodeURIComponent(pr.country || 'Egypt');
    const r = await fetch(url);
    const j = await r.json();
    if (j && j.ok && j.times) return { times: j.times, date: j.date || now.date };
  } catch (e) { /* من غير نت: مفيش تنبيه صلاة النهاردة */ }
  return null;
}

/* نفس ترتيب وأولويات الجرس في التطبيق */
async function dueItems(state, now) {
  const out = [];
  const off = (state.bell && state.bell.off) || {};
  const types = (state.bell && state.bell.types) || {};
  const typeOn = function (ty) { return ty ? types[ty] !== false : true; };
  const add = function (it) { if (off[it.id] !== now.date && typeOn(it.type)) out.push(it); };

  const apptItems = [];
  (state.appts || []).forEach(function (a) {
    const mins = parseInt(a.remind || '0', 10);
    if (!mins || !a.when) return;
    const target = naiveMins(a.when);
    if (target === null) return;
    const nowM = naiveMins(now.date + 'T' + pad2(now.hour) + ':' + pad2(now.mins % 60));
    if (nowM === null) return;
    const diff = target - nowM;
    if (diff > 0 && diff <= mins) {
      const it = {
        id: 'appt-' + a.id, type: 'appt', url: '/#/today',
        text: 'موعد «' + a.name + '» بعد ' + ard(Math.max(1, Math.round(diff))) + ' دقيقة.'
      };
      if (off[it.id] !== now.date && typeOn('appt')) apptItems.push(it);
    }
  });

  const prayerItems = [];
  const pr = await prayerTimes(state, now);
  if (pr && pr.times && typeOn('prayer')) {
    const ORDER = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
    for (let i = 0; i < ORDER.length; i++) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(pr.times[ORDER[i][0]] || ''));
      if (!m) continue;
      const mins = Number(m[1]) * 60 + Number(m[2]);
      const diff = mins - now.mins;
      if (diff > 0 && diff <= 40) {
        const it = { id: 'prayer-' + ORDER[i][0], type: 'prayer', url: '/#/today', text: ORDER[i][1] + ' بعد ' + ard(Math.max(1, Math.round(diff))) + ' دقيقة.' };
        if (off[it.id] !== now.date) prayerItems.push(it);
        break;
      }
    }
  }

  const t = now.date;
  const revs = (state.reviews || []).slice().sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
  const lastRev = revs.length ? revs[revs.length - 1].date : null;
  const since = lastRev ? Math.floor((Date.parse(t + 'T00:00:00Z') - Date.parse(lastRev + 'T00:00:00Z')) / 86400000) : null;
  const hasData = Object.keys(state.log || {}).length > 0 || (state.tree || []).length > 0;
  if (hasData && (lastRev === null || since >= 3)) {
    add({ id: 'review', type: 'review', url: '/#/reports', text: lastRev ? ('آخر مراجعة كانت قبل ' + ard(since) + ' يوم، والمراجعة كل ٣ أيام.') : 'لسه معملتش مراجعة، والمراجعة كل ٣ أيام.' });
  }

  const dueList = (state.habits || []).filter(function (x) { return dueOn(x, t); })
    .concat((state.tasks || []).filter(function (x) { return dueOn(x, t); }));
  const doneCount = dueList.filter(function (x) { return habitDone(state, x.id, t); }).length;
  if (dueList.length && doneCount === 0 && !(state.day && state.day.open) && now.hour >= 14) {
    add({ id: 'day', type: 'day', url: '/#/today', text: 'يومك لسه مبدأش، و' + ard(dueList.length) + ' حاجة مستحقة النهارده.' });
  }

  const qaItems = [];
  const qDue = (state.qa || []).filter(function (q) { return (q.due || '') <= t; }).length;
  if (qDue && typeOn('qa')) {
    const it = { id: 'qa', type: 'qa', url: '/#/study', text: 'فيه ' + ard(qDue) + ' سؤال مستحق النهارده في المذاكرة.' };
    if (off[it.id] !== now.date) qaItems.push(it);
  }

  const dueH = (state.habits || []).filter(function (x) { return dueOn(x, t); });
  const leftH = dueH.filter(function (x) { return !habitDone(state, x.id, t); }).length;
  if (leftH && now.hour >= 20) {
    add({ id: 'habitslate', type: 'habit', url: '/#/today', text: 'فاضل ' + ard(leftH) + ' عادة النهارده.' });
  }

  const y = dayBefore(t);
  const habits = state.habits || [];
  for (let i = 0; i < habits.length; i++) {
    if (dueOn(habits[i], y) && !habitDone(state, habits[i].id, y)) {
      add({ id: 'habit-' + habits[i].id, type: 'habit', url: '/#/today', text: '«' + habits[i].name + '» فات أمس.' });
      break;
    }
  }

  const readItems = [];
  const rd = state.reading || {};
  if (rd.book && !(rd.pages || {})[t] && now.hour >= 19 && typeOn('read')) {
    const it = { id: 'read', type: 'read', url: '/#/today', text: 'لسه مسجلتش قراية النهارده.' };
    if (off[it.id] !== now.date) readItems.push(it);
  }

  return apptItems.concat(prayerItems).concat(qaItems).concat(out).concat(readItems).slice(0, MAX_ITEMS);
}

async function sendFcm(tok, access, item) {
  const body = {
    message: {
      token: tok,
      data: {
        title: 'نظام حياتي',
        body: item.text,
        url: SITE + item.url,
        tag: item.id
      },
      webpush: { headers: { Urgency: 'high' }, fcm_options: { link: SITE + item.url } }
    }
  };
  const r = await fetch('https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(function () { return {}; });
  return { ok: r.ok, status: r.status, err: (j.error && (j.error.status || j.error.message)) || '' };
}

function devicesOf(raw) {
  const dev = raw || {};
  return Object.keys(dev).filter(function (k) {
    const v = dev[k];
    return v && !v.off && (!v.ts || Date.now() - Number(v.ts) < 120 * 86400000);
  });
}

async function main() {
  const saRaw = process.env.FCM_SA || '';
  if (!saRaw) { console.log('no FCM_SA: nothing to do'); return; }
  const sa = JSON.parse(saRaw);
  const access = await accessToken(sa);
  const docs = await listUsers(access);
  const now = cairoNow();
  console.log('cairo', now.date, pad2(now.hour) + ':' + pad2(now.mins % 60), 'users', docs.length);

  for (const d of docs) {
    const uid = d.name.split('/').pop();
    const state = dec(d.fields.state) || {};
    const devices = devicesOf(dec(d.fields.devices));
    const sent = dec(d.fields.pushSent) || {};
    const items = await dueItems(state, now);
    const fresh = items.filter(function (it) { return sent[it.id] !== now.date; });
    console.log(uid.slice(0, 6), 'devices', devices.length, 'due', fresh.length);
    if (!devices.length) continue;

    /* أول مرة الجهاز يظهر: إشعار تأكيد، عشان يعرف إن الإشعارات شغالة فعلًا */
    const seen = dec(d.fields.pushSeen) || {};
    const newDevices = devices.filter(function (tok) { return !seen[tok]; });
    if (newDevices.length) {
      const hello = { id: 'hello', type: 'hello', url: '/#/today', text: 'الإشعارات شغالة. أي تنبيه هيوصلك هنا والتطبيق مقفول.' };
      let welcomed = 0;
      for (const tok of newDevices) {
        const r = await sendFcm(tok, access, hello);
        if (r.ok) welcomed++;
        else console.log(uid.slice(0, 6), 'hello', r.status, r.err);
      }
      if (welcomed) {
        const seenFields = {};
        devices.forEach(function (tok) { seenFields[tok] = { stringValue: now.date }; });
        await fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/users/' + uid +
          '?updateMask.fieldPaths=pushSeen', {
          method: 'PATCH',
          headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: { pushSeen: { mapValue: { fields: seenFields } } } })
        }).catch(function () {});
        console.log(uid.slice(0, 6), 'hello sent to', welcomed);
      }
    }

    if (!fresh.length) continue;

    const keep = {};
    Object.keys(sent).forEach(function (k) { if (sent[k] === now.date) keep[k] = sent[k]; });

    let delivered = 0;
    for (const it of fresh) {
      let any = false;
      for (const tok of devices) {
        const r = await sendFcm(tok, access, it);
        if (r.ok) { any = true; }
        else console.log(uid.slice(0, 6), it.id, 'fcm', r.status, r.err);
        if (r.status === 404 || (r.status === 400 && /UNREGISTERED|INVALID_ARGUMENT/.test(r.err || ''))) {
          /* توكن ميت: بنقفله بدل ما نحذفه، والحساب بيتنضف بعد ١٢٠ يوم */
          const dead = {};
          dead[tok] = { off: true, ts: Date.now() };
          await fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/users/' + uid +
            '?updateMask.fieldPaths=devices.' + encodeURIComponent(tok), {
            method: 'PATCH',
            headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
            body: JSON.stringify({ fields: { devices: { mapValue: { fields: (function () { const o = {}; o[tok] = { mapValue: { fields: { off: { booleanValue: true }, ts: { integerValue: String(Date.now()) } } } }; return o; })() } } } })
          }).catch(function () {});
        }
      }
      if (any) { keep[it.id] = now.date; delivered++; console.log(uid.slice(0, 6), 'sent', it.id, it.text.slice(0, 40)); }
    }

    if (delivered) {
      const fields = {};
      Object.keys(keep).forEach(function (k) { fields[k] = { stringValue: keep[k] }; });
      const r = await fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/users/' + uid +
        '?updateMask.fieldPaths=pushSent', {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { pushSent: { mapValue: { fields: fields } } } })
      });
      if (!r.ok) console.log(uid.slice(0, 6), 'pushSent write failed', r.status);
    }
  }
  console.log('done');
}

if (require.main === module) {
  main().catch(function (e) { console.error('failed:', e && e.message); process.exit(1); });
}

module.exports = { dueItems, dueOn, habitDone, devicesOf, dec, cairoNow, ard, naiveMins };
