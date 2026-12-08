/* One definition of ingredient totals for the editor and all A4 recipe tables. */
(() => {
 'use strict';
 const text = value => String(value ?? '').trim();
 const weight = value => {
  const normalized = text(value).replace(/[\u00a0\u202f ]+(?=\d{3}(?:[\u00a0\u202f ,.]|$))/g, '').replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
 };
 const listed = rows => (rows || []).filter(row => row && [row.name, row.gross, row.net].some(value => text(value) !== ''));
 const totals = rows => {
  const lines = listed(rows);
  const total = key => {
   if (!lines.length) return null;
   let sum = 0;
   for (const row of lines) {
    const n = weight(row[key]);
    if (n === null) return null;
    sum += n;
   }
   return Number.isFinite(sum) ? sum : null;
  };
  return { gross: total('gross'), net: total('net') };
 };
 const grams = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 3});
 const format = (amount, unit = false) => amount === null ? '—' : grams.format(amount) + (unit ? ' г' : '');
 window.recipeWeights197 = Object.freeze({listed, totals, format});
 const body = document.getElementById('rows');
 const table = body?.closest('table');
 if (!table || typeof calc !== 'function') return;
 const foot = table.createTFoot(), row = foot.insertRow();
 row.className = 'recipe-totals197';
 const caption = document.createElement('th');
 caption.scope = 'row';
 caption.colSpan = 2;
 caption.textContent = 'Итого';
 row.append(caption);
 const gross = row.insertCell();
 if (table.tHead?.rows[0]?.cells.length === 5) {
  const loss = row.insertCell();
  loss.className = 'loss21';
  loss.setAttribute('aria-hidden','true');
 }
 const net = row.insertCell();
 gross.dataset.weight = 'Брутто';
 net.dataset.weight = 'Нетто';
 document.getElementById('net')?.parentElement?.classList.add('recipe-sum-replaced197');
 function refresh() {
  const total = totals(Array.from(body.rows, tr => {
   const [name, gross, net] = Array.from(tr.querySelectorAll('input'), el => el.value);
   return {name, gross, net};
  }));
  for (const [cell, amount] of [[gross, total.gross], [net, total.net]]) {
   const value = format(amount, true);
   if (cell.textContent !== value) cell.textContent = value;
   cell.title = amount === null ? 'Итог появится после заполнения этой колонки' : '';
  }
 }
 body.addEventListener('input', refresh);
 const previous = calc;
 calc = function(...args) { const result = previous.apply(this, args); refresh(); return result; };
 refresh();
 const style = document.createElement('style');
 style.textContent = '#paper .recipe tfoot .recipe-totals197>*{padding:4px 5px;font-weight:800;color:var(--ink,#173452);background:var(--gm-light,#e9f3fc);border-top:2px solid var(--gm-rule,#265b88);font-variant-numeric:tabular-nums} #paper .recipe tfoot td{text-align:right;white-space:nowrap} #paper .recipe-sum-replaced197{display:none!important}'
  + ' #editor.phone-ttk #paper:not(.print-check) .recipe tfoot{display:block;margin-top:7px} #editor.phone-ttk #paper:not(.print-check) .recipe-totals197{display:grid;grid-template-columns:1fr 1fr;gap:4px} #editor.phone-ttk #paper:not(.print-check) .recipe-totals197 th{grid-column:1/-1;text-align:left} #editor.phone-ttk #paper:not(.print-check) .recipe-totals197 td.loss21{display:none!important} #editor.phone-ttk #paper:not(.print-check) .recipe-totals197 td[data-weight]{display:flex;justify-content:space-between;gap:4px} #editor.phone-ttk #paper:not(.print-check) .recipe-totals197 td[data-weight]::before{content:attr(data-weight);font-weight:600}';
 document.head.append(style);
})();
