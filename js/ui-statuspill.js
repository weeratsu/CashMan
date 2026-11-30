// ui-statuspill.js v1 (Nov 29 2026) — app-wide: any table cell under a "STATUS" header whose text is a known
// status word is drawn as the same rounded pill (color by meaning). Display only; re-checks every 600ms.
(function () {
  var MAP = [
    [/^(active|กำลังผ่อน|in progress)$/i, '#2563eb'],
    [/^(planned|⏳.*|ยังไม่เริ่ม|scheduled)$/i, '#7c3aed'],
    [/^(finished|done|completed|paid|✓.*|จ่ายแล้ว|received|closed)$/i, '#16a34a'],
    [/^(pending|unpaid|due|due soon|to pay|รอ.*)$/i, '#d97706'],
    [/^(overdue|late|ค้าง.*|⚠.*|failed)$/i, '#dc2626'],
    [/^(cancelled|canceled|inactive|paused|skipped|ยกเลิก)$/i, '#6b7280']];
  var css = document.createElement('style');
  css.textContent = '.cm-spill{display:inline-block;font-size:10.5px;font-weight:600;padding:2px 10px;border-radius:999px;line-height:1.5;white-space:nowrap;border:1px solid}';
  document.head.appendChild(css);
  function col(t) { for (var i = 0; i < MAP.length; i++) if (MAP[i][0].test(t)) return MAP[i][1]; return null; }
  function run() {
    [].slice.call(document.querySelectorAll('table')).forEach(function (tb) {
      if (tb.offsetParent === null) return;
      var ths = [].slice.call(tb.querySelectorAll('thead th, tr:first-child th'));
      var ci = ths.findIndex(function (th) { return /^\s*(status|สถานะ)\s*$/i.test(th.textContent); });
      if (ci < 0) return;
      [].slice.call(tb.querySelectorAll('tbody tr')).forEach(function (tr) {
        var td = tr.children[ci]; if (!td || td.querySelector('.cm-spill,select,input,button')) return;
        var t = (td.textContent || '').trim(); if (!t || t.length > 24) return;
        var c = col(t); if (!c) return;
        td.innerHTML = '<span class="cm-spill" style="color:' + c + ';border-color:color-mix(in srgb,' + c + ' 35%,transparent);background:color-mix(in srgb,' + c + ' 12%,transparent)">' + t.replace(/[&<>]/g, '') + '</span>';
      });
    });
  }
  setInterval(function () { try { run(); } catch (e) { console.warn('statuspill', e); } }, 600);
})();
