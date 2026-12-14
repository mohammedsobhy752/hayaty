/* قواعد الوسيط: مفيش اسمه في التعليمات، والتاريخ والساعة بشكلهم، والرسالة الشخصية مبتطلعش */
const assert = require('assert');
const path = require('path');
const chat = require(path.join(__dirname, '..', '..', 'api', 'chat.js'));

let pass = 0;
const fails = [];
function ok(name, fn) {
  try { fn(); pass++; } catch (e) { fails.push(name + ': ' + e.message); }
}

/* --- التاريخ والساعة --- */
ok('تاريخ صحيح بيعدي زي ما هو', () => assert.strictEqual(chat.cleanDate('2026-12-14'), '2026-12-14'));
ok('تاريخ مش موجود في التقويم بيترفض', () => assert.strictEqual(chat.cleanDate('2026-02-30'), ''));
ok('شهر ١٣ بيترفض', () => assert.strictEqual(chat.cleanDate('2026-13-01'), ''));
ok('كلام في خانة التاريخ بيترفض', () => assert.strictEqual(chat.cleanDate('النهارده الصبح بدري'), ''));
ok('تاريخ فيه وقت زيادة بيترفض', () => assert.strictEqual(chat.cleanDate('2026-12-14T09:00'), ''));
ok('ساعة صحيحة بتعدي', () => assert.strictEqual(chat.cleanClock('09:30'), '09:30'));
ok('ساعة ٢٤:٠٠ بترفض', () => assert.strictEqual(chat.cleanClock('24:00'), ''));
ok('ساعة ٩:٣٠ من غير صفر بترفض', () => assert.strictEqual(chat.cleanClock('9:30'), ''));
ok('كلام في خانة الساعة بيترفض', () => assert.strictEqual(chat.cleanClock('بعد الفطار'), ''));
ok('ساعة فيها ثواني بترفض', () => assert.strictEqual(chat.cleanClock('09:30:15'), ''));

/* --- القاعدة المحلية --- */
ok('رقم موبايل مصري محلي', () => assert.strictEqual(chat.localOnly('كلم 01012345678'), true));
ok('بريد محلي', () => assert.strictEqual(chat.localOnly('ايميلي mohammed@example.com'), true));
ok('باسورد محلي', () => assert.strictEqual(chat.localOnly('نسيت الباسورد بتاع الحساب'), true));
ok('كلام عن دوا محلي', () => assert.strictEqual(chat.localOnly('الدوا ده بيأثر على نومي؟'), true));
ok('مبلغ محلي', () => assert.strictEqual(chat.localOnly('دفعت ٥٠٠ جنيه الشهر ده'), true));
ok('سؤال عن صف بالاسم محلي', () => assert.strictEqual(chat.localOnly('الهدف اللي اسمه أخلص المواد فاضل فيه كام'), true));
ok('سؤال عن طريقة مش محلي', () => assert.strictEqual(chat.localOnly('إزاي أظبط نومي؟'), false));
ok('سؤال عن معنى مش محلي', () => assert.strictEqual(chat.localOnly('يعني إيه تركيز عميق؟'), false));
ok('سؤال عن يومه بالأعداد مش محلي', () => assert.strictEqual(chat.localOnly('إيه اللي ورايا النهارده؟'), false));
ok('سؤال عن الكمبين مش محلي', () => assert.strictEqual(chat.localOnly('الكمبين ده عن إيه؟'), false));

/* --- الوسيط كله: نداء وهمي --- */
function callHandler(body, sent) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 0, headers: {}, body: null,
      setHeader(k, v) { this.headers[k] = v; },
      end(t) { this.body = JSON.parse(t); resolve(this); }
    };
    chat({ method: 'POST', body: body }, res);
  });
}

(async function () {
  const realFetch = global.fetch;
  const seen = [];
  process.env.GEMINI_API_KEY = 'test-key';
  global.fetch = async function (url, opts) {
    seen.push(String(url) + ' ' + String((opts && opts.body) || ''));
    return {
      ok: true, status: 200,
      json: async function () {
        return { candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'تمام', action: { kind: 'none' }, handoff: '' }) }] } }] };
      },
      text: async function () { return ''; }
    };
  };
  try {
    /* رسالة شخصية: مفيش أي نداء للموديل */
    const r1 = await callHandler({
      messages: [{ role: 'user', content: 'رقمي 01012345678، كلمني' }],
      context: { today: '2026-12-14', now: '09:30', counts: { goals: 2 } }
    });
    ok('الرسالة الشخصية مبتوصلش للموديل', () => assert.strictEqual(seen.length, 0));
    ok('والرد بيقول إنها محلية', () => assert.strictEqual(r1.body.local, true));
    ok('والطلب بيتحط في الهاندأوف', () => assert.ok(r1.body.handoff.indexOf('01012345678') > -1));

    /* رسالة عادية: التاريخ الغلط بيتشال، والصحيح بيعدي، ومفيش اسمه في التعليمات */
    const r2 = await callHandler({
      messages: [{ role: 'user', content: 'إزاي أظبط نومي؟' }],
      context: { today: 'كلام مش تاريخ', now: 'بعد الفطار', counts: { goals: 2 } }
    });
    const sentBody = JSON.parse(seen[seen.length - 1].split(' ').slice(1).join(' '));
    const instruction = sentBody.systemInstruction.parts[0].text;
    ok('اسمه مش في التعليمات', () => assert.ok(instruction.indexOf('محمد') === -1));
    ok('التاريخ الغلط بيتشال', () => assert.ok(instruction.indexOf('كلام مش تاريخ') === -1));
    ok('الساعة الغلط بتتشال', () => assert.ok(instruction.indexOf('بعد الفطار') === -1));
    ok('والرد بيرجع عادي', () => assert.strictEqual(r2.body.ok, true));

    const r3 = await callHandler({
      messages: [{ role: 'user', content: 'إزاي أظبط نومي؟' }],
      context: { today: '2026-12-14', now: '09:30', counts: { goals: 2 } }
    });
    const b3 = JSON.parse(seen[seen.length - 1].split(' ').slice(1).join(' '));
    ok('التاريخ الصح بيوصل زي ما هو', () => assert.ok(b3.systemInstruction.parts[0].text.indexOf('2026-12-14') > -1));
    ok('والساعة الصح بتوصل', () => assert.ok(b3.systemInstruction.parts[0].text.indexOf('09:30') > -1));
    ok('ومفيش أسماء صفوف في السياق', () => assert.strictEqual(JSON.stringify(b3.contents), JSON.stringify([{ role: 'user', parts: [{ text: 'إزاي أظبط نومي؟' }] }])));
  } finally {
    global.fetch = realFetch;
  }
  if (fails.length) {
    console.log(fails.join('\n'));
    process.exit(1);
  }
  console.log('chat-rules: ' + pass + ' passed');
})();
