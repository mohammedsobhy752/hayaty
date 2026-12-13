/* عرض الكمبينز — ملف واحد بيستخدمه التطبيق والصفحة العامة اللي بتتشارك.
   المحتوى بيفضل مبني (أقسام وبلوكات) زي ما هو في JSON، عشان ينفع يتحول لسكريبت فيديو بعدين. */
(function () {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function arNum(n) { return String(n == null ? '' : n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); }

  var STRENGTH = {
    strong: { label: 'دليل قوي', cls: 'strong' },
    moderate: { label: 'دليل متوسط', cls: 'moderate' },
    mixed: { label: 'دليل مختلط', cls: 'mixed' }
  };

  function sourceById(camp, id) {
    var list = camp.sources || [];
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) return list[i]; }
    return null;
  }
  function sourceChips(camp, ids) {
    if (!ids || !ids.length) return '';
    var out = '<div class="cp-chips">';
    ids.forEach(function (id) {
      var s = sourceById(camp, id);
      var label = s ? (s.authors ? String(s.authors).split(',')[0] : id) : id;
      out += '<span class="cp-chip" title="' + esc(s ? s.title : id) + '">' + esc(label) + '</span>';
    });
    return out + '</div>';
  }
  function bullets(list) {
    if (!list || !list.length) return '';
    return '<ul class="cp-bullets">' + list.map(function (b) {
      return '<li>' + (b.bold ? '<b>' + esc(b.bold) + '</b> ' : '') + esc(b.text || '') + '</li>';
    }).join('') + '</ul>';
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
      if (b.paragraphs) h += b.paragraphs.map(function (p) { return '<p class="cp-para">' + esc(p) + '</p>'; }).join('');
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
        '<h4>' + esc(b.title) + '</h4></div>';
      if (b.steps && b.steps.length) {
        h2 += '<ol class="cp-steps">' + b.steps.map(function (s) {
          return '<li>' + (s.clock ? '<span class="cp-clock">' + esc(s.clock) + '</span>' : '') +
            '<span class="cp-steptext">' + esc(s.text) + '</span>' +
            sourceChips(camp, s.sources) + '</li>';
        }).join('') + '</ol>';
      }
      if (b.bullets) h2 += bullets(b.bullets);
      h2 += sourceChips(camp, b.sources);
      return h2 + '</div>';
    }
    if (t === 'habit_list') {
      return '<div class="cp-habits">' + (b.habits || []).map(function (hb) {
        return '<div class="cp-habit"><b>' + esc(hb.title) + '</b>' +
          (hb.desc ? '<span>' + esc(hb.desc) + '</span>' : '') +
          (hb.ref ? '<span class="cp-ref">' + esc(hb.ref) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    if (t === 'app_map') {
      var h3 = '<div class="cp-appmap">' + (b.title ? '<h4>' + esc(b.title) + '</h4>' : '');
      h3 += (b.items || []).map(function (it) {
        return '<div class="cp-maprow"><span class="cp-where">' + esc(it.where) + '</span><span>' + esc(it.text) + '</span></div>';
      }).join('');
      return h3 + '</div>';
    }
    if (t === 'source_list') {
      var ids = b.source_ids || [];
      var h4 = '<div class="cp-sources">';
      ids.forEach(function (id, i) {
        var s = sourceById(camp, id);
        if (!s) { h4 += '<div class="cp-src"><span class="cp-srcn">' + arNum(i + 1) + '</span><span dir="ltr" class="cp-srcline">' + esc(id) + '</span></div>'; return; }
        h4 += '<div class="cp-src"><span class="cp-srcn">' + arNum(i + 1) + '</span>' +
          '<div class="cp-srcbody"><div dir="ltr" class="cp-srcline">' + esc(s.authors || '') + ' (' + esc(s.year || '') + '). ' + esc(s.title || '') + '. <i>' + esc(s.journal || '') + '</i>.</div>' +
          (s.url ? '<a dir="ltr" class="cp-srcurl" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url) + '</a>' : '') +
          '</div></div>';
      });
      return h4 + '</div>';
    }
    return '';
  }

  function reviewBlock(camp) {
    var r = camp.review;
    if (!r) return '';
    var h = '<div class="cp-review"><div class="cp-reviewhead"><h4>المراجعة</h4><span>' + esc(r.cadence === 'weekly' ? 'كل أسبوع' : (r.cadence || '')) + '</span></div>';
    h += '<div class="cp-metrics">' + (r.metrics || []).map(function (m) {
      return '<div class="cp-metric"><span>' + esc(m.label) + '</span><b dir="ltr">' + esc(m.target || '') + '</b></div>';
    }).join('') + '</div>';
    if (r.verdict_note) h += '<p class="cp-para">' + esc(r.verdict_note) + '</p>';
    if (r.verdict_after_days) h += '<p class="cp-meta">الحكم بعد ' + arNum(r.verdict_after_days) + ' يوم.</p>';
    return h + '</div>';
  }

  function page(camp, opts) {
    opts = opts || {};
    var h = '';
    h += '<div class="cp-head">';
    if (camp.kicker) h += '<p class="cp-kicker">' + esc(camp.kicker) + '</p>';
    h += '<h3 class="cp-title">' + esc(camp.title) + '</h3>';
    if (camp.subtitle) h += '<p class="cp-sub">' + esc(camp.subtitle) + '</p>';
    h += '<p class="cp-meta">' + (camp.reading_minutes ? arNum(camp.reading_minutes) + ' دقايق قراية' : '') +
      (camp.locale ? ' · ' + esc(camp.locale) : '') + '</p>';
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
