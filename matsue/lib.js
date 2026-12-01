// 共通の書式と小さなチャート部品 v2（描画の中からだけ呼ぶ）
(function () {
  const MX = {};
  const nf = new Intl.NumberFormat('ja-JP');
  MX.num = (v) => (v == null || !isFinite(v) ? '—' : nf.format(Math.round(v)));
  MX.short = (v) => {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e8) return (v / 1e8).toFixed(1).replace(/\.0$/, '') + '億';
    if (a >= 1e4) return (v / 1e4).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, '') + '万';
    return nf.format(Math.round(v));
  };
  MX.pct = (v, d = 1) => (v == null || !isFinite(v) ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(d) + '%');
  MX.pt = (v, d = 1) => (v == null || !isFinite(v) ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(d) + 'pt');
  MX.yen = (v) => (v == null || !isFinite(v) ? '—' : '¥' + nf.format(Math.round(v)));
  MX.tone = (v) => (v == null || !isFinite(v) ? '' : v >= 0 ? 'mx-good' : 'mx-bad');
  MX.parse = d3.utcParse('%Y-%m-%d');
  MX.md = d3.utcFormat('%-m/%-d');
  MX.ymd = d3.utcFormat('%Y/%-m/%-d');
  MX.ready = (...ids) => ids.every((id) => dash.data(id).status === 'ok');
  MX.failed = (...ids) => ids.some((id) => dash.data(id).status === 'error');
  MX.msg = (el, text) => { const p = document.createElement('p'); p.className = 'mx-empty'; p.textContent = text; el.replaceChildren(p); };
  MX.wait = (el, ids) => {
    if (MX.failed(...ids)) { MX.msg(el, 'データを読み込めませんでした。'); return true; }
    if (!MX.ready(...ids)) { el.replaceChildren(); el.classList.add('dash-skeleton'); return true; }
    el.classList.remove('dash-skeleton');
    return false;
  };

  function tip(el) {
    const t = document.createElement('div');
    t.className = 'mx-tip';
    t.hidden = true;
    el.appendChild(t);
    return {
      show(x, y, lines) {
        t.replaceChildren();
        lines.forEach((l, i) => {
          const r = document.createElement('div');
          if (i === 0) r.className = 'mx-tip-h';
          if (l.color) { const s = document.createElement('span'); s.className = 'mx-sw'; s.style.background = l.color; r.appendChild(s); }
          r.appendChild(document.createTextNode(l.text));
          t.appendChild(r);
        });
        t.hidden = false;
        const w = el.clientWidth, tw = t.offsetWidth;
        t.style.left = Math.max(0, Math.min(w - tw, x + 12)) + 'px';
        t.style.top = Math.max(0, y - 10) + 'px';
      },
      hide() { t.hidden = true; },
    };
  }
  MX.tip = tip;

  function measure(svg, texts) {
    const t = svg.append('text').attr('class', 'mx-axis-t');
    let m = 0;
    texts.forEach((s) => { t.text(s); m = Math.max(m, t.node().getComputedTextLength() || String(s).length * 7); });
    t.remove();
    return m;
  }

  // 折れ線（x: 'time' は Date、'band' は文字列カテゴリ）
  MX.line = (el, o) => {
    el.replaceChildren();
    const W = Math.max(240, el.clientWidth || 600), H = o.height || 240;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.label || '');
    const all = o.series.flatMap((s) => s.values.filter((v) => v.y != null && isFinite(v.y)));
    let lo = d3.min(all, (d) => d.y) ?? 0, hi = d3.max(all, (d) => d.y) ?? 1;
    if (o.ref != null) { lo = Math.min(lo, o.ref); hi = Math.max(hi, o.ref); }
    if (o.zero !== false) lo = Math.min(0, lo);
    if (hi === lo) hi = lo + 1;
    const y = d3.scaleLinear().domain([lo, hi]).nice(5);
    const yf = o.yFmt || MX.short;
    const ticks = y.ticks(5);
    const ml = measure(svg, ticks.map(yf)) + 10, mr = 12, mt = 10, mb = 24;
    y.range([H - mb, mt]);
    let x, xs;
    if (o.x === 'band') { x = d3.scalePoint().domain(o.domain).range([ml + 6, W - mr - 6]); xs = (v) => x(v); }
    else { const ext = d3.extent(o.series.flatMap((s) => s.values), (d) => d.x); x = d3.scaleUtc().domain(ext).range([ml, W - mr]); xs = (v) => x(v); }
    const half = o.x === 'band' ? x.step() / 2 : 0;
    (o.shades || []).forEach((s) => {
      if (o.x === 'band' && (!o.domain.includes(s.x0) || !o.domain.includes(s.x1))) return;
      const x0 = Math.max(ml, x(s.x0) - half), x1 = Math.min(W - mr, x(s.x1) + half);
      if (!(x1 > x0)) return;
      svg.append('rect').attr('class', 'mx-shade').attr('x', x0).attr('y', mt).attr('width', x1 - x0).attr('height', H - mb - mt);
      if (s.label) svg.append('text').attr('class', 'mx-shade-t').attr('x', x0 + 4).attr('y', mt + 12).text(s.label);
    });
    svg.append('g').selectAll('line').data(ticks).join('line').attr('class', 'mx-gridl').attr('x1', ml).attr('x2', W - mr).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'mx-axis-t').attr('x', ml - 6).attr('y', (d) => y(d)).attr('dy', '0.32em').attr('text-anchor', 'end').text(yf);
    if (o.ref != null) svg.append('line').attr('class', 'mx-ref').attr('x1', ml).attr('x2', W - mr).attr('y1', y(o.ref)).attr('y2', y(o.ref));
    let xt;
    if (o.x === 'band') { const step = Math.ceil(o.domain.length / Math.max(2, Math.floor((W - ml) / 46))); xt = o.domain.filter((_, i) => i % step === 0); }
    else xt = x.ticks(Math.max(2, Math.floor((W - ml) / 80)));
    const xfmt = o.xFmt || ((v) => v);
    svg.append('g').selectAll('text').data(xt).join('text').attr('class', 'mx-axis-t').attr('x', xs).attr('y', H - 6).attr('text-anchor', 'middle').text(xfmt);
    const ln = d3.line().defined((d) => d.y != null && isFinite(d.y)).x((d) => xs(d.x)).y((d) => y(d.y));
    o.series.forEach((s) => {
      svg.append('path').attr('class', 'mx-line').attr('d', ln(s.values)).style('stroke', s.color).style('stroke-width', s.width || 2).style('stroke-dasharray', s.dashed ? '4 3' : null);
      if (o.dots) svg.append('g').selectAll('circle').data(s.values.filter((d) => d.y != null)).join('circle').attr('r', 2.5).attr('cx', (d) => xs(d.x)).attr('cy', (d) => y(d.y)).style('fill', s.color);
    });
    const tp = tip(el);
    const keys = o.x === 'band' ? o.domain : Array.from(new Set(o.series.flatMap((s) => s.values.map((v) => +v.x)))).sort((a, b) => a - b);
    const focus = svg.append('line').attr('class', 'mx-focus').attr('y1', mt).attr('y2', H - mb).style('opacity', 0);
    svg.append('rect').attr('x', ml).attr('y', mt).attr('width', W - ml - mr).attr('height', H - mb - mt).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px, py] = d3.pointer(ev);
        let k;
        if (o.x === 'band') k = keys.reduce((b, c) => (Math.abs(x(c) - px) < Math.abs(x(b) - px) ? c : b), keys[0]);
        else k = keys[d3.bisectCenter(keys, +x.invert(px))];
        const kx = o.x === 'band' ? x(k) : x(new Date(k));
        focus.attr('x1', kx).attr('x2', kx).style('opacity', 1);
        const head = o.x === 'band' ? (o.tipHead ? o.tipHead(k) : String(k)) : (o.tipHead ? o.tipHead(new Date(k)) : MX.ymd(new Date(k)));
        const lines = [{ text: head }];
        o.series.forEach((s) => { const v = s.values.find((d) => (o.x === 'band' ? d.x === k : +d.x === k)); lines.push({ color: s.color, text: s.name + '：' + (v && v.y != null ? (o.tipFmt || yf)(v.y) : '—') }); });
        tp.show(kx, py, lines);
      })
      .on('pointerleave', () => { tp.hide(); focus.style('opacity', 0); });
  };

  // 横棒
  MX.hbar = (el, rows, o = {}) => {
    el.replaceChildren();
    const rh = o.rowH || 24;
    const W = Math.max(240, el.clientWidth || 600), H = rows.length * rh + 24;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.label || '');
    const fmt = o.fmt || MX.num;
    const ml = Math.min(W * 0.45, measure(svg, rows.map((r) => r.label)) + 12);
    const mr = measure(svg, rows.map((r) => fmt(r.value))) + 12;
    const vals = rows.map((r) => r.value).filter((v) => v != null);
    const lo = Math.min(0, d3.min(vals) ?? 0), hi = Math.max(o.ref ?? 0, d3.max(vals) ?? 1);
    const x = d3.scaleLinear().domain([lo, hi]).nice().range([ml, W - mr]);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * rh + 4})`);
    g.append('text').attr('class', (d) => 'mx-axis-t' + (d.strong ? ' mx-strong' : '')).attr('x', ml - 8).attr('y', rh / 2 - 2).attr('dy', '0.32em').attr('text-anchor', 'end').text((d) => d.label);
    g.append('rect').attr('x', (d) => x(Math.min(0, d.value ?? 0))).attr('y', 3).attr('height', rh - 8).attr('width', (d) => Math.abs(x(d.value ?? 0) - x(0))).attr('rx', 2).style('fill', (d) => d.color || '#1d5bbf');
    g.append('text').attr('class', 'mx-val').attr('x', (d) => x(Math.max(0, o.ref ?? 0, d.value ?? 0)) + 4).attr('y', rh / 2 - 2).attr('dy', '0.32em').text((d) => fmt(d.value));
    if (o.ref != null) svg.append('line').attr('class', 'mx-ref-strong').attr('x1', x(o.ref)).attr('x2', x(o.ref)).attr('y1', 0).attr('y2', H - 18);
    if (lo < 0) svg.append('line').attr('class', 'mx-ref').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', H - 18);
    const tp = tip(el);
    g.append('rect').attr('x', 0).attr('width', W).attr('height', rh).style('fill', 'transparent')
      .on('pointermove', (ev, d) => { const [px, py] = d3.pointer(ev, el); tp.show(px, py, [{ text: d.label }, { text: (o.tipFmt || fmt)(d.value) + (d.note ? '　' + d.note : '') }]); })
      .on('pointerleave', () => tp.hide());
  };

  // 縦棒（カテゴリ）
  MX.vbar = (el, rows, o = {}) => {
    el.replaceChildren();
    const W = Math.max(240, el.clientWidth || 600), H = o.height || 200;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.label || '');
    const fmt = o.fmt || MX.short;
    const vals = rows.map((r) => r.value).filter((v) => v != null);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(vals) ?? 0), Math.max(0, d3.max(vals) ?? 1)]).nice(4);
    const ticks = y.ticks(4);
    const ml = measure(svg, ticks.map(o.yFmt || fmt)) + 10, mr = 8, mt = 8, mb = 24;
    y.range([H - mb, mt]);
    const x = d3.scaleBand().domain(rows.map((r) => r.key)).range([ml, W - mr]).padding(0.25);
    svg.append('g').selectAll('line').data(ticks).join('line').attr('class', 'mx-gridl').attr('x1', ml).attr('x2', W - mr).attr('y1', y).attr('y2', y);
    svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'mx-axis-t').attr('x', ml - 6).attr('y', y).attr('dy', '0.32em').attr('text-anchor', 'end').text(o.yFmt || fmt);
    svg.append('line').attr('class', 'mx-ref').attr('x1', ml).attr('x2', W - mr).attr('y1', y(0)).attr('y2', y(0));
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.key)).attr('width', x.bandwidth())
      .attr('y', (d) => y(Math.max(0, d.value ?? 0))).attr('height', (d) => Math.abs(y(d.value ?? 0) - y(0))).attr('rx', 2).style('fill', (d) => d.color || '#1d5bbf');
    const step = Math.ceil(rows.length / Math.max(2, Math.floor((W - ml) / 40)));
    svg.append('g').selectAll('text').data(rows.filter((_, i) => i % step === 0)).join('text').attr('class', 'mx-axis-t').attr('x', (d) => x(d.key) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => d.label);
    const tp = tip(el);
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.key) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('y', mt).attr('height', H - mb - mt).style('fill', 'transparent')
      .on('pointermove', (ev, d) => { const [px, py] = d3.pointer(ev, el); tp.show(px, py, [{ text: d.tip || d.label }, { text: (o.tipFmt || fmt)(d.value) + (d.note ? '　' + d.note : '') }]); })
      .on('pointerleave', () => tp.hide());
  };

  // 横並びの棒（グループ）：groups=[{key,label}], series=[{name,color,get:(key)=>v}]
  MX.gbar = (el, groups, series, o = {}) => {
    el.replaceChildren();
    const W = Math.max(240, el.clientWidth || 600), H = o.height || 240;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.label || '');
    const fmt = o.fmt || MX.short;
    const vals = groups.flatMap((g) => series.map((s) => s.get(g.key))).filter((v) => v != null);
    const y = d3.scaleLinear().domain([0, d3.max(vals) || 1]).nice(5);
    const ticks = y.ticks(5);
    const ml = measure(svg, ticks.map(fmt)) + 10, mr = 8, mt = 10, mb = 24;
    y.range([H - mb, mt]);
    const x0 = d3.scaleBand().domain(groups.map((g) => g.key)).range([ml, W - mr]).paddingInner(0.22).paddingOuter(0.08);
    const x1 = d3.scaleBand().domain(series.map((s, i) => i)).range([0, x0.bandwidth()]).padding(0.08);
    svg.append('g').selectAll('line').data(ticks).join('line').attr('class', 'mx-gridl').attr('x1', ml).attr('x2', W - mr).attr('y1', y).attr('y2', y);
    svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'mx-axis-t').attr('x', ml - 6).attr('y', y).attr('dy', '0.32em').attr('text-anchor', 'end').text(fmt);
    const g = svg.append('g').selectAll('g').data(groups).join('g').attr('transform', (d) => `translate(${x0(d.key)},0)`);
    series.forEach((s, i) => {
      g.append('rect').attr('x', x1(i)).attr('width', x1.bandwidth()).attr('y', (d) => y(s.get(d.key) ?? 0)).attr('height', (d) => (s.get(d.key) == null ? 0 : H - mb - y(s.get(d.key)))).attr('rx', 2).style('fill', s.color);
    });
    const step = Math.ceil(groups.length / Math.max(2, Math.floor((W - ml) / 38)));
    svg.append('g').selectAll('text').data(groups.filter((_, i) => i % step === 0)).join('text').attr('class', 'mx-axis-t').attr('x', (d) => x0(d.key) + x0.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => d.label);
    const tp = tip(el);
    svg.append('g').selectAll('rect').data(groups).join('rect').attr('x', (d) => x0(d.key) - x0.step() * x0.paddingInner() / 2).attr('width', x0.step()).attr('y', mt).attr('height', H - mb - mt).style('fill', 'transparent')
      .on('pointermove', (ev, d) => {
        const [px, py] = d3.pointer(ev, el);
        tp.show(px, py, [{ text: d.tip || d.label }, ...series.map((s) => ({ color: s.color, text: s.name + '：' + (s.get(d.key) == null ? '—' : (o.tipFmt || MX.num)(s.get(d.key))) }))].concat(o.extra ? [{ text: o.extra(d.key) }] : []));
      })
      .on('pointerleave', () => tp.hide());
  };

  // 増減率の色（緑〜赤）
  MX.heat = (v) => {
    if (v == null || !isFinite(v)) return null;
    const a = Math.min(1, Math.abs(v) / 0.4);
    return v >= 0 ? `rgba(27,135,59,${0.08 + a * 0.38})` : `rgba(208,43,32,${0.08 + a * 0.32})`;
  };
  // 棒（当期）＋折れ線（比較の基準）
  MX.combo = (el, rows, o = {}) => {
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth || 600), H = o.height || 230;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.label || '');
    const fmt = o.fmt || MX.short;
    const vals = rows.flatMap((r) => [r.cur, r.prev]).filter((v) => v != null && isFinite(v));
    const y = d3.scaleLinear().domain([0, (d3.max(vals) || 1) * 1.1]).nice(5);
    const ticks = y.ticks(5);
    const ml = measure(svg, ticks.map(fmt)) + 10, mr = 8, mt = 26, mb = 24;
    // 凡例（図の中）
    const lg = svg.append('g').attr('transform', `translate(${ml},8)`);
    [[o.prevColor || '#b9c2ce', o.prevName || '比較の基準'], [o.color || '#e0512b', o.curName || '当期']].forEach(([c, t], i) => {
      const gx = i * 150; lg.append('rect').attr('x', gx).attr('y', 0).attr('width', 10).attr('height', 10).attr('rx', 2).style('fill', c);
      lg.append('text').attr('class', 'mx-axis-t').attr('x', gx + 14).attr('y', 9).text(t);
    });
    if (o.ratio !== false) lg.append('text').attr('class', 'mx-axis-t').attr('x', 300).attr('y', 9).text('％＝' + (o.ratioName || '比較の基準に対する比率'));
    y.range([H - mb, mt]);
    const x = d3.scaleBand().domain(rows.map((r) => r.key)).range([ml, W - mr]).padding(0.22);
    svg.append('g').selectAll('line').data(ticks).join('line').attr('class', 'mx-gridl').attr('x1', ml).attr('x2', W - mr).attr('y1', y).attr('y2', y);
    svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'mx-axis-t').attr('x', ml - 6).attr('y', y).attr('dy', '0.32em').attr('text-anchor', 'end').text(fmt);
    const c1 = o.color || '#e0512b', c0 = o.light || '#f2b9a8', cp = o.prevColor || '#b9c2ce';
    const bw = x.bandwidth() / 2;
    svg.append('g').selectAll('rect').data(rows.filter((r) => r.prev != null)).join('rect')
      .attr('x', (d) => x(d.key)).attr('width', bw - 1).attr('y', (d) => y(d.prev)).attr('height', (d) => H - mb - y(d.prev)).attr('rx', 2).style('fill', cp);
    svg.append('g').selectAll('rect').data(rows.filter((r) => r.cur != null)).join('rect')
      .attr('x', (d) => x(d.key) + bw).attr('width', bw - 1).attr('y', (d) => y(d.cur)).attr('height', (d) => H - mb - y(d.cur)).attr('rx', 2)
      .style('fill', (d) => (d.sel === false ? c0 : c1));
    // 比率（当期÷比較の基準）を棒の上に
    if (o.ratio !== false && x.bandwidth() >= 22) {
      svg.append('g').selectAll('text').data(rows.filter((r) => r.cur != null && r.prev)).join('text').attr('class', 'mx-val')
        .attr('x', (d) => x(d.key) + x.bandwidth() / 2).attr('y', (d) => y(Math.max(d.cur, d.prev)) - 4).attr('text-anchor', 'middle')
        .style('font-size', x.bandwidth() < 34 ? '9.5px' : '11px').style('font-weight', (d) => (d.sel === false ? 400 : 700))
        .style('fill', (d) => (d.cur >= d.prev ? '#1b873b' : '#d02b20')).text((d) => Math.round((d.cur / d.prev) * 100) + '%');
    }
    const step = Math.ceil(rows.length / Math.max(2, Math.floor((W - ml) / 38)));
    svg.append('g').selectAll('text').data(rows.filter((_, i) => i % step === 0)).join('text').attr('class', 'mx-axis-t')
      .attr('x', (d) => x(d.key) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => d.label);
    const tp = tip(el), tf = o.tipFmt || MX.num;
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.key) - x.step() * x.paddingInner() / 2).attr('width', x.step())
      .attr('y', mt).attr('height', H - mb - mt).style('fill', 'transparent')
      .on('pointermove', (ev, d) => {
        const [px, py] = d3.pointer(ev, el);
        const ch = d.cur != null && d.prev ? d.cur / d.prev - 1 : null;
        tp.show(px, py, [{ text: d.tip || d.label }, { color: c1, text: (o.curName || '当期') + '：' + (d.cur == null ? '—' : tf(d.cur)) }, { color: o.prevColor || '#6b7686', text: (o.prevName || '比較の基準') + '：' + (d.prev == null ? '—' : tf(d.prev)) }, { text: '増減率 ' + MX.pct(ch) }]);
      })
      .on('pointerleave', () => tp.hide());
  };

  // 積み上げ棒：cats=[{key,label,tip}], layers=[{name,color,get(key)}]
  MX.stack = (el, cats, layers, o = {}) => {
    el.replaceChildren();
    const W = Math.max(280, el.clientWidth || 600), H = o.height || 260;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.label || '');
    const fmt = o.fmt || MX.short;
    const tot = cats.map((c) => layers.reduce((t, l) => t + (+l.get(c.key) || 0), 0));
    const y = d3.scaleLinear().domain([0, d3.max(tot) || 1]).nice(5), ticks = y.ticks(5);
    const ml = measure(svg, ticks.map(fmt)) + 10, mr = 8, mt = 8, mb = 24;
    y.range([H - mb, mt]);
    const x = d3.scaleBand().domain(cats.map((c) => c.key)).range([ml, W - mr]).padding(0.25);
    svg.append('g').selectAll('line').data(ticks).join('line').attr('class', 'mx-gridl').attr('x1', ml).attr('x2', W - mr).attr('y1', y).attr('y2', y);
    svg.append('g').selectAll('text').data(ticks).join('text').attr('class', 'mx-axis-t').attr('x', ml - 6).attr('y', y).attr('dy', '0.32em').attr('text-anchor', 'end').text(fmt);
    cats.forEach((c) => {
      let acc = 0;
      layers.forEach((l) => { const v = +l.get(c.key) || 0; if (!v) return; svg.append('rect').attr('x', x(c.key)).attr('width', x.bandwidth()).attr('y', y(acc + v)).attr('height', y(acc) - y(acc + v)).style('fill', l.color).style('stroke', '#fff').style('stroke-width', 0.5); acc += v; });
    });
    svg.append('g').selectAll('text').data(cats).join('text').attr('class', 'mx-axis-t').attr('x', (d) => x(d.key) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => d.label);
    const tp = tip(el), tf = o.tipFmt || MX.num;
    svg.append('g').selectAll('rect').data(cats).join('rect').attr('x', (d) => x(d.key) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('y', mt).attr('height', H - mb - mt).style('fill', 'transparent')
      .on('pointermove', (ev, d) => { const [px, py] = d3.pointer(ev, el); const t = layers.reduce((s, l) => s + (+l.get(d.key) || 0), 0);
        tp.show(px, py, [{ text: (d.tip || d.label) + '　計 ' + tf(t) }, ...layers.slice().reverse().filter((l) => l.get(d.key)).map((l) => ({ color: l.color, text: `${l.name}：${tf(l.get(d.key))}（${t ? Math.round(l.get(d.key) / t * 100) : 0}%）` }))]); })
      .on('pointerleave', () => tp.hide());
    const lgd = document.createElement('div'); lgd.className = 'mx-legend';
    layers.forEach((l) => { const s = document.createElement('span'); const i = document.createElement('i'); i.className = 'mx-sw box'; i.style.background = l.color; s.append(i, l.name); lgd.append(s); });
    el.appendChild(lgd);
  };

  MX.el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  MX.mark = (e, src, field, where) => { e.dataset.source = src; if (field) e.dataset.field = field; if (where) e.dataset.where = where; return e; };
  MX.tone2 = (e, v) => { e.classList.remove('mx-good', 'mx-bad'); const t = MX.tone(v); if (t) e.classList.add(t); return e; };

  window.MX = MX;
})();
