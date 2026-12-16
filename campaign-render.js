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
    if (t === 'para' || t === 'p') t = 'paragraph';
    if (t === 'quote') {
      return '<figure class="cp-quote"><blockquote>' + esc(b.text) + '</blockquote>' +
        (b.source ? '<figcaption>' + esc(b.source) + '</figcaption>' : '') + '</figure>';
    }
    if (t === 'note') {
      return '<p class="doc-note">' + (b.title ? '<b>' + esc(b.title) + '</b> ' : '') + esc(b.text) + '</p>';
    }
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
      var ids = b.source_ids || b.sources || (camp.sources || []);
      var h4 = '<div class="cp-sources">';
      ids.forEach(function (item, i) {
        var id = (typeof item === 'string') ? item : (item && item.id);
        var s = sourceById(camp, id) || ((typeof item === 'object') ? item : null);
        var line = s ? sourceLine(s) : String(id || '');
        /* رقم المصدر بييجي من الملف لو موجود: الترتيب بيكبر بدفعات والمصادر مبتترقّمش من الأول */
        var sn = (s && s.n != null) ? s.n : (i + 1);
        var url = s && s.url ? s.url : '';
        h4 += '<div class="cp-src"><span class="cp-srcn">' + arNum(sn) + '</span>' +
          '<div class="cp-srcbody"><div dir="' + dirOf(line) + '" class="cp-srcline">' + esc(line) + '</div>' +
          (url ? '<a dir="' + dirOf(url) + '" class="cp-srcurl" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(url) + '</a>' : '') +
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

  /* ---------- الصفحة كصفحة مجلة، مش كارت ورا كارت ---------- */
  function figSrc(slug, file) {
    var base = String(file || '').split('/').pop();
    return 'campaigns/' + slug + '/figures/' + base;
  }
  function figureBlock(slug, fig) {
    var w = fig.width || 1440, hh = fig.height || 900;
    var out = '<figure class="doc-fig">';
    out += '<img src="' + esc(figSrc(slug, fig.file)) + '" alt="' + esc(fig.title || '') + '" width="' + w + '" height="' + hh + '" loading="lazy" decoding="async">';
    out += '<figcaption>';
    if (fig.title) out += '<span class="fig-t">' + esc(fig.title) + '</span>';
    if (fig.caption) out += '<span class="fig-c">' + esc(fig.caption) + '</span>';
    if (fig.source) out += '<span class="fig-s">' + esc(fig.source) + '</span>';
    return out + '</figcaption></figure>';
  }
  function bigNumber(headline, fallbackLabel) {
    var t = String(headline || '').trim();
    var m = /^([\u0660-\u06690-9][\u0660-\u06690-9\u066B\u066C.,]*\s*(?:٪|%|دقيقة|دقايق|ساعة|ساعات|كيلو|كيلوجرام|مرة|ألف)?)\s*(.*)$/.exec(t);
    if (!m) return { big: t, label: fallbackLabel || '' };
    return { big: m[1], label: m[2] || fallbackLabel || '' };
  }
  function numbersBand(figs, inApp) {
    var picks = (figs || []).slice(0, 3);
    if (!picks.length) return '';
    var out = '<section class="doc-nums"><p class="nums-h">الأرقام اللي تستاهل تفتكرها</p><div class="nums-grid">';
    picks.forEach(function (f) {
      var bn = bigNumber(f.headline, f.title);
      out += '<a class="doc-num" ' + tocHref(f.section || '', inApp) + '>' +
        '<b>' + esc(bn.big) + '</b>' +
        (bn.label ? '<span class="num-l">' + esc(bn.label) + '</span>' : '') +
        (f.source ? '<span class="num-s">' + esc(f.source) + '</span>' : '') +
        '</a>';
    });
    return out + '</div></section>';
  }
  /* جوه التطبيق الهاش بيتحكم في التاب والصفحة، فلو الرابط غيّر الهاش التطبيق بيقفل الكمبين.
     عشان كده جوه التطبيق بنستخدم data-toc والتطبيق هو اللي بيعمل scroll،
     وفي صفحة المشاركة الواقفة بيفضل رابط عادي #sec-. */
  function tocHref(id, inApp) {
    return inApp ? 'href="#" data-toc="sec-' + esc(id) + '"' : 'href="#sec-' + esc(id) + '"';
  }
  /* «٣ حلقات» مش «٣ حلقة»: الجمع بيتظبط على العدد */
  var PLURALS = { 'حلقة': 'حلقات', 'محور': 'محاور', 'فكرة': 'أفكار', 'خطوة': 'خطوات', 'درس': 'دروس' };
  function unitWord(n, unit) {
    unit = unit || 'أقسام';
    var pl = PLURALS[unit];
    if (!pl) return unit;
    return (n === 2 || (n >= 3 && n <= 10)) ? pl : unit;
  }
  /* الفكرة ممكن تيجي سطرين: سطر أول في العنوان وسطر تاني تحته */
  function titleLines(sec) {
    var parts = String(sec.title == null ? '' : sec.title).split('\n').filter(function (x) { return String(x).trim() !== ''; });
    if (sec.title2) parts.push(sec.title2);
    if (!parts.length) return '';
    var out = esc(parts[0]);
    for (var i = 1; i < parts.length; i++) out += '<span class="t2">' + esc(parts[i]) + '</span>';
    return out;
  }
  function hasArabic(t) { return /[\u0600-\u06FF]/.test(String(t || '')); }
  function dirOf(t) { return hasArabic(t) ? 'rtl' : 'ltr'; }
  function tagChip(t) { return t ? '<span class="doc-tag">' + esc(t) + '</span>' : ''; }
  /* كمبين المحاور: الوحدة «محور»، ومفيش «نقطة بدليل» لأنه نصوص مش بلوكات دليل */
  function isThemes(camp) { return camp && camp.shape === 'themes'; }
  function campUnit(camp) { return camp.unit || (isThemes(camp) ? 'محور' : ''); }
  /* «٥ مصادر» مش «٥ مصدر»: المصدر ليه جمع تالت على عدد */
  function sourceWord(n) {
    n = Number(n) || 0;
    if (n === 1) return 'مصدر';
    if (n === 2) return 'مصدرين';
    if (n >= 3 && n <= 10) return 'مصادر';
    return 'مصدر';
  }
  /* «١١ دقيقة» مش «١١ دقايق»: الجمع بيتظبط على العدد زي الوحدة */
  function minuteWord(n) {
    n = Number(n) || 0;
    return (n === 2 || (n >= 3 && n <= 10)) ? 'دقايق' : 'دقيقة';
  }
  /* أرقام الكمبين بتتحسب من ملفه، مش بتتكتب بإيد في أي مكان.
     نقطة بدليل = بلوك claim. الكمبينز القديمة اللي اتبنت قبل ما النوع يتوحّد
     بتستخدم callout لنفس المعنى، فلو مفيش claim بنعدّ الـcallout. */
  function countClaims(camp) {
    var claims = 0, callouts = 0;
    (function walk(secs) {
      (secs || []).forEach(function (s) {
        (s.blocks || []).forEach(function (b) {
          if (!b) return;
          if (b.type === 'claim') claims++;
          else if (b.type === 'callout') callouts++;
        });
        walk(s.sections);
      });
    })(camp.sections);
    return claims || callouts;
  }
  /* الأفكار = سطور الفهرس اللي جوه كل حلقة */
  function countIdeas(camp) {
    var n = 0;
    (camp.sections || []).forEach(function (s) { if (Array.isArray(s.ideas)) n += s.ideas.length; });
    return n;
  }
  function countSources(camp) {
    var n = Array.isArray(camp.sources) ? camp.sources.length : 0;
    (camp.sections || []).forEach(function (s) { if (Array.isArray(s.sources)) n += s.sources.length; });
    return n;
  }
  function countMinutes(camp) {
    if (camp.reading_minutes) return Number(camp.reading_minutes) || 0;
    var m = 0;
    (camp.sections || []).forEach(function (s) { if (s.reading_minutes) m += Number(s.reading_minutes) || 0; });
    return m;
  }
  function counts(camp) {
    return {
      sections: (camp.sections || []).length,
      claims: countClaims(camp),
      sources: countSources(camp),
      ideas: countIdeas(camp),
      minutes: countMinutes(camp)
    };
  }
  function byOrder(a, b) { return (a.order || 0) - (b.order || 0); }
  function subSections(sec) { return (sec && sec.sections ? sec.sections.slice().sort(byOrder) : []); }
  /* سطور الأفكار: رقم + طاج + الفكرة، وتحتها جملة الشرح بسطر رمادي */
  function ideaRows(sec, inApp) {
    /* ١١-٣٠ فكرة: نضيّق المسافات بدل ما كام سطر يفضلوا لوحدهم في صفحة فاضية */
    var ideaCount = (sec.ideas || []).length;
    var out = '<ol class="toc-ideas' + ((ideaCount >= 11 && ideaCount <= 30) ? ' toc-tight' : '') + '">';
    /* الفهرس بيتقسم على صفحات متساوية بدل ما كام سطر يقعوا لوحدهم في صفحة فاضية:
       ١٧ سطر بيقعدوا في الصفحة، فعدد الصفحات = سطور ÷ ١٧، والقطع عند كل صفحة بالتساوي */
    var perPage = 17;
    var tocPages = ideaCount > perPage ? Math.ceil(ideaCount / perPage) : 1;
    var chunk = tocPages > 1 ? Math.ceil(ideaCount / tocPages) : 0;
    (sec.ideas || []).forEach(function (it, i) {
      var href = it.id ? ' ' + tocHref(it.id, inApp) : '';
      var brk = (chunk && i > 0 && i % chunk === 0 && i < ideaCount - 1) ? ' class="toc-newpage"' : '';
      out += '<li' + brk + '>' + (it.id ? '<a' + href + '>' : '<span class="toc-row">') +
        '<span class="toc-n">' + arNum(it.n || i + 1) + '</span>' + tagChip(it.tag) +
        '<span class="toc-idea"><b>' + esc(it.title || '') + '</b>' +
        (it.gloss ? '<span class="toc-gloss">' + esc(it.gloss) + '</span>' : '') + '</span>' +
        (it.id ? '</a>' : '</span>') + '</li>';
    });
    return out + '</ol>';
  }
  function tocHtml(secs, inApp) {
    if (!secs.length) return '';
    /* الفكرة المكتوبة كاملة بتظهر في الفهرس على سطر الفكرة نفسها، مش سطر تاني */
    var linked = {};
    secs.forEach(function (s) { (s.ideas || []).forEach(function (it) { if (it.id) linked[it.id] = 1; }); });
    var rows = secs.filter(function (s) { return !linked[s.id] && s.toc !== false; });
    var anyIdeas = secs.some(function (s) { return (s.ideas || []).length; });
    /* «المحتويات» بتظهر لما مفيش عنوان مجموعة. الفهرس المسطّح (أفكار بس) محتاج
       سطر يقول إن دي محتويات؛ وفهرس فيه عنوان مجموعة مش محتاج تكرار. */
    var groupHeading = secs.some(function (s) { return (s.ideas || []).length && s.toc_title; });
    var out = '<nav class="doc-toc' + (anyIdeas ? ' with-ideas' : '') + '" aria-label="المحتويات">' +
      (groupHeading ? '' : '<p class="toc-h">المحتويات</p>') + '<ol>';
    rows.forEach(function (s) {
      if ((s.ideas || []).length) {
        /* عنوان المجموعة وسطر الحلقة اختياريين: الفهرس ممكن يبقى سطور أفكار بس */
        out += '<li class="toc-group">' +
          (s.from ? '<p class="toc-from">' + esc(s.from) + '</p>' : '') +
          (s.toc_title ? '<h3 class="toc-gt">' + esc(s.toc_title) + '</h3>' : '') +
          ideaRows(s, inApp) + '</li>';
        return;
      }
      out += '<li><a ' + tocHref(s.id, inApp) + '><span class="toc-n">' + arNum(s.order || 0) + '</span><span class="toc-t">' + esc(s.title) + '</span></a>';
      var subs = subSections(s);
      if (subs.length) {
        out += '<ol class="toc-sub">';
        subs.forEach(function (sub) {
          out += '<li><a ' + tocHref(s.id + '-' + sub.id, inApp) + '><span class="toc-n">' + arNum(sub.order || 0) + '</span><span class="toc-t">' + esc(sub.title) + '</span></a></li>';
        });
        out += '</ol>';
      }
      out += '</li>';
    });
    return out + '</ol></nav>';
  }

  /* ترويسة الصفحة في الورق: اسم القسم اللي الصفحة دي منه.
     Chrome مابيدعمش string-set، بس بيدعم الصفحات المسمّاة (@page name)،
     فبنجهّز @page لكل قسم ونحط page:<name> على القسم نفسه. */
  function cssStr(t) {
    return String(t == null ? '' : t).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ').trim();
  }
  function runHead(sec) {
    if (sec.runhead) return sec.runhead;
    var first = String(sec.title == null ? '' : sec.title).split('\n')[0];
    var k = sec.kicker || '';
    return k ? (first ? k + ' · ' + first : k) : first;
  }
  function page(camp, opts) {
    opts = opts || {};
    var slug = opts.slug || camp.slug || '';
    var figs = opts.figures || camp.figures || [];
    var secs = (camp.sections || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    var h = '<article class="doc">';
    h += '<header class="doc-head">';
    if (camp.kicker) h += '<p class="doc-kicker">' + esc(camp.kicker) + '</p>';
    if (camp.preline) h += '<p class="doc-pre">' + esc(camp.preline) + '</p>';
    h += '<h1 class="doc-title">' + esc(camp.title) + '</h1>';
    var lead = pick(camp.subtitle, '', '');
    if (lead) h += '<p class="doc-lead">' + esc(lead) + '</p>';
    if (camp.lede && camp.lede !== lead) h += '<p class="doc-lede">' + esc(camp.lede) + '</p>';
    var n = counts(camp);
    var bits = [];
    if (n.minutes) bits.push(arNum(n.minutes) + ' ' + minuteWord(n.minutes) + ' قراية');
    var shown = (isThemes(camp) && n.ideas) ? n.ideas : secs.length;
    bits.push(arNum(shown) + ' ' + unitWord(shown, campUnit(camp)));
    if (n.sources) bits.push(arNum(n.sources) + ' ' + sourceWord(n.sources));
    h += '<p class="doc-meta">' + bits.join(' · ') + '</p>';
    var pdfHref = (camp.pdf === null) ? '' : (camp.pdf || opts.pdf);
    if (pdfHref) h += '<p class="doc-dl"><a href="' + esc(pdfHref) + '" download>نزّل الملف كـ PDF</a></p>';
    h += '</header>';
    h += numbersBand(figs, opts.inApp);
    h += tocHtml(secs, opts.inApp);
    var reviewDone = false;
    function reviewHtml(host) {
      if (reviewDone) return '';
      var r = host && host.review;
      if (!r) return '';
      reviewDone = true;
      return reviewBlock(host);
    }
    function isMeasure(x) { return !!x && (x.id === 'measure' || /بيتقاس/.test(String(x.title || ''))); }
    /* قسم فيه أفكار ومفيش متن = سطور الفهرس بس، مش قسم في النص */
    var pageCss = [];
    /* اسم القسم في ترويسة الورق بيحتاج صفحة مسمّاة، وتغيير الاسم في Chrome
       بيفرض فاصل صفحة. فبنسمّي بس القسم اللي بادئ صفحة أصلاً (أول قسم أو قسم
       كبير). الأقسام اللي بتمشي ورا بعض بتاخد اسم الكمبين، عشان ما نضيفش صفحات
       ولا نكتب اسم محور على صفحة فيها محورين. */
    function namePage(sec, i, head, forced) {
      if (!forced) return '';
      var nm = 'cp' + i;
      pageCss.push('@page ' + nm + '{@bottom-right{content:"' + cssStr(head) + '"}}');
      return 'page:' + nm;
    }
    var bodySecs = secs.filter(function (s) {
      return !((s.ideas && s.ideas.length) && !(s.blocks && s.blocks.length) && !subSections(s).length);
    });
    bodySecs.forEach(function (sec, si) {
      /* القسم ممكن يكون حلقة كاملة جواه أقسامها: بنرسمها متداخلة بترتيبها،
         والمصادر بتتحل من مصادر الحلقة نفسها مش من الكمبين كله. */
      var ctx = (sec.sources && sec.sources.length) ? { sources: sec.sources } : camp;
      var themes = isThemes(camp);
      var pg = namePage(sec, si, runHead(sec), !!sec.major);
      h += '<section class="doc-sec' + (si === 0 ? ' doc-sec-first' : '') + (sec.major ? ' doc-sec-major' : '') + (themes ? ' doc-sec-theme' : '') + '" id="sec-' + esc(sec.id) + '"' + (pg ? ' style="' + pg + '"' : '') + '>';
      if (themes && (sec.kicker || sec.tag)) {
        h += '<p class="doc-kicker">' + (sec.kicker ? '<span>' + esc(sec.kicker) + '</span>' : '') + tagChip(sec.tag) + '</p>';
      }
      h += '<div class="sec-head' + (themes ? ' theme' : '') + '">' +
        (themes ? '' : '<span class="sec-n">' + arNum(sec.order || 0) + '</span>') +
        '<h2>' + titleLines(sec) + '</h2></div>';
      if (!themes && sec.kicker) h += '<p class="doc-kicker">' + esc(sec.kicker) + '</p>';
      if (sec.hook) h += '<p class="doc-hook">' + esc(sec.hook) + '</p>';
      var slead = pick(sec.subtitle, '');
      if (slead) h += '<p class="doc-lead">' + esc(slead) + '</p>';
      if (sec.lede && sec.lede !== slead) h += '<p class="doc-lede">' + esc(sec.lede) + '</p>';
      if (sec.meta) h += '<p class="doc-meta">' + esc(sec.meta) + '</p>';
      /* بلوكات القسم نفسه بتترسم الأول (مقدمة الحلقة مثلًا)، وبعدها أقسامها
         لو فيها أقسام — مش واحدة بدل التانية. */
      (sec.blocks || []).forEach(function (b) { h += block(ctx, b); });
      var subs = subSections(sec);
      if (subs.length) {
        subs.forEach(function (sub) {
          h += '<section class="doc-sub" id="sec-' + esc(sec.id) + '-' + esc(sub.id) + '">';
          h += '<div class="sec-head sub"><span class="sec-n">' + arNum(sub.order || 0) + '</span><h3>' + esc(sub.title) + '</h3></div>';
          (sub.blocks || []).forEach(function (b) { h += block(ctx, b); });
          if (isMeasure(sub)) h += reviewHtml(sec.review ? sec : ctx);
          figs.filter(function (f) { return f.section === (sec.id + '-' + sub.id) || f.section === sub.id; })
            .forEach(function (f) { h += figureBlock(slug, f); });
          h += '</section>';
        });
      } else {
        if (isMeasure(sec)) h += reviewHtml(sec.review ? sec : camp);
        figs.filter(function (f) { return f.section === sec.id; }).forEach(function (f) { h += figureBlock(slug, f); });
      }
      if (sec.safety_note) h += '<p class="doc-note"><b>قبل ما تبدأ</b> ' + esc(sec.safety_note) + '</p>';
      h += '</section>';
    });
    /* صفحة آخر الملف (المصادر): قسم كبير بعنوانه، القايمة مرة واحدة */
    if (camp.tail) {
      var tl = camp.tail;
      h += '<section class="doc-sec doc-sec-major" id="sec-' + esc(tl.id || 'tail') + '" style="' + namePage(tl, 'tail', pick(tl.runhead, runHead(tl)), true) + '">';
      if (tl.kicker) h += '<p class="doc-kicker">' + esc(tl.kicker) + '</p>';
      h += '<div class="sec-head' + (isThemes(camp) ? ' theme' : '') + '"><h2>' + esc(tl.title || '') + '</h2></div>';
      (tl.blocks || []).forEach(function (b) { h += block(camp, b); });
      if (tl.note) h += '<p class="doc-note">' + esc(tl.note) + '</p>';
      h += '</section>';
    }
    /* بلوكات على مستوى الكمبين كله: قايمة المصادر مرة واحدة في الآخر */
    (camp.blocks || []).forEach(function (b) { h += block(camp, b); });
    /* لو مفيش قسم اتسمى «اللي بيتقاس»، المراجعة بتتحط في الآخر بدل ما تختفي في صمت */
    var reviewInSection = reviewDone;
    h += reviewHtml(camp);
    if (camp.review && !reviewInSection && window.console) console.warn('review: مفيش قسم قياس، البلوك اتحط في آخر الكمبين');
    if (camp.safety_note) h += '<p class="doc-note"><b>قبل ما تبدأ</b> ' + esc(camp.safety_note) + '</p>';
    if (camp.meta) h += '<p class="doc-foot">' + esc(camp.meta) + '</p>';
    var head = pick(camp.runhead, camp.title);
    h += '<style>@page{@bottom-right{content:"' + cssStr(head) + '"}}' + pageCss.join('') + '</style>';
    return h + '</article>';
  }

  function card(camp) {
    var slug = esc(camp.slug);
    var n = counts(camp);
    var sub = pick(camp.hook, camp.subtitle, '');
    var shown = (isThemes(camp) && n.ideas) ? n.ideas : n.sections;
    var metaLine = isThemes(camp)
      ? arNum(shown) + ' ' + esc(unitWord(shown, campUnit(camp))) + (n.sources ? ' · ' + arNum(n.sources) + ' ' + sourceWord(n.sources) : '')
      : arNum(shown) + ' ' + esc(unitWord(shown, campUnit(camp))) + ' · ' + arNum(n.claims) + ' نقطة بدليل · ' + arNum(n.sources) + ' ' + sourceWord(n.sources);
    return '<div class="lcard cp-card" data-act="open-camp" data-id="' + slug + '">' +
      '<button class="lopen" data-act="open-camp" data-id="' + slug + '">' +
      '<b>' + esc(camp.title || camp.kicker) + '</b>' +
      '<span class="ltag">قراية ' + arNum(n.minutes) + ' ' + minuteWord(n.minutes) + '</span></button>' +
      (sub ? '<p class="cp-cardsub">' + esc(sub) + '</p>' : '') +
      '<p class="cp-cardmeta">' + metaLine + '</p></div>';
  }

  window.CAMPAIGN = { page: page, card: card, esc: esc, arNum: arNum, counts: counts, minuteWord: minuteWord, unitWord: unitWord, sourceWord: sourceWord };
})();
