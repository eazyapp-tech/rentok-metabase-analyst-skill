// Shared drawing code for every feature page. Reads the one snapshot file (verify.js wrote it after every check passed).
window.AD = (() => {
  const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
  const day = d3.utcFormat('%d %b %Y');
  const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v);
  const cell = (v) => v == null ? '' : typeof v === 'number' ? nf.format(v) : isDate(v) ? day(new Date(v)) : String(v);
  const snap = () => dash.data('snapshot');
  const cols = (k) => snap().data?.cards?.[k]?.cols || [];
  const total = (k) => snap().data?.cards?.[k]?.total;
  const rowsOf = (k) => { const d = dash.data(k); return d.status === 'ok' && Array.isArray(d.data) ? d.data : null; };
  const wait = (el, k) => { const s = dash.data(k).status; el.classList.toggle('dash-skeleton', s === 'loading');
    el.replaceChildren(document.createTextNode(s === 'error' ? 'This card did not load. Open Sources to see why.' : '—')); };
  const numCols = (k, rows) => cols(k).slice(1).filter((c) => rows.some((r) => typeof r[c] === 'number'));

  function kpi(el, k) {
    const rows = rowsOf(k); if (!rows || !rows.length) return wait(el, k); el.classList.remove('dash-skeleton');
    const c = cols(k), last = rows.length - 1, vcol = c.length > 1 && rows.length > 1 ? c[1] : c[c.length - 1];
    const v = document.createElement('div'); v.className = 'ad-big'; v.textContent = cell(rows[last][vcol]) + (/^of /.test(vcol) ? '%' : ''); // share cards are named "of active ..."
    v.dataset.source = k; v.dataset.field = vcol; v.dataset.row = String(last);
    const parts = [v];
    if (rows.length > 1) { const p = document.createElement('div'); p.className = 'ad-prev';
      const b = document.createElement('span'); b.textContent = cell(rows[last - 1][vcol]); b.dataset.source = k; b.dataset.field = vcol; b.dataset.row = String(last - 1);
      p.append(`${cell(rows[last - 1][c[0]])}: `, b); parts.push(p); }
    el.replaceChildren(...parts);
  }

  function table(el, k) {
    const rows = rowsOf(k); if (!rows) return wait(el, k); el.classList.remove('dash-skeleton');
    const c = cols(k), show = Number(el.dataset.show || 25), t = document.createElement('table'); t.className = 'ad-table';
    t.dataset.source = k; t.dataset.rowKey = c[0];
    const hr = t.createTHead().insertRow(); c.forEach((n) => { const th = document.createElement('th'); th.textContent = n; th.dataset.field = n; hr.append(th); });
    const tb = t.createTBody();
    rows.slice(0, show).forEach((r) => { const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(String(r[c[0]] ?? '')); c.forEach((n) => { const td = tr.insertCell(); td.textContent = cell(r[n]); if (typeof r[n] === 'number') td.className = 'num'; }); });
    const wrap = document.createElement('div'); wrap.className = 'ad-scroll'; wrap.append(t); const out = [wrap];
    if (!rows.length) { const p = document.createElement('p'); p.className = 'ad-note'; p.textContent = 'No rows today.'; out.push(p); }
    const tot = total(k), foot = document.createElement('p'); foot.className = 'ad-note';
    if (rows.length > show) { const b = document.createElement('button'); b.className = 'ad-more'; b.textContent = `Show all ${rows.length} rows here`;
      b.onclick = () => { el.dataset.show = String(rows.length); dash.draw(el.dataset.draw); }; foot.append(`Showing ${show} of ${rows.length}. `, b); }
    if (tot > rows.length) foot.append(` This page keeps the first ${rows.length} of ${tot >= 2000 ? '2,000 or more' : nf.format(tot)} rows; the full list, with filters, is on the Metabase dashboard.`);
    if (foot.childNodes.length) out.push(foot);
    el.replaceChildren(...out);
  }

  function chart(el, k, metrics) {
    const rows = rowsOf(k); if (!rows || rows.length < 2) { if (!rows) return wait(el, k); el.replaceChildren(); return; }
    el.classList.remove('dash-skeleton');
    const c = cols(k), x = c[0], ys = (metrics?.length ? metrics.filter((m) => c.includes(m)) : numCols(k, rows)).slice(0, 4); if (!ys.length) { el.replaceChildren(); return; }
    const W = Math.max(280, el.clientWidth || 600), H = 220, m = { t: 12, r: 12, b: 28, l: 56 };
    const sx = d3.scalePoint(rows.map((r) => cell(r[x])), [m.l, W - m.r]).padding(0.3);
    const max = d3.max(rows, (r) => d3.max(ys, (y) => Number(r[y]) || 0)) || 1, sy = d3.scaleLinear([0, max], [H - m.b, m.t]).nice();
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', `${ys.join(', ')} by ${x}`);
    svg.append('g').attr('class', 'ad-axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(sx).tickValues(sx.domain().filter((_, i, a) => a.length <= 8 || i % Math.ceil(a.length / 8) === 0)));
    svg.append('g').attr('class', 'ad-axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(sy).ticks(5).tickFormat((v) => nf.format(v)));
    ys.forEach((y, i) => { const pts = rows.filter((r) => typeof r[y] === 'number');
      svg.append('path').attr('fill', 'none').style('stroke', dash.colors[i]).attr('stroke-width', 2).attr('d', d3.line((r) => sx(cell(r[x])), (r) => sy(r[y]))(pts));
      svg.append('g').selectAll('circle').data(pts).join('circle').attr('r', 3).attr('cx', (r) => sx(cell(r[x]))).attr('cy', (r) => sy(r[y])).style('fill', dash.colors[i]); });
    const box = document.createElement('div'); box.className = 'ad-chart'; box.dataset.source = k; box.append(svg.node());
    const tip = document.createElement('div'); tip.className = 'ad-tip'; tip.hidden = true; box.append(tip);
    svg.on('pointermove', (ev) => { const [px] = d3.pointer(ev, svg.node()), sc = W / svg.node().getBoundingClientRect().width;
      const i = d3.minIndex(rows, (r) => Math.abs(sx(cell(r[x])) - px * sc)); const r = rows[i]; if (!r) return;
      tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: cell(r[x]) }), ...ys.map((y) => Object.assign(document.createElement('div'), { textContent: `${y}: ${cell(r[y])}` })));
      tip.hidden = false; tip.style.left = Math.min(px, box.clientWidth - 160) + 'px'; }).on('pointerleave', () => { tip.hidden = true; });
    const lg = document.createElement('div'); lg.className = 'ad-legend';
    ys.forEach((y, i) => { const s = document.createElement('span'); const dot = document.createElement('i'); dot.style.background = dash.colors[i]; s.append(dot, y); lg.append(s); });
    el.replaceChildren(box, lg);
  }

  function lever(el) { const rows = rowsOf('ex_lever'); if (!rows || !rows.length) return wait(el, 'ex_lever'); el.classList.remove('dash-skeleton');
    const c = cols('ex_lever'), s = document.createElement('span'); s.textContent = rows.map((r) => cell(r[c[0]])).join(' '); s.dataset.source = 'ex_lever'; s.dataset.field = c[0]; s.dataset.row = '0'; el.replaceChildren(s); }
  function updated(el) { const s = snap(); if (s.status !== 'ok') return wait(el, 'snapshot'); el.classList.remove('dash-skeleton');
    el.textContent = `${d3.timeFormat('%d %b %Y, %I:%M %p')(new Date(s.data.at))} (your time), after ${s.data.checks.length} checks passed`; }
  // one card's rows as objects, in the card's own column order (used by every calc in cards.js)
  const rows = (snapshot, k) => { const c = snapshot && snapshot.cards && snapshot.cards[k]; return c ? c.rows.map((r) => Object.fromEntries(c.cols.map((n, i) => [n, r[i]]))) : []; };
  return { rows, kpi, table, chart, lever, updated };
})();
