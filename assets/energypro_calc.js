/* Energy survey calculators. Plain JS, no external dependencies. All figures are estimates only. */
(function () {
  'use strict';
  function num(v) { if (v === null || v === undefined) return NaN; v = String(v).replace(/,/g, '').trim(); return v === '' ? NaN : Number(v); }
  function val(f, name) { var el = f.querySelector('[name="' + name + '"]'); return el ? num(el.value) : NaN; }
  function fmt(x, d) { if (!isFinite(x)) return '–'; return x.toLocaleString('he-IL', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dl(rows) { return '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>'; }
  function out(f, html, warn) { var o = f.querySelector('[data-out="res"]'); if (!o) return; o.innerHTML = html; o.classList.toggle('warn', !!warn); }
  function bad(f, msg) { out(f, '<p>' + esc(msg) + '</p>', true); }

  /* ---------- U-value ---------- */
  function relabel(tb) {
    Array.prototype.forEach.call(tb.rows, function (tr, i) {
      var n = i + 1;
      tr.querySelector('[name="m"]').setAttribute('aria-label', 'חומר, שכבה ' + n);
      tr.querySelector('[name="l"]').setAttribute('aria-label', 'מוליכות λ, שכבה ' + n);
      tr.querySelector('[name="d"]').setAttribute('aria-label', 'עובי בס״מ, שכבה ' + n);
      tr.querySelector('[data-act="del"] .sr-only').textContent = ' של שכבה ' + n;
    });
  }
  function uval(f) {
    var tb = f.querySelector('tbody'), sum = 0, ok = true, n = 0;
    Array.prototype.forEach.call(tb.rows, function (tr) {
      var l = num(tr.querySelector('[name="l"]').value), d = num(tr.querySelector('[name="d"]').value), c = tr.querySelector('[data-out="r"]');
      if (isFinite(l) && l > 0 && isFinite(d) && d >= 0) { var r = (d / 100) / l; sum += r; n++; c.textContent = fmt(r, 3); }
      else { c.textContent = '–'; ok = false; }
    });
    var rsi = val(f, 'u-rsi'), rse = val(f, 'u-rse');
    if (!ok || !n || !isFinite(rsi) || !isFinite(rse) || rsi < 0 || rse < 0) { bad(f, 'יש למלא λ חיובי ועובי לכל שכבה, ואת Rsi ו־Rse.'); return; }
    var R = rsi + sum + rse, U = 1 / R;
    out(f, '<h3>התוצאה</h3><p class="big">U = ' + fmt(U, 2) + ' W/m²K</p>' + dl([
      ['סכום השכבות Σr', fmt(sum, 3) + ' מ״ר·K/W'], ['התנגדות כוללת R', fmt(R, 3) + ' מ״ר·K/W'], ['מספר שכבות', fmt(n)]]) +
      '<p class="fine">את הדרישה לאלמנט ולאזור האקלים בודקים בת״י 1045. החישוב לא כולל גשרים תרמיים.</p>');
  }
  function initU(f) {
    var tb = f.querySelector('tbody');
    f.addEventListener('change', function (e) {
      if (e.target.name === 'm') { var o = e.target.selectedOptions[0], l = o.getAttribute('data-l'), li = e.target.closest('tr').querySelector('[name="l"]'); if (l) { li.value = l; } else { li.value = ''; li.focus(); } }
      uval(f);
    });
    f.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]'); if (!b) return;
      if (b.getAttribute('data-act') === 'add') {
        var tr = tb.rows[tb.rows.length - 1].cloneNode(true);
        tr.querySelector('[name="m"]').value = 'custom'; tr.querySelector('[name="l"]').value = ''; tr.querySelector('[name="d"]').value = '';
        tr.querySelector('[data-out="r"]').textContent = '–';
        tb.appendChild(tr); relabel(tb); tr.querySelector('[name="m"]').focus();
      } else if (b.getAttribute('data-act') === 'del') {
        if (tb.rows.length <= 1) return;
        var row = b.closest('tr'), idx = row.rowIndex; row.parentNode.removeChild(row); relabel(tb);
        var nxt = tb.rows[Math.min(idx - 1, tb.rows.length - 1)]; if (nxt) nxt.querySelector('[name="m"]').focus();
      }
      uval(f);
    });
  }

  /* ---------- EUI ---------- */
  function eui(f) {
    var a = val(f, 'e-area'), k = val(f, 'e-kwh'), o = val(f, 'e-oth'), t = val(f, 'e-tar');
    if (!isFinite(o)) o = 0;
    if (!(a > 0) || !(k >= 0)) { bad(f, 'יש להזין שטח חיובי וצריכת חשמל שנתית.'); return; }
    var e = (k + o) / a, rows = [['צריכה סגולית כוללת', fmt(e, 1) + ' קוט״ש למ״ר בשנה'], ['חשמל בלבד', fmt(k / a, 1) + ' קוט״ש למ״ר בשנה'],
      ['פליטות מחשמל', fmt(k * 0.0004702, 1) + ' טון CO₂e בשנה'], ['חשמל בטשע״ן (מצב סקר)', fmt(k * 0.00021, 1)]];
    if (t > 0) { rows.push(['עלות חשמל שנתית', fmt(k * t) + ' ₪'], ['עלות חשמל למ״ר', fmt(k * t / a, 1) + ' ₪ למ״ר בשנה']); }
    out(f, '<h3>התוצאה</h3><p class="big">' + fmt(e, 1) + ' קוט״ש למ״ר בשנה</p>' + dl(rows));
  }

  /* ---------- TOE ---------- */
  var TOE = { 't-ng': [0.0252, 0.0590798], 't-ds': [0.000859, 0.002715], 't-gs': [0.000792, 0.0023591], 't-lpg': [0.00113, 0.0029646], 't-fo': [0.959922, 3.094], 't-coal': [0.590379, 2.29] };
  function toe(f) {
    var m = (f.querySelector('[name="mode"]:checked') || {}).value || 'survey';
    var el = val(f, 't-el'); if (!isFinite(el)) el = 0;
    if (el < 0) { bad(f, 'ערכים לא יכולים להיות שליליים.'); return; }
    var tE = el * (m === 'report' ? 0.00026 : 0.00021), cE = el * (m === 'report' ? 0.0005821 : 0.0004702), tt = tE, cc = cE, neg = false;
    Object.keys(TOE).forEach(function (k) { var q = val(f, k); if (!isFinite(q)) q = 0; if (q < 0) neg = true; tt += q * TOE[k][0]; cc += q * TOE[k][1]; });
    if (neg) { bad(f, 'ערכים לא יכולים להיות שליליים.'); return; }
    var oth = tt - tE, tS = el * 0.00021 + oth, tR = el * 0.00026 + oth, msg = [];
    msg.push(tS > 1250 ? 'בחישוב לסקר (' + fmt(tS, 1) + ' טשע״ן): מעל 1,250, ולכן לפי משרד האנרגיה חלה חובת סקר אנרגיה אחת ל־4.5 שנים.' : 'בחישוב לסקר (' + fmt(tS, 1) + ' טשע״ן): עד 1,250, ולכן חובת הסקר התקופתי לא חלה לפי החישוב.');
    msg.push(tR >= 300 ? 'בחישוב לדוח השנתי (' + fmt(tR, 1) + ' טשע״ן): 300 ומעלה, ולכן נדרשים ממונה אנרגיה ודוח צריכה שנתי.' : 'בחישוב לדוח השנתי (' + fmt(tR, 1) + ' טשע״ן): מתחת ל־300, ולכן חובת הממונה והדוח לא חלה לפי החישוב.');
    msg = msg.join('</p><p>') + '</p><p class="fine">כל סף נבדק עם מקדם החשמל שלו, כמו בקובץ של משרד האנרגיה. לפני החלטה, כדאי לבדוק גם בקובץ הרשמי.';
    out(f, '<h3>התוצאה</h3><p class="big">' + fmt(tt, 1) + ' טשע״ן בשנה</p>' + dl([
      ['מתוכם חשמל', fmt(tE, 1) + ' טשע״ן'], ['פליטות', fmt(cc, 1) + ' טון CO₂e בשנה'], ['מקדם חשמל', m === 'report' ? '0.00026 (דוח שנתי)' : '0.00021 (סקר)']]) + '<p>' + msg + '</p>', tR >= 300);
  }

  /* ---------- Payback ---------- */
  function npvAt(I, S, g, r, n) { var v = -I; for (var t = 1; t <= n; t++) { v += S * Math.pow(1 + g, t - 1) / Math.pow(1 + r, t); } return v; }
  function payback(f) {
    var I = val(f, 'p-inv'), k = val(f, 'p-kwh'), tar = val(f, 'p-tar'), om = val(f, 'p-om'), n = Math.round(val(f, 'p-life')), r = val(f, 'p-r') / 100, g = val(f, 'p-g') / 100;
    if (!isFinite(om)) om = 0; if (!isFinite(g)) g = 0;
    if (!(I > 0) || !(k >= 0) || !(tar >= 0) || !(n >= 1) || !isFinite(r) || r <= -1) { bad(f, 'יש להזין השקעה, חיסכון, תעריף, אורך חיים ושיעור היוון.'); return; }
    var S = k * tar + om;
    if (!(S > 0)) { bad(f, 'החיסכון השנתי נטו אינו חיובי, ולכן אין החזר.'); return; }
    var npv = npvAt(I, S, g, r, n), irr = NaN;
    var lo = -0.99, hi = 10, flo = npvAt(I, S, g, lo, n), fhi = npvAt(I, S, g, hi, n);
    if (flo * fhi < 0) { for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2, fm = npvAt(I, S, g, mid, n); if (fm * flo > 0) { lo = mid; flo = fm; } else { hi = mid; } } irr = (lo + hi) / 2; }
    var cum = 0, yr = NaN; for (var t = 1; t <= n; t++) { var s = S * Math.pow(1 + g, t - 1); if (cum + s >= I) { yr = t - 1 + (I - cum) / s; break; } cum += s; }
    out(f, '<h3>התוצאה</h3><p class="big">החזר פשוט: ' + fmt(I / S, 1) + ' שנים</p>' + dl([
      ['חיסכון שנתי נטו (שנה ראשונה)', fmt(S) + ' ₪'], ['החזר בהתחשב בשינוי התעריף', isFinite(yr) ? fmt(yr, 1) + ' שנים' : 'לא בתוך אורך החיים'],
      ['ערך נוכחי נקי', fmt(npv) + ' ₪'], ['שיעור תשואה פנימי', isFinite(irr) ? fmt(irr * 100, 1) + '%' : 'לא נמצא בטווח']]), npv < 0);
  }

  /* ---------- PV ---------- */
  function pv(f) {
    var ty = f.querySelector('[name="v-type"]').value, A = val(f, 'v-roof'), u = val(f, 'v-use') / 100, m2 = val(f, 'v-m2'), y = val(f, 'v-y'), c = val(f, 'v-c');
    if (!(A > 0) || !(u > 0 && u <= 1) || !(m2 > 0) || !(y > 0)) { bad(f, 'יש להזין שטח גג, שיעור פנוי בין 1 ל־100, שטח לקילוואט ותפוקה סגולית.'); return; }
    var pmin = 0, ob;
    if (ty === 'nonres') { if (A > 250) { pmin = Math.min(15, A / 20); ob = 'חלה חובה: גג מעל 250 מ״ר במבנה שאינו למגורים. הספק מזערי: הנמוך מבין 15 קילוואט לבין שטח הגג חלקי 20.'; } else ob = 'לפי הכללים הכלליים החובה לא חלה: הגג אינו עולה על 250 מ״ר.'; }
    else if (ty === 'detached') { if (A > 100) { pmin = 5; ob = 'חלה חובה: יחידה צמודת קרקע עם גג מעל 100 מ״ר. הספק מזערי: 5 קילוואט.'; } else ob = 'לפי הכללים הכלליים החובה לא חלה: הגג אינו עולה על 100 מ״ר.'; }
    else { ob = A > 250 ? 'בניין מגורים עם גג מעל 250 מ״ר: נדרשות הכנות להתקנה, ולא התקנה בפועל.' : 'לפי הכללים הכלליים אין חובה בבניין מגורים עם גג עד 250 מ״ר.'; }
    var pmax = A * u / m2, rows = [];
    if (pmin > 0) rows.push(['הספק מזערי נדרש', fmt(pmin, 1) + ' קילוואט'], ['ייצור בהספק המזערי', fmt(pmin * y) + ' קוט״ש בשנה']);
    rows.push(['הספק אפשרי לפי ההנחות', fmt(pmax, 1) + ' קילוואט שיא'], ['ייצור בהספק האפשרי', fmt(pmax * y) + ' קוט״ש בשנה']);
    if (c > 0) rows.push(['שיעור כיסוי של הצריכה', fmt(pmax * y / c * 100, 0) + '%']);
    var warn = pmin > 0 && pmax < pmin;
    out(f, '<h3>התוצאה</h3><p>' + ob + '</p>' + dl(rows) + (warn ? '<p>לפי ההנחות, השטח הפנוי לא מספיק להספק המזערי. כדאי לבדוק פריסה אחרת או בסיס לבקשת פטור.</p>' : '') +
      '<p class="fine">המחשבון לא בודק פטורים, תוספות בנייה ומקרים מיוחדים.</p>', warn);
  }

  var FN = { uval: uval, eui: eui, toe: toe, payback: payback, pv: pv };
  document.querySelectorAll('form[data-calc]').forEach(function (f) {
    var k = f.getAttribute('data-calc'), fn = FN[k]; if (!fn) return;
    if (k === 'uval') initU(f);
    f.addEventListener('input', function () { fn(f); });
    f.addEventListener('change', function () { fn(f); });
    f.addEventListener('submit', function (e) { e.preventDefault(); fn(f); });
    fn(f);
  });
})();
