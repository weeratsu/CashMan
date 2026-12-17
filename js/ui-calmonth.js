// ui-calmonth.js v1 (Nov 29 2026) — Dashboard calendar: click the "Nov 2026" title → month + year pickers (jump directly).
(function () {
  var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function cur() { var v = (typeof _dashCalMonth !== 'undefined' && _dashCalMonth) || ''; var t = new Date();
    return /^\d{4}-\d{2}$/.test(v) ? { y: +v.slice(0, 4), m: +v.slice(5, 7) - 1 } : { y: t.getFullYear(), m: t.getMonth() }; }
  window.calJump = function (y, m) { try { _dashCalMonth = y + '-' + ('0' + (m + 1)).slice(-2); } catch (e) { window._dashCalMonth = y + '-' + ('0' + (m + 1)).slice(-2); }
    if (typeof renderDashCalendar === 'function') renderDashCalendar(); };
  function apply() {
    var cal = document.getElementById('dash-calendar'); if (!cal) return;
    var prev = cal.querySelector('button[onclick^="dashCalNav(-1"]'); if (!prev) return;
    var title = prev.nextElementSibling; if (!title || title._cm) return;
    if (title.id === 'calnav-pick' || !/^\s*[A-Z][a-z]{2}\s+\d{4}\s*$/.test(title.textContent)) return;
    title._cm = 1; var c = cur(), ty = new Date().getFullYear();
    var ys = []; for (var y = ty - 3; y <= ty + 5; y++) ys.push(y); if (ys.indexOf(c.y) < 0) ys.push(c.y); ys.sort();
    var S = 'font-size:inherit;font-weight:700;border:0;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-family:inherit';
    title.innerHTML = '<select style="' + S + '" title="Pick month" onchange="calJump(+this.nextElementSibling.value,+this.value)">' + MO.map(function (n, i) { return '<option value="' + i + '"' + (i === c.m ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
      '<select style="' + S + '" title="Pick year" onchange="calJump(+this.value,+this.previousElementSibling.value)">' + ys.map(function (y) { return '<option value="' + y + '"' + (y === c.y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>';
  }
  setInterval(function () { try { apply(); } catch (e) { console.warn('calmonth', e); } }, 400);
})();
