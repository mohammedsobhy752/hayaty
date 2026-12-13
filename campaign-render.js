/* عرض الكمبينز — ملف واحد بيستخدمه التطبيق والصفحة العامة اللي بتتشارك.
   المحتوى بيفضل مبني (أقسام وبلوكات) زي ما هو في JSON، عشان ينفع يتحول لسكريبت فيديو بعدين.
   النسخة دي بتستقبل كمان الشكل التاني اللي الكمبينز التانية جت بيه:
   subtitle/lede، stage.title/t، app_map.items/paragraphs، source_list.source_ids/sources،
   habit_list (title/desc أو name/text)، sources (بكتّاب أو من غيرهم)، وreview بشكلين. */
(function () {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function arNum(n) { return String(n == null ? '' : n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); }
  function pick() { for (var i = 0; i < arguments.length; i++) { var v = arguments[i]; if (v !== undefined && v !== null && v !== '') return v; } return ''; }

  var STRENGTH = {
    strong: { label: 'دليل قوي', cls: 'strong' },
    moderate: { label: 'دليل متوسط', cls: 'moderate' },
    mixed: { label: 'دليل مختلط', cls: 'mixed' }
  };

  function sourceById(camp, id) {
    var list = camp.sources || [];
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id === id) return list[i]; }
    return null;
  }
  function shortLabel(s, id) {
    if (!s) return id;
    var a = pick(s.authors, '');
    if (a) return String(a).split(',')[0].trim();
    var t = pick(s.title, '');
    if (!t) return id;
    var cut = String(t).split('(')[0].replace(/[,.]\s*$/, '').trim();
    if (cut && cut.length <= 28) return cut;
    return String(t).slice(0, 24).replace(/[,.]\s*$/, '') + '…';
  }
  function sourceLine(s) {
    if (!s) return '';
    var authors = pick(s.authors, '');
    var year = pick(s.year, '');
    var journal = pick(s.journal, '');
    var title = pick(s.title, '');
    if (authors) {
      return authors + (year ? ' (' + year + '). ' : '. ') + title + (journal ? '. ' + journal + '.' : '.');
    }
    return title;
  }
  function sourceChips(camp, ids) {
    if (!ids || !ids.length) return '';
    var out = '<div class="cp-chips">';
    ids.forEach(function (id) {
      var s = sourceById(camp, id);
      out += '<span class="cp-chip" title="' + esc(s ? sourceLine(s) : id) + '">' + esc(shortLabel(s, id)) + '</span>';
    });
    return out + '</div>';
  }
  function bullets(list) {
    if (!list || !list.length) return '';
    return '<ul class="cp-bullets">' + list.map(function (b) {
      if (typeof b === 'string') return '<li>' + esc(b) + '</li>';
      return '<li>' + (b.bold ? '<b>' + esc(b.bold) + '</b> ' : '') + esc(b.text || '') + '</li>';
    }).join('') + '</ul>';
  }
  function paras(list) {
    if (!list || !list.length) return '';
    return list.map(function (p) { return '<p class="cp-para">' + esc(typeof p === 'string' ? p : (p.text || '')) + '</p>'; }).join('');
  }

  function block(camp, b) {
    var t = b && b.type;
    if (t === 'paragraph') {
      return '<p class="cp-para' + (b.lead ? ' lead' : '') + '">' + esc(b.text) + '</p>' + sourceChips(camp, b.sources);
    }
    if (t === 'claim') {
      var st = STRENGTH[b.strength] || { label: 'دليل', cls: 'mixed' };
      var h = '<div class="cp-claim">';
      h += '<div class="cp-claimhead">';
      if (b.n) h += '<span class="cp-num">' + esc(b.n) + '</span>';
      h += '<h4>' + esc(b.title) + '</h4>';
      h += '<span class="cp-strength ' + st.cls + '">' + esc(st.label) + '</span>';
      h += '</div>';
      h += paras(b.paragraphs);
      if (b.bullets) h += bullets(b.bullets);
      if (b.caveat) h += '<div class="cp-caveat"><b>التحفظ</b><span>' + esc(b.caveat) + '</span></div>';
      h += sourceChips(camp, b.sources);
      return h + '</div>';
    }
    if (t === 'callout') {
      return '<div class="cp-callout">' + (b.tag ? '<span class="cp-tag">' + esc(b.tag) + '</span>' : '') +
        '<p>' + esc(b.text) + '</p>' + sourceChips(camp, b.sources) + '</div>';
    }
    if (t === 'stage') {
      var h2 = '<div class="cp-stage">';
      h2 += '<div class="cp-stagehead">' + (b.badge ? '<span class="cp-badge">' + esc(b.badge) + '</span>' : '') +
        '<h4>' + esc(pick(b.title, b.t, '')) + '</h4></div>';
      if (b.steps && b.steps.length) {
        h2 += '<ol class="cp-steps">' + b.steps.map(function (s) {
          if (typeof s === 'string') return '<li><span class="cp-steptext">' + esc(s) + '</span></li>';
          return '<li>' + (s.clock ? '<span class="cp-clock">' + esc(s.clock) + '</span>' : '') +
            '<span class="cp-steptext">' + esc(s.text) + '</span>' +
            sourceChips(camp, s.sources) + '</li>';
        }).join('') + '</ol>';
      }
      if (b.bullets) h2 += bullets(b.bullets);
      if (b.paragraphs) h2 += paras(b.paragraphs);
      h2 += sourceChips(camp, b.sources);
      return h2 + '</div>';
    }
    if (t === 'habit_list') {
      return '<div class="cp-habits">' + (b.habits || []).map(function (hb) {
        var title = pick(hb.title, hb.name, '');
        var desc = pick(hb.desc, hb.text, '');
        return '<div class="cp-habit"><b>' + esc(title) + '</b>' +
          (desc ? '<span>' + esc(desc) + '</span>' : '') +
          (hb.ref ? '<span class="cp-ref">' + esc(hb.ref) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    if (t === 'app_map') {
      var h3 = '<div class="cp-appmap">' + (b.title ? '<h4>' + esc(b.title) + '</h4>' : '');
      if (b.items && b.items.length) {
        h3 += b.items.map(function (it) {
          return '<div class="cp-maprow"><span class="cp-where">' + esc(it.where || '') + '</span><span>' + esc(it.text || '') + '</span></div>';
        }).join('');
      }
      if (b.paragraphs && b.paragraphs.length) h3 += paras(b.paragraphs);
      return h3 + '</div>';
    }
    if (t === 'source_list') {
      var ids = b.source_ids || b.sources || [];
      var h4 = '<div class="cp-sources">';
      ids.forEach(function (item, i) {
        var id = (typeof item === 'string') ? item : (item && item.id);
        var s = sourceById(camp, id) || ((typeof item === 'object') ? item : null);
        var line = s ? sourceLine(s) : String(id || '');
        var url = s && s.url ? s.url : '';
        h4 += '<div class="cp-src"><span class="cp-srcn">' + arNum(i + 1) + '</span>' +
          '<div class="cp-srcbody"><div dir="ltr" class="cp-srcline">' + esc(line) + '</div>' +
          (url ? '<a dir="ltr" class="cp-srcurl" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(url) + '</a>' : '') +
          '</div></div>';
      });
      return h4 + '</div>';
    }
    return '';
  }

  function reviewBlock(camp) {
    var r = camp.review;
    if (!r) return '';
    var head = pick(r.title, 'المراجعة');
    var cadence = r.cadence ? (r.cadence === 'weekly' ? 'كل أسبوع' : r.cadence) : '';
    var afterDays = pick(r.verdict_after_days, r.after_days, '');
    var h = '<div class="cp-review"><div class="cp-reviewhead"><h4>' + esc(head) + '</h4>' + (cadence ? '<span>' + esc(cadence) + '</span>' : '') + '</div>';
    if (r.metrics && r.metrics.length) {
      h += '<div class="cp-metrics">' + r.metrics.map(function (m) {
        return '<div class="cp-metric"><span>' + esc(m.label) + '</span><b dir="ltr">' + esc(m.target || '') + '</b></div>';
      }).join('') + '</div>';
    }
    if (r.paragraphs && r.paragraphs.length) h += paras(r.paragraphs);
    if (r.verdict_note) h += '<p class="cp-para">' + esc(r.verdict_note) + '</p>';
    if (afterDays) h += '<p class="cp-meta">الحكم بعد ' + arNum(afterDays) + ' يوم.</p>';
    return h + '</div>';
  }

  function page(camp, opts) {
    opts = opts || {};
    var h = '';
    h += '<div class="cp-head">';
    if (camp.kicker) h += '<p class="cp-kicker">' + esc(camp.kicker) + '</p>';
    h += '<h3 class="cp-title">' + esc(camp.title) + '</h3>';
    var sub = pick(camp.subtitle, camp.lede, '');
    if (sub) h += '<p class="cp-sub">' + esc(sub) + '</p>';
    var bits = [];
    if (camp.reading_minutes) bits.push(arNum(camp.reading_minutes) + ' دقايق قراية');
    if (camp.meta) bits.push(esc(camp.meta));
    else if (camp.locale) bits.push(esc(camp.locale));
    if (bits.length) h += '<p class="cp-meta">' + bits.join(' · ') + '</p>';
    h += '</div>';
    (camp.sections || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); }).forEach(function (sec) {
      h += '<section class="cp-sec" id="sec-' + esc(sec.id) + '">';
      h += '<div class="cp-sechead"><span class="cp-secnum">' + arNum(sec.order || 0) + '</span><h3>' + esc(sec.title) + '</h3></div>';
      (sec.blocks || []).forEach(function (b) { h += block(camp, b); });
      if (sec.id === 'measure') h += reviewBlock(camp);
      h += '</section>';
    });
    if (camp.safety_note) h += '<div class="cp-safety"><b>قبل ما تبدأ</b><span>' + esc(camp.safety_note) + '</span></div>';
    return h;
  }

  function card(camp) {
    var slug = esc(camp.slug);
    return '<div class="lcard cp-card" data-act="open-camp" data-id="' + slug + '">' +
      '<button class="lopen" data-act="open-camp" data-id="' + slug + '">' +
      '<b>' + esc(camp.kicker || camp.title) + '</b>' +
      '<span class="ltag">' + arNum(camp.reading_minutes || 0) + ' دقايق</span></button>' +
      '<p class="cp-cardsub">' + esc(camp.title) + '</p>' +
      '<p class="cp-cardmeta">' + arNum(camp.sections || 0) + ' أقسام · ' + arNum(camp.claims || 0) + ' نقطة بدليل · ' + arNum(camp.sources || 0) + ' مصدر</p></div>';
  }

  window.CAMPAIGN = { page: page, card: card, esc: esc, arNum: arNum };
})();
