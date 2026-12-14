/* قواعد إشعارات الموبايل: نفس منطق الجرس، ومفيش تفاصيل تتحط على شاشة مقفولة */
const assert = require('assert');
const path = require('path');
const { dueItems, devicesOf, ard, naiveMins } = require(path.join(__dirname, '..', '..', 'push', 'send.js'));

let pass = 0;
const fails = [];
function ok(name, fn) {
  try { fn(); pass++; } catch (e) { fails.push(name + ': ' + e.message); }
}
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function whenIn(mins, now) {
  const total = now.mins + mins;
  const h = Math.floor(total / 60), m = total % 60;
  return now.date + 'T' + pad2(h) + ':' + pad2(m);
}
const NOW = { date: '2026-12-14', hour: 9, mins: 9 * 60 };
function state(over) {
  return Object.assign({
    appts: [], habits: [], tasks: [], log: {}, qa: [], reviews: [], tree: [],
    day: { open: null }, bell: { off: {}, types: {} },
    prayer: { date: NOW.date, times: { fajr: '05:00', dhuhr: '12:00', asr: '15:00', maghrib: '17:00', isha: '18:30' } },
    reading: { book: '', pages: {} }
  }, over || {});
}

(async function () {
  ok('موعد جوه وقته بيطلع', async () => {});
  const due = await dueItems(state({ appts: [{ id: 'a1', name: 'دكتور أسنان', when: whenIn(20, NOW), remind: 30 }] }), NOW);
  ok('الموعد اللي فاضله ٢٠ دقيقة وله تنبيه ٣٠ بيطلع', () => {
    assert.strictEqual(due.length, 1);
    assert.strictEqual(due[0].id, 'appt-a1');
  });
  ok('ونصه مصري وبأرقام عربي-هندي', () => {
    assert.ok(/^موعد «دكتور أسنان» بعد ٢٠ دقيقة\.$/.test(due[0].text), due[0].text);
  });
  ok('وبيفتح صفحة النهارده', () => assert.strictEqual(due[0].url, '/#/today'));

  const far = await dueItems(state({ appts: [{ id: 'a2', name: 'دكتور أسنان', when: whenIn(90, NOW), remind: 30 }] }), NOW);
  ok('موعد بعيد مبيطلعش', () => assert.strictEqual(far.length, 0));

  const past = await dueItems(state({ appts: [{ id: 'a3', name: 'دكتور أسنان', when: whenIn(-5, NOW), remind: 30 }] }), NOW);
  ok('موعد عدّى مبيطلعش', () => assert.strictEqual(past.length, 0));

  const noRemind = await dueItems(state({ appts: [{ id: 'a4', name: 'دكتور أسنان', when: whenIn(10, NOW), remind: 0 }] }), NOW);
  ok('موعد من غير تنبيه مبيطلعش', () => assert.strictEqual(noRemind.length, 0));

  const off = await dueItems(state({ bell: { off: { 'appt-a1': NOW.date }, types: {} }, appts: [{ id: 'a1', name: 'دكتور أسنان', when: whenIn(20, NOW), remind: 30 }] }), NOW);
  ok('تنبيه متخفي النهارده مبيتبعتش', () => assert.strictEqual(off.length, 0));

  const typ = await dueItems(state({ bell: { off: {}, types: { appt: false } }, appts: [{ id: 'a1', name: 'دكتور أسنان', when: whenIn(20, NOW), remind: 30 }] }), NOW);
  ok('نوع مقفول مبيتبعتش', () => assert.strictEqual(typ.length, 0));

  const prayer = await dueItems(state({ prayer: { date: NOW.date, times: { fajr: '05:00', dhuhr: '09:30', asr: '15:00', maghrib: '17:00', isha: '18:30' } } }), NOW);
  ok('الصلاة اللي فاضلها ٣٠ دقيقة بتطلع', () => {
    assert.strictEqual(prayer.length, 1);
    assert.strictEqual(prayer[0].id, 'prayer-dhuhr');
    assert.ok(/الظهر بعد ٣٠ دقيقة/.test(prayer[0].text), prayer[0].text);
  });

  const cap = await dueItems(state({
    appts: [{ id: 'a1', name: 'دكتور أسنان', when: whenIn(20, NOW), remind: 30 }],
    prayer: { date: NOW.date, times: { fajr: '05:00', dhuhr: '09:30', asr: '15:00', maghrib: '17:00', isha: '18:30' } },
    qa: [{ id: 'q1', due: '2026-12-10' }]
  }), NOW);
  ok('مش أكتر من اتنين في المرة', () => assert.strictEqual(cap.length, 2));
  ok('والترتيب: موعد ثم صلاة', () => {
    assert.strictEqual(cap[0].type, 'appt');
    assert.strictEqual(cap[1].type, 'prayer');
  });

  const lateHabits = await dueItems(state({ hour: 21, habits: [{ id: 'h1', name: 'الجيم', repeat: { type: 'daily' }, start: '2026-11-01' }] }), { date: NOW.date, hour: 21, mins: 21 * 60 });
  ok('بعد ٨ بالليل بيقول فاضل كام عادة', () => {
    const hit = lateHabits.filter(function (i) { return i.id === 'habitslate'; })[0];
    assert.ok(hit, JSON.stringify(lateHabits.map(function (i) { return i.id; })));
    assert.ok(/فاضل ١ عادة/.test(hit.text), hit.text);
  });

  const names = ['الجيم', 'دكتور أسنان', 'قرآن جزء'];
  const texts = [due, prayer, lateHabits, cap].flat().map(function (i) { return i.text; }).join(' ');
  ok('النص فيه أسماء بس مفيش فلوس ولا مبالغ', () => {
    assert.ok(!/[٠-٩]\s*(جنيه|ج\.م|دولار)/.test(texts), texts);
  });
  ok('مفيش تفاصيل فلوس في أي تنبيه', () => {
    assert.ok(texts.indexOf('فلوس') === -1 && texts.indexOf('راتب') === -1, texts);
  });

  const reading = await dueItems(state({ hour: 20, reading: { book: 'كتاب كذا', pages: {} } }), { date: NOW.date, hour: 20, mins: 20 * 60 });
  ok('تنبيه القراية من غير اسم الكتاب', () => {
    const hit = reading.filter(function (i) { return i.id === 'read'; })[0];
    assert.ok(hit, JSON.stringify(reading.map(function (i) { return i.id; })));
    assert.ok(hit.text.indexOf('كتاب كذا') === -1, hit.text);
  });

  ok('devicesOf بيشيل المقفول والقديم', () => {
    const now = Date.now();
    const d = devicesOf({
      live: { ts: now },
      offd: { ts: now, off: true },
      old: { ts: now - 200 * 86400000 }
    });
    assert.deepStrictEqual(d, ['live']);
  });

  ok('naiveMins بيقرا الوقت المحلي', () => {
    assert.strictEqual(naiveMins('2026-12-14T09:30') - naiveMins('2026-12-14T09:00'), 30);
  });

  ok('ard بيحوّل الأرقام', () => assert.strictEqual(ard(2026), '٢٠٢٦'));

  if (fails.length) {
    console.log('push-rules: ' + fails.length + ' failed');
    fails.forEach(function (f) { console.log('  x ' + f); });
    process.exit(1);
  }
  console.log('push-rules: ' + pass + ' passed');
})().catch(function (e) {
  console.log('push-rules crashed: ' + e.message);
  process.exit(1);
});
