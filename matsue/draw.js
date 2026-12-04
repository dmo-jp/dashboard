// 描画とページ操作 v3
(function () {
  const MX = window.MX;
  const CUR = '#e0512b', PREV = '#6b7686', OLD = '#b9c2ce', BLUE = '#1d5bbf', GREEN = '#1b873b';
  const el = MX.el, mark = MX.mark, tone2 = MX.tone2;
  const ok = (...ids) => ids.every((i) => dash.data(i).status === 'ok');
  const rows = (id) => dash.data(id).data || [];
  const pctS = (v, d = 1) => (v == null || !isFinite(v) ? '—' : (v * 100).toFixed(d) + '%');
  const MON = d3.range(1, 13);
  const R = (y) => 'R' + (y - 2018);
  const sgn = (v) => (v == null ? '—' : (v >= 0 ? '+' : '−') + MX.num(Math.abs(v)));

  // ---- ページ切り替え ----
  const open = (id) => {
    const secs = document.querySelectorAll('[data-sec]');
    if (![...secs].some((s) => s.id === id)) return;
    secs.forEach((s) => { s.hidden = s.id !== id; });
    // KPI（年次）は年度だけで選ぶので、月を選ぶ表示期間のバーは隠す
    const pb = document.getElementById('per-bar'); if (pb) pb.hidden = id === 'kpi';
    document.querySelectorAll('.mx-nav-item').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    dash.setLink(id);
    window.scrollTo(0, 0);
    dash.setParams({});
  };
  document.querySelectorAll('.mx-nav-item').forEach((b) => b.addEventListener('click', () => open(b.dataset.tab)));
  const h0 = (location.hash || '').slice(1);
  if (h0) open(h0);
  let printState = null;
  window.addEventListener('beforeprint', () => { if (printState) return; printState = [...document.querySelectorAll('[data-sec]')].map((s) => [s, s.hidden]); printState.forEach(([s]) => { s.hidden = false; }); });
  window.addEventListener('afterprint', () => { if (!printState) return; printState.forEach(([s, h]) => { s.hidden = h; }); printState = null; });

  // ---- 表示期間（全ページ共通） ----
  const ymLabel = (m) => `${+m.slice(0, 4)}年${+m.slice(5, 7)}月`;
  document.getElementById('ym-select').addEventListener('change', (ev) => dash.setParams({ ym: ev.target.value }));
  document.getElementById('ym0-select').addEventListener('change', (ev) => dash.setParams({ ym0: ev.target.value }));
  document.querySelectorAll('.mx-seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => dash.setParams({ [g.dataset.seg]: b.dataset.v }))));
  dash.onData(() => {
    const p = dash.params();
    const set = (id, v) => { const s = document.getElementById(id); if (s && document.activeElement !== s && v != null) s.value = String(v); };
    set('ym-select', p.ym || '2026-07'); set('ym0-select', p.ym0 || '2026-04');
    document.getElementById('ym0-wrap').hidden = (p.pm || 'm') !== 'rg';
    const def = { pm: 'm', cb: 'py', kfy: String(window.KFY()), bot: 'off', sk: 'stay_dmp', vk: 'matsue4', as: 'domestic', seg2: '合計', atop: '25', ptop: '20', kps: 'all' };
    document.querySelectorAll('.mx-seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(String(p[g.dataset.seg] ?? def[g.dataset.seg] ?? '') === b.dataset.v))));
  });

  const txt = (name, ids, f) => dash.draw(name, (e) => {
    const st = ids.map((i) => dash.data(i).status);
    if (st.some((s) => s !== 'ok')) { if (st.some((s) => s === 'error')) e.textContent = '—'; return; }
    f(e);
  });
  const r0 = (id) => rows(id)[0] || {};
  txt('pi_p', ['per_info'], (e) => { e.textContent = r0('per_info').period ?? '—'; });
  txt('pi_b', ['per_info'], (e) => { e.textContent = r0('per_info').base ?? '—'; });

  // ---- カード（値・比較の基準・増減） ----
  const pcRow = (k) => rows('pc').find((r) => r.key === k);
  const card = (r) => {
    const t = el('div', 'mx-tile'), w = 'key=' + r.key;
    t.append(el('div', 'mx-tl', r.label));
    const tp = el('div', 'mx-tp'); tp.append(mark(el('span', '', r.period), 'pc', 'period', w)); if (r.nodata) { tp.append(el('span', 'mx-stale', 'データなし')); t.style.opacity = '.62'; }
    t.append(tp);
    const b = el('div', 'mx-big'); b.append(mark(el('span', '', MX.num(r.cur)), 'pc', 'cur', w), el('small', '', r.unit)); t.append(b);
    const pv = el('div', 'mx-prev', r.prev_period + '：'); pv.append(mark(el('b', '', MX.num(r.prev)), 'pc', 'prev', w)); t.append(pv);
    const bk = window.BASEINFO().kind;
    const c = el('div', 'mx-chg', bk === 'tg' ? '達成率 ' : bk === 'bg' ? '予算比 ' : '比率 ');
    c.append(tone2(mark(el('b', '', r.ratio == null ? '—' : (r.ratio * 100).toFixed(1) + '%'), 'pc', 'ratio', w), r.ratio == null ? null : r.ratio - 1), el('span', '', `（${sgn(r.diff)}）`)); t.append(c);
    if (r.nodata) t.append(el('div', 'mx-tp', `この期間の値はありません（最新：${r.last_label}）`));
    t.append(el('div', 'mx-tp', r.src));
    return t;
  };
  const cards = (name, keys) => dash.draw(name, (box) => {
    if (MX.wait(box, ['pc'])) return;
    box.replaceChildren(...keys.map(pcRow).filter(Boolean).map(card));
  });
  cards('cards_sum', ['stay_dmp', 'stay_dmp_fg', 'onsen_mt', 'visit_svy', 'matsue4', 'matsuejo', 'dom_visit', 'inb_visit', 'ga_sessions']);
  cards('cards_st', ['stay_dmp', 'stay_dmp_jp', 'stay_dmp_fg', 'onsen_mt', 'pref_stay', 'stay_svy']);
  cards('cards_vi', ['visit_svy', 'matsue4', 'matsuejo', 'horikawa', 'yuushien', 'yaegaki', 'shiomi', 'dom_visit', 'inb_visit']);

  // ---- 月別グラフ（棒＝当期、点線＝比較の基準） ----
  const trend = (key) => rows('ptr').filter((r) => r.key === key).map((r) => ({ key: r.ym, label: r.x, tip: ymLabel(r.ym), cur: r.cur, prev: r.prev, sel: r.sel }));
  const names = () => { const b = window.BASEINFO(), p = window.PER(); return { curName: p.pm === 'fy' ? '選んだ年度' : p.pm === 'rg' ? '選んだ期間' : p.ym.slice(0, 4) + '年', prevName: b.kind === 'tg' ? '目標（年度目標を月別に按分）' : b.kind === 'bg' ? '予算' : b.kind === 'py' ? '前年' : b.name, ratioName: b.ratio }; };
  const combo = (name, getKey, opt = {}) => dash.draw(name, (e) => {
    if (MX.wait(e, ['ptr'])) return;
    const k = getKey(), s = window.SERIES[k] || ['', ''];
    const d = trend(k);
    if (!d.some((r) => r.cur != null || r.prev != null)) { MX.msg(e, 'この期間のデータはありません。'); return; }
    MX.combo(e, d, { tipFmt: (v) => MX.num(v) + s[1], label: s[0] + 'の月別推移', ...names(), ...opt });
  });
  combo('sum_st_chart', () => dash.params().sk || 'stay_dmp');
  combo('st_chart', () => dash.params().sk || 'stay_dmp');
  combo('onsen_a', () => 'shinjiko');
  combo('onsen_b', () => 'tamatsukuri', { color: BLUE, light: '#b9cdee' });
  combo('vi_chart', () => dash.params().vk || 'matsue4');
  combo('dom_chart', () => 'dom_visit');
  combo('inb_chart', () => 'inb_visit', { color: BLUE, light: '#b9cdee' });

  // ---- サマリ ----
  const botLast = () => { const p = window.PER(), r = rows('web_china').filter((x) => x.ym <= (p.ym > window.GA_END ? window.GA_END : p.ym)); return r[r.length - 1]; };
  txt('bot_m', ['web_china'], (e) => { const r = botLast(); e.textContent = r ? ymLabel(r.ym) : '—'; });
  txt('bot_s', ['web_china'], (e) => { const r = botLast(); e.textContent = r ? pctS(r.share) : '—'; });
  txt('sk_fy', ['kpi_met'], (e) => { const f = r0('kpi_met').fy; e.textContent = f ? `${R(f)}年度` : '—'; });
  // DMPが特定の期間でしか出していない値：表示期間がその期間と一致するときだけ表示
  const gate = (e, okNow, text, params, btn) => {
    if (okNow) return false;
    const w = el('div', 'mx-empty'); w.append(el('div', '', text));
    if (params) { const b = el('button', 'mx-chip', btn); b.type = 'button'; b.style.marginTop = '8px'; b.addEventListener('click', () => dash.setParams(params)); w.append(b); }
    e.replaceChildren(w); return true;
  };
  dash.draw('kpi_chart', (e) => {
    if (MX.wait(e, ['kpi_y'])) return;
    const r = rows('kpi_y').filter((x) => x.rate != null);
    if (gate(e, r.length > 0, `${R(window.KFY())}年度は年度途中のため、年度の実績はまだありません（月別の進み具合は、比較を「目標」にするとカードとグラフで見られます）。`, { kfy: String(window.KFY() - 1) }, `前年度（${R(window.KFY() - 1)}）の結果を見る`)) return;
    MX.hbar(e, r.map((x) => ({ label: x.name, value: x.rate * 100, color: x.met ? GREEN : '#9fb3d1', note: `実績 ${x.actual}${x.unit} ／ 目標 ${x.target}${x.unit}` })), { fmt: (v) => v.toFixed(1) + '%', ref: 100, label: 'KPI達成率' });
  });
  dash.draw('all_rows', (tb) => {
    if (!ok('pc')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('pc').map((r) => {
      const tr = el('tr'); tr.dataset.key = r.key;
      const pd = el('td', '', r.period); if (r.nodata) pd.append(el('span', 'mx-stale', `なし（最新 ${r.last_label}）`));
      tr.append(el('td', '', r.grp), el('td', '', r.label), pd, el('td', 'r', MX.num(r.cur) + ' ' + r.unit), el('td', 'r', MX.num(r.prev)), tone2(el('td', 'r', MX.pct(r.yoy)), r.yoy), el('td', 'mx-tp', r.src));
      return tr;
    }));
  });

  // ---- KPI（DMP） ----
  const fmtK = (v, u) => (v == null ? '—' : (u === '億円' || u === '千人' || u === '万回' ? (Number.isInteger(v) ? MX.num(v) : v.toFixed(1)) : v.toFixed(1)));
  txt('km_t', ['kpi_met'], (e) => { const r = r0('kpi_met'); e.textContent = r.n ? `${R(r.fy)}年度：実績が入っている${r.n}指標のうち ${r.met}指標が目標を達成` : `${R(r.fy)}年度：実績は年度の確定後に入ります`; });
  dash.draw('kpi_cards', (box) => {
    if (MX.wait(box, ['kpi_y'])) return;
    box.replaceChildren(...rows('kpi_y').map((r) => {
      const t = el('div', 'mx-tile'), w = 'id=' + r.id;
      t.append(el('div', 'mx-tl', r.name), el('div', 'mx-tp', `${R(r.fy)}年度（${r.fy}年度）${r.prelim ? '・速報値' : ''}`));
      const b = el('div', 'mx-big'); b.append(mark(el('span', '', fmtK(r.actual, r.unit)), 'kpi_y', 'actual', w), el('small', '', r.unit)); t.append(b);
      const m = el('div', 'mx-prev', '目標 '); m.append(mark(el('b', '', fmtK(r.target, r.unit) + r.unit), 'kpi_y', 'target', w), el('span', '', '　'));
      m.append(el('span', 'mx-met ' + (r.met == null ? 'na' : r.met ? 'ok' : 'ng'), r.met == null ? (r.has ? '実績待ち' : '対象外') : r.met ? '達成' : '未達成'));
      t.append(m);
      const c = el('div', 'mx-chg', '達成率 '); c.append(mark(el('b', '', pctS(r.rate)), 'kpi_y', 'rate', w)); t.append(c);
      const pv = el('div', 'mx-prev', `前年度（${R(r.fy - 1)}）：`); pv.append(mark(el('b', '', fmtK(r.prev_actual, r.unit) + (r.prev_actual == null ? '' : r.unit)), 'kpi_y', 'prev_actual', w));
      if (r.diff != null) pv.append(el('span', '', '　'), tone2(el('b', '', (r.unit === '%' ? (r.diff >= 0 ? '+' : '−') + Math.abs(r.diff).toFixed(1) + 'pt' : MX.pct(r.yoy))), r.diff));
      t.append(pv);
      return t;
    }));
  });
  dash.draw('kpi_sm', (box) => {
    if (MX.wait(box, ['dmp_kpi2'])) return;
    const k = rows('dmp_kpi2'), ids = [...new Set(k.map((r) => r.id))], fy = window.KFY();
    box.replaceChildren(...ids.map((id) => {
      const rr = k.filter((r) => r.id === id).sort((a, b) => a.fy - b.fy), w = el('div');
      const t = el('div', 'mx-sm-t', `${rr[0].name}（${rr[0].unit}）`); const ch = el('div', 'mx-chart'); ch.style.minHeight = '170px'; w.append(t, ch);
      requestAnimationFrame(() => MX.gbar(ch, rr.map((r) => ({ key: String(r.fy), label: R(r.fy) + (+r.fy === fy ? '●' : ''), tip: `${R(r.fy)}年度` })), [
        { name: '実績', color: BLUE, get: (key) => rr.find((r) => String(r.fy) === key)?.actual ?? null },
        { name: '目標', color: '#c9d2df', get: (key) => rr.find((r) => String(r.fy) === key)?.target ?? null },
      ], { height: 170, tipFmt: (v) => fmtK(v, rr[0].unit) + rr[0].unit, extra: (key) => { const r = rr.find((x) => String(x.fy) === key); return r && r.actual != null && r.target ? '達成率 ' + pctS(r.actual / r.target) : ''; }, label: rr[0].name }));
      return w;
    }));
  });
  const det = (sec, grp) => rows('dmp_detail').filter((r) => r.sec === sec && (grp == null || r.grp === grp)).sort((a, b) => a.i - b.i);
  dash.draw('spidx_chart', (e) => {
    if (MX.wait(e, ['dmp_detail'])) return;
    MX.vbar(e, det('spendidx').map((r) => ({ key: r.x, label: R(+r.x), tip: `${R(+r.x)}年度`, value: r.value, color: BLUE })), { height: 200, fmt: MX.short, tipFmt: (v) => MX.num(v) + '円', label: '消費額指数' });
  });
  dash.draw('kpi_tbl_rows', (tb) => {
    if (!ok('kpi_tbl')) { tb.replaceChildren(); return; }
    const fy = window.KFY();
    tb.replaceChildren(...rows('kpi_tbl').map((r) => {
      const tr = el('tr'); tr.dataset.key = r.id; tr.append(el('td', '', r.name), el('td', '', r.unit));
      [2022, 2023, 2024, 2025, 2026].forEach((y) => {
        const t = r['t' + y], a = r['a' + y];
        const tdT = el('td', 'r', fmtK(t, r.unit)); const tdA = el('td', 'r', fmtK(a, r.unit) + (r['p' + y] ? '※' : ''));
        if (a != null && t != null) tdA.classList.add(a >= t ? 'mx-good' : 'mx-bad');
        if (y === fy) { tdT.style.background = '#eef3fb'; tdA.style.background = '#eef3fb'; tdA.style.fontWeight = '700'; }
        tr.append(tdT, tdA);
      });
      return tr;
    }));
  });

  // ---- 宿泊：DMPの詳細 ----
  const latestRows = (tb, grps) => {
    if (!ok('dmp_latest')) { tb.replaceChildren(); return; }
    const rr = rows('dmp_latest').filter((r) => grps.includes(r.grp)), ym = window.PER().ym;
    if (rr.length && rr[0].ym !== ym) { const tr = el('tr'); const td = el('td', 'mx-tp', `${ymLabel(ym)}の値はDMPにありません（この表はDMP 10月号の${ymLabel(rr[0].ym)}分のみ）。表示期間を${ymLabel(rr[0].ym)}にすると表示されます。`); td.colSpan = 5; td.style.whiteSpace = 'normal'; tr.append(td); tb.replaceChildren(tr); return; }
    tb.replaceChildren(...rr.map((r) => {
      const tr = el('tr'); tr.dataset.key = r.key; if (/計$/.test(r.label)) tr.style.fontWeight = '700';
      tr.append(el('td', '', r.label + (r.prov ? '※' : '')), el('td', 'r', MX.num(r.cur)), tone2(el('td', 'r', MX.pct(r.yoy)), r.yoy), el('td', 'r', MX.num(r.cumCur)), tone2(el('td', 'r', MX.pct(r.cumYoy)), r.cumYoy));
      return tr;
    }));
  };
  dash.draw('lg_rows', (tb) => latestRows(tb, ['宿泊地']));
  dash.draw('en_rows', (tb) => latestRows(tb, ['松江市の主要施設', '県全体', '交通']));
  const lm = (key) => (e) => { const r = rows('dmp_latest').find((x) => x.key === key); e.textContent = r ? ymLabel(r.ym) : '—'; };
  txt('lg_m', ['dmp_latest'], lm('lodgingTotal'));
  txt('en_m', ['dmp_latest'], lm('matsue4'));
  const isP = (pm, ym, ym0) => { const p = window.PER(); return p.pm === pm && p.ym === ym && (!ym0 || p.ym0 === ym0); };
  const rank2 = (name, sec) => dash.draw(name, (e) => {
    if (MX.wait(e, ['dmp_detail'])) return;
    // DMPのランキングは「表示年」ごと（月別は無い）。表示期間の年に合わせ、比較の基準の年（無ければ前年→2019年）と並べる
    const p = window.PER(), y = +p.ym.slice(0, 4), has = (yy) => det(sec, 'y' + yy).length > 0;
    if (gate(e, has(y), `DMPのランキングは年単位で、${y}年の値はありません（2019・2023〜2026年）。`, { ym: '2026-07' }, '表示期間を2026年にする')) return;
    const cy = /^\d{4}$/.test(p.cb) ? +p.cb : y - 1, by = cy !== y && has(cy) ? cy : has(y - 1) ? y - 1 : 2019;
    const a = det(sec, 'y' + y), b = det(sec, 'y' + by);
    const list = [...a.map((r) => ({ label: y + ' ' + (r.i + 1) + '. ' + r.name, value: r.value, color: CUR, strong: r.name === '島根県' })), ...b.map((r) => ({ label: by + ' ' + (r.i + 1) + '. ' + r.name, value: r.value, color: OLD }))];
    MX.hbar(e, list, { fmt: (v) => v.toFixed(1), tipFmt: (v) => v.toFixed(1) + '千人泊', rowH: 22, label: '上位5' });
  });
  rank2('rank_res', 'rank_residence');
  rank2('rank_nat', 'rank_nationality');
  const side = () => dash.params().as || 'domestic';
  dash.draw('attr_sm', (box) => {
    if (MX.wait(box, ['dmp_detail'])) return;
    const ym = window.PER().ym, okm = window.PER().pm === 'm' && ['2026-08', '2026-09', '2026-10'].includes(ym);
    if (gate(box, okm, 'DMP（観光予報 D07・D08）の属性は2026年8月・9月・10月の単月だけです。', { pm: 'm', ym: '2026-08' }, '表示期間を2026年8月にする')) return;
    const s = side(), dims = s === 'domestic' ? [['price', '価格帯'], ['party', '参加形態'], ['age', '年齢層']] : [['price', '価格帯'], ['party', '参加形態']];
    const months = ['26/' + ym.slice(5, 7)];
    box.replaceChildren(...dims.map(([d, lab]) => {
      const rr = det('attr', s + '_' + d), nm = [...new Set(rr.map((r) => r.name))];
      const w = el('div'); const ch = el('div', 'mx-chart'); ch.style.minHeight = '200px'; w.append(el('div', 'mx-sm-t', lab), ch);
      requestAnimationFrame(() => MX.gbar(ch, nm.map((n) => ({ key: n, label: n.slice(0, 7), tip: n })), months.map((m) => ({ name: '20' + m.replace('/', '年') + '月', color: BLUE, get: (n) => rr.find((r) => r.name === n && r.x === m)?.value ?? null })), { height: 200, fmt: (v) => String(Math.round(v)), tipFmt: (v) => v.toFixed(1) + '千人泊', label: lab }));
      return w;
    }));
  });
  const SMC = [CUR, BLUE, '#8a6d3b'];
  dash.draw('smcc_lg', (e) => {
    const nm = ok('dmp_detail') ? [...new Set(det('smcc_m', side()).map((r) => r.name))] : [];
    e.replaceChildren(...nm.map((n, i) => { const s = el('span'); const sw = el('i', 'mx-sw'); sw.style.background = SMC[i]; s.append(sw, n); return s; }));
  });
  dash.draw('smcc_chart', (e) => {
    if (MX.wait(e, ['dmp_detail'])) return;
    const ym0 = window.PER().ym;
    if (gate(e, ym0 >= '2026-01' && ym0 <= '2026-07', 'DMP（SMCC）の消費単価は2026年1〜7月の月別だけです。', { pm: 'm', ym: '2026-07' }, '表示期間を2026年7月にする')) return;
    const rr = det('smcc_m', side()), nm = [...new Set(rr.map((r) => r.name))], dom = [...new Set(rr.map((r) => r.x))].sort();
    MX.line(e, { x: 'band', domain: dom.map((m) => +m.slice(5) + '月'), dots: true, zero: false, series: nm.map((n, i) => ({ name: n, color: SMC[i], width: 2.5, values: dom.map((m) => ({ x: +m.slice(5) + '月', y: rr.find((r) => r.name === n && r.x === m)?.value ?? null })) })), yFmt: MX.short, tipFmt: (v) => MX.num(v) + '円', label: '1人あたり金額' });
  });
  dash.draw('smcc_rank', (tb) => {
    if (!ok('dmp_detail')) { tb.replaceChildren(); return; }
    if (!isP('cy', '2026-07')) { const tr = el('tr'); const td = el('td', 'mx-tp'); td.colSpan = 5; td.style.whiteSpace = 'normal'; td.append(el('div', '', 'DMPの上位3は「2026年1〜7月の累計」だけです。')); const b2 = el('button', 'mx-chip', '表示期間を2026年1〜7月の累計にする'); b2.type = 'button'; b2.addEventListener('click', () => dash.setParams({ pm: 'cy', ym: '2026-07' })); td.append(b2); tr.append(td); tb.replaceChildren(tr); return; }
    const a = det('smcc_r', side() + '_r2026'), b = det('smcc_r', side() + '_r2019');
    tb.replaceChildren(...[0, 1, 2].map((i) => { const tr = el('tr'); tr.append(el('td', '', i + 1 + '位'), el('td', '', a[i]?.name ?? '—'), el('td', 'r', MX.num(a[i]?.value)), el('td', '', b[i]?.name ?? '—'), el('td', 'r', MX.num(b[i]?.value))); return tr; }));
  });
  dash.draw('vsnat_chart', (e) => {
    if (MX.wait(e, ['dmp_detail'])) return;
    if (gate(e, isP('rg', '2026-06', '2026-04'), 'この値は2026年4-6月期（四半期）だけです。', { pm: 'rg', ym0: '2026-04', ym: '2026-06' }, '表示期間を2026年4〜6月にする')) return;
    MX.hbar(e, det('vsnat').map((r) => ({ label: r.name, value: r.value, color: r.value >= 100 ? GREEN : '#9fb3d1' })), { fmt: (v) => v.toFixed(1), ref: 100, tipFmt: (v) => `全国平均＝100 に対して ${v.toFixed(1)}`, rowH: 26, label: '全国平均との比較' });
  });
  dash.draw('pn_chart', (e) => {
    if (MX.wait(e, ['dmp_detail'])) return;
    if (gate(e, isP('rg', '2026-06', '2026-04'), 'この値は2026年4-6月期（四半期）だけです。', { pm: 'rg', ym0: '2026-04', ym: '2026-06' }, '表示期間を2026年4〜6月にする')) return;
    MX.hbar(e, det('nat', 'perNight').map((r) => ({ label: r.name, value: r.value, color: r.name === '島根県' ? CUR : '#18202e' })), { fmt: MX.yen, rowH: 28, label: '1人1泊あたり宿泊代' });
  });
  // 観光予報PF：日別の宿泊者数予測
  const kpSide = () => dash.params().kps || 'all';
  dash.draw('kp_chart', (e) => {
    if (MX.wait(e, ['kp_daily'])) return;
    const r = rows('kp_daily'), s = kpSide();
    if (!r.length) { MX.msg(e, 'このパスコードでは表示できないデータです。'); return; }
    const series = [{ name: '予測値', color: CUR, width: 2, values: r.map((x) => ({ x: MX.parse(x.date), y: x[s + '_forecast'] })) }, { name: '予約状況', color: BLUE, width: 2, values: r.map((x) => ({ x: MX.parse(x.date), y: x[s + '_booked'] })) }];
    if (s === 'all') series.unshift({ name: '前年', color: '#8792a2', dashed: true, width: 1.5, values: r.map((x) => ({ x: MX.parse(x.date), y: x.all_prev })) });
    MX.line(e, { x: 'time', height: 280, series, xFmt: MX.md, tipFmt: (v) => MX.num(v) + '人', label: '日別の宿泊者数予測' });
  });
  dash.draw('kp_rows', (tb) => {
    if (!ok('kp_daily')) { tb.replaceChildren(); return; }
    const r = rows('kp_daily'), s = kpSide(), yms = [...new Set(r.map((x) => x.ym))];
    tb.replaceChildren(...yms.map((ym) => {
      const g = r.filter((x) => x.ym === ym), f = g.reduce((t, x) => t + x[s + '_forecast'], 0), b = g.reduce((t, x) => t + x[s + '_booked'], 0), pv = s === 'all' ? g.reduce((t, x) => t + x.all_prev, 0) : null;
      const tr = el('tr'); tr.dataset.key = ym; const ratio = pv ? f / pv : null;
      tr.append(el('td', '', ymLabel(ym)), el('td', 'r', MX.num(f)), el('td', 'r', MX.num(pv)), tone2(el('td', 'r', ratio == null ? '—' : (ratio * 100).toFixed(0) + '%'), ratio == null ? null : ratio - 1), el('td', 'r', MX.num(b)), el('td', 'r', f ? pctS(b / f, 0) : '—'));
      return tr;
    }));
  });

  // ---- 先行き：DMP 需要予測（島根県全体） ----
  const ymS = (m) => `${m.slice(2, 4)}/${+m.slice(5, 7)}`;
  txt('fc_t', ['fc_tot'], (e) => { const r = r0('fc_tot'); e.textContent = r.forecast == null ? '—' : MX.num(r.forecast); });
  txt('fc_l', ['fc_tot'], (e) => { const r = r0('fc_tot'); e.textContent = r.last_year == null ? '—' : MX.num(r.last_year); });
  txt('fc_y', ['fc_tot'], (e) => { const r = r0('fc_tot'); e.textContent = r.yoy == null ? '—' : MX.pct(r.yoy) + `（${sgn(r.diff)}人泊）`; tone2(e, r.yoy); });
  txt('fc_p', ['fc_tot'], (e) => { const r = r0('fc_tot'); e.textContent = r.from ? `${ymLabel(r.from)}〜${ymLabel(r.to)}` : '—'; });
  dash.draw('fc_chart', (e) => {
    if (MX.wait(e, ['fc_m'])) return;
    const r = rows('fc_m'); if (!r.length) { MX.msg(e, '需要予測のデータはまだありません。'); return; }
    MX.combo(e, r.map((x) => ({ key: x.ym, label: ymS(x.ym), tip: ymLabel(x.ym) + (x.kankou != null ? `（観光予報の予測値 ${MX.num(x.kankou)}人泊）` : ''), cur: x.forecast, prev: x.last_year, sel: true })), { height: 260, tipFmt: (v) => MX.num(v) + '人泊', label: '需要予測（月別）', curName: '今回予測値', prevName: '前年実績', ratioName: '前年比', color: BLUE, light: '#b9cdee' });
  });
  dash.draw('fc_w_chart', (e) => {
    if (MX.wait(e, ['fc_w'])) return;
    const r = rows('fc_w'); if (!r.length) { e.replaceChildren(); return; }
    MX.line(e, { x: 'time', height: 240, series: [
      { name: '前年実績', color: '#8792a2', dashed: true, width: 1.5, values: r.map((x) => ({ x: MX.parse(x.week), y: x.last_year })) },
      { name: '観光予報の予測値', color: '#e0a526', width: 1.5, values: r.map((x) => ({ x: MX.parse(x.week), y: x.kankou })) },
      { name: '今回予測値', color: BLUE, width: 2.5, values: r.map((x) => ({ x: MX.parse(x.week), y: x.forecast })) },
    ], xFmt: MX.md, tipHead: (d) => MX.md(d) + 'からの7日間', tipFmt: (v) => MX.num(v) + '人泊', label: '需要予測（週別）' });
  });
  const FCC = ['#142f5c', '#1d5bbf', '#4f7fc4', '#9fb3d1', '#e0512b', '#f2b9a8', '#1b873b', '#6bb27f', '#e0a526', '#a3609c'];
  dash.draw('fc_attr_sm', (box) => {
    if (MX.wait(box, ['fc_attr'])) return;
    const a = rows('fc_attr'); if (!a.length) { MX.msg(box, '予約属性のデータはまだありません。'); return; }
    const cols = Object.keys(a[0]).filter((k) => /^m\d{4}_\d{2}$/.test(k)).sort();
    const dims = [...new Set(a.map((r) => r.dim))];
    box.replaceChildren(...dims.map((dim) => {
      const rr = a.filter((r) => r.dim === dim), w = el('div'); const ch = el('div', 'mx-chart'); ch.style.minHeight = '230px';
      const top = rr.map((r) => [r.name, cols.reduce((t, c) => t + (+r[c] || 0), 0)]).sort((x, y) => y[1] - x[1])[0];
      w.append(el('div', 'mx-sm-t', dim), el('div', 'mx-tp', top ? `期間を通じて多いのは「${top[0]}」` : ''), ch);
      requestAnimationFrame(() => MX.stack(ch, cols.map((c) => ({ key: c, label: c.slice(3, 5) + '/' + +c.slice(6), tip: `20${c.slice(3, 5)}年${+c.slice(6)}月` })), rr.map((r, i) => ({ name: r.name, color: FCC[i % FCC.length], get: (k) => (+r[k] || 0) * 100 })), { height: 200, fmt: (v) => Math.round(v) + '%', tipFmt: (v) => v.toFixed(1) + '%', label: dim }));
      return w;
    }));
  });

  // ---- 入込 ----
  dash.draw('fac_chart', (e) => {
    if (MX.wait(e, ['pc'])) return;
    const ks = ['matsuejo', 'horikawa', 'yuushien', 'yaegaki', 'shiomi'], rr = ks.map(pcRow).filter(Boolean);
    MX.gbar(e, rr.map((r) => ({ key: r.key, label: r.label.split(' ')[0], tip: `${r.label}（${r.period}）` })), [{ name: '選んだ期間', color: CUR, get: (k) => pcRow(k)?.cur ?? null }, { name: '比較の基準', color: OLD, get: (k) => pcRow(k)?.prev ?? null }], { height: 220, tipFmt: (v) => MX.num(v) + '人', extra: (k) => '増減率 ' + MX.pct(pcRow(k)?.yoy), label: '主要施設の比較' });
  });
  txt('inb_v', ['dmp_detail'], (e) => { const r = det('inb', 'visits')[0]; e.textContent = r ? MX.num(r.value) + '回' : '—'; });

  // ---- Web サマリ ----
  const W1 = [['sessions', 'セッション', ''], ['pv', 'PV', 'PV'], ['users', 'ユーザー', '人'], ['new_users', '新規ユーザー', '人'], ['engagement', 'エンゲージメント率', ''], ['avg_sec', '平均セッション継続時間', '秒']];
  dash.draw('web_cards', (box) => {
    if (MX.wait(box, ['web_per'])) return;
    const r = r0('web_per');
    box.replaceChildren(...W1.map(([k, lab, u]) => {
      const t = el('div', 'mx-tile'), isR = k === 'engagement', f = (v) => (isR ? pctS(v) : MX.num(v));
      t.append(el('div', 'mx-tl', lab), el('div', 'mx-tp', r.period));
      const b = el('div', 'mx-big'); b.append(el('span', '', f(r[k])), el('small', '', u)); t.append(b);
      const pv = el('div', 'mx-prev', r.prev_period + '：'); pv.append(el('b', '', f(r[k + '_prev']))); t.append(pv);
      const v = isR ? r.engagement_diff : r[k + '_yoy'];
      const c = el('div', 'mx-chg', isR ? '差 ' : '増減 '); c.append(tone2(el('b', '', isR ? MX.pt(v) : MX.pct(v)), v)); t.append(c);
      return t;
    }));
  });
  // 今月の途中経過（前日まで）：データが無いときはカードごと隠す
  dash.onData(() => { const c = document.getElementById('ws-mtd'); if (c) c.hidden = !(ok('web_mtd') && rows('web_mtd').length); });
  dash.draw('mtd_cards', (box) => {
    if (MX.wait(box, ['web_mtd'])) return;
    const r = r0('web_mtd'); if (!r.start) { box.replaceChildren(); return; }
    const d = (s) => (s ? `${+String(s).slice(5, 7)}/${+String(s).slice(8, 10)}` : '—');
    box.replaceChildren(...W1.map(([k, lab, u]) => {
      const t = el('div', 'mx-tile'), isR = k === 'engagement', f = (v) => (isR ? pctS(v) : MX.num(v));
      t.append(el('div', 'mx-tl', lab), el('div', 'mx-tp', `${d(r.start)}〜${d(r.end)}`));
      const b = el('div', 'mx-big'); b.append(el('span', '', f(r[k])), el('small', '', u)); t.append(b);
      const pv = el('div', 'mx-prev', `前年同期（${d(r.pstart)}〜${d(r.pend)}）：`); pv.append(el('b', '', f(r[k + '_prev']))); t.append(pv);
      const v = isR ? r.engagement_diff : r[k + '_yoy'];
      const c = el('div', 'mx-chg', isR ? '差 ' : '増減 '); c.append(tone2(el('b', '', isR ? MX.pt(v) : MX.pct(v)), v)); t.append(c);
      return t;
    }));
  });
  txt('mtd_p', ['web_mtd'], (e) => { const r = r0('web_mtd'); e.textContent = r.start ? `${+String(r.start).slice(5, 7)}月1日〜${+String(r.end).slice(5, 7)}月${+String(r.end).slice(8, 10)}日` : '—'; });
  txt('wt_p', ['pv_goal'], (e) => { e.textContent = r0('pv_goal').period ?? '—'; });
  txt('wt_v', ['pv_goal'], (e) => { e.textContent = MX.num(r0('pv_goal').pv); });
  txt('wt_t', ['pv_goal'], (e) => { e.textContent = r0('pv_goal').target ?? '—'; });
  txt('wt_r', ['pv_goal'], (e) => { e.textContent = pctS(r0('pv_goal').rate); });
  txt('wt_pp', ['pv_goal'], (e) => { e.textContent = MX.num(r0('pv_goal').prev); });
  txt('wt_y', ['pv_goal'], (e) => { const v = r0('pv_goal').yoy; e.textContent = MX.pct(v); tone2(e, v); });
  dash.draw('wt_b', (e) => { const r = ok('pv_goal') ? r0('pv_goal').rate : 0; e.style.width = Math.min(100, (r || 0) * 100) + '%'; });
  dash.draw('bot_chart', (e) => {
    if (MX.wait(e, ['web_china'])) return;
    const r = rows('web_china').filter((x) => x.ym >= '2025-01' && x.ym <= window.GA_END);
    MX.vbar(e, r.map((x) => ({ key: x.ym, label: x.ym.slice(2).replace('-', '/'), tip: ymLabel(x.ym), value: x.china, color: x.share > 0.05 ? '#d02b20' : '#9fb3d1', note: '全体の ' + pctS(x.share) })), { height: 190, fmt: MX.short, tipFmt: (v) => MX.num(v) + 'セッション', label: '中国の地域からのセッション' });
  });
  dash.draw('pv_chart', (e) => {
    if (MX.wait(e, ['web_tr'])) return;
    const b = window.BASEINFO(), nm = names(); if (b.kind === 'tg' || b.kind === 'bg') { nm.prevName = '前年（Webは目標・予算なし）'; nm.ratioName = '前年比'; }
    MX.combo(e, rows('web_tr').map((r) => ({ key: r.ym, label: r.x, tip: ymLabel(r.ym) + (r.partial ? `（${r.note}）` : ''), cur: r.sessions, prev: r.sessions_prev, sel: r.sel })), { tipFmt: (v) => MX.num(v) + 'セッション', label: '月別セッション', ...nm });
  });
  txt('wc_m', ['ga_done'], (e) => { e.textContent = r0('ga_done').period ?? '—'; });
  txt('wa_p', ['ga_done'], (e) => { e.textContent = r0('ga_done').period ?? '—'; });
  txt('wda_p', ['ga_done'], (e) => { e.textContent = r0('ga_done').period ?? '—'; });
  dash.draw('ch_chart', (e) => {
    if (MX.wait(e, ['web_ch'])) return;
    MX.hbar(e, rows('web_ch').map((r) => ({ label: r.channel, value: r.sessions, color: /広告/.test(r.channel) ? CUR : r.channel === 'ダイレクト' ? '#d9a3a0' : BLUE, note: '増減率 ' + MX.pct(r.yoy) + '・構成比 ' + pctS(r.share) })), { fmt: MX.num, label: 'チャネル別セッション' });
  });
  dash.draw('area_chart', (e) => {
    if (MX.wait(e, ['web_area'])) return;
    MX.hbar(e, rows('web_area').slice(0, 10).map((r) => ({ label: r.region, value: r.cur, color: r.region === '島根県' ? CUR : BLUE, note: '増減率 ' + MX.pct(r.yoy) })), { fmt: MX.num, label: '居住地TOP10' });
  });

  // ---- Web 詳細 ----
  const winHead = (tr, id, first, last) => {
    const r = ok(id) ? rows('web_tr') : [];
    tr.replaceChildren(el('th', '', first), ...r.map((x) => { const th = el('th', 'r', x.x); if (x.sel) th.style.color = '#e0512b'; return th; }), ...(last ? last.map((l) => el('th', 'r', l)) : []));
  };
  // ---- Web 詳細：見たい項目を選んでグラフ ----
  const WM = [['sessions', 'セッション', MX.num], ['pv', 'PV', MX.num], ['users', 'ユーザー', MX.num], ['new_users', '新規ユーザー', MX.num], ['engagement', 'エンゲージメント率', (v) => pctS(v)], ['avg_sec', '平均セッション継続時間（秒）', MX.num]];
  const chipToggle = (box, all, cur, key, min = 1) => {
    box.replaceChildren(...all.map(([v, lab]) => {
      const b = el('button', 'mx-pb', lab); b.type = 'button'; b.setAttribute('aria-pressed', String(cur.includes(v)));
      b.title = 'クリックで追加／外す。ダブルクリックでこれだけ表示';
      b.addEventListener('click', () => { const n = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]; if (n.length >= min) dash.setParams({ [key]: n }); });
      b.addEventListener('dblclick', () => dash.setParams({ [key]: [v] }));
      return b;
    }));
  };
  const wmSel = () => { const a = dash.params().wm; return Array.isArray(a) && a.length ? a : ['sessions']; };
  dash.draw('wm_chips', (box) => chipToggle(box, WM, wmSel(), 'wm'));
  dash.draw('wd_kpi_charts', (box) => {
    if (MX.wait(box, ['web_tr'])) return;
    const r = rows('web_tr'), sel = wmSel(), nm = names(); if (window.BASEINFO().kind === 'tg' || window.BASEINFO().kind === 'bg') { nm.prevName = '前年'; nm.ratioName = '前年比'; }
    box.replaceChildren(...WM.filter(([k]) => sel.includes(k)).map(([k, lab, f]) => {
      const w = el('div'); const ch = el('div', 'mx-chart'); ch.style.minHeight = '230px'; w.append(el('div', 'mx-sm-t', lab), ch);
      requestAnimationFrame(() => MX.combo(ch, r.map((x) => ({ key: x.ym, label: x.x, tip: ymLabel(x.ym) + (x.partial ? `（${x.note}）` : ''), cur: x[k], prev: x[k + '_prev'], sel: x.sel })), { tipFmt: f, fmt: k === 'engagement' ? (v) => Math.round(v * 100) + '%' : MX.short, label: lab, ...nm }));
      return w;
    }));
  });
  const CHC = ['#1d5bbf', '#e0512b', '#1b873b', '#a3609c', '#e0a526', '#2b9aa8', '#8a6d3b', '#5b6b8c', '#d9a3a0', '#18202e', '#9fb3d1', '#b9c2ce'];
  const wchSel = () => { const a = dash.params().wch; if (Array.isArray(a) && a.length) return a; return rows('web_ch_tr').slice(0, 5).map((r) => r.channel); };
  dash.draw('wch_chips', (box) => {
    if (!ok('web_ch_tr')) { box.replaceChildren(); return; }
    const all = rows('web_ch_tr'), sel = wchSel(); chipToggle(box, all.map((r) => [r.channel, r.channel]), sel, 'wch');
    [...box.children].forEach((b, i) => { const c = CHC[i % CHC.length]; b.style.borderColor = c; if (sel.includes(all[i].channel)) { b.style.background = c; b.style.color = '#fff'; } else { b.style.color = c; } });
  });
  dash.draw('wd_ch_chart', (e) => {
    if (MX.wait(e, ['web_ch_tr', 'web_tr'])) return;
    const months = rows('web_tr'), all = rows('web_ch_tr'), sel = wchSel();
    MX.line(e, { x: 'band', domain: months.map((m) => m.x), dots: true, height: 260, series: all.filter((r) => sel.includes(r.channel)).map((r) => ({ name: r.channel, color: CHC[all.indexOf(r) % CHC.length], width: 2.2, values: months.map((m, i) => ({ x: m.x, y: r['m' + i] })) })), tipFmt: (v) => MX.num(v) + 'セッション', label: 'チャネル別セッション（月別）' });
  });
  dash.draw('wd_area_chart', (e) => {
    if (MX.wait(e, ['web_area_tr', 'web_tr'])) return;
    const months = rows('web_tr'), all = rows('web_area_tr'), dom = all.filter((r) => r.kind === '国内');
    const top = dom.slice(0, 10), rest = dom.slice(10), other = all.filter((r) => r.kind !== '国内');
    const pal = ['#142f5c', '#1d5bbf', '#4f7fc4', '#7fa2d6', '#9fb3d1', '#1b873b', '#6bb27f', '#e0a526', '#a3609c', '#2b9aa8'];
    const layers = top.map((r, i) => ({ name: r.region, color: pal[i], get: (k) => r['m' + k] }));
    layers.push({ name: 'その他の都道府県', color: '#c9d2df', get: (k) => rest.reduce((t, r) => t + (r['m' + k] || 0), 0) });
    other.forEach((r) => layers.push({ name: r.region, color: r.kind === '中国' ? '#d02b20' : '#e6eaf0', get: (k) => r['m' + k] }));
    MX.stack(e, months.map((m, i) => ({ key: i, label: m.x, tip: ymLabel(m.ym) })), layers, { height: 300, tipFmt: MX.num, label: '居住地別セッション（積み上げ）' });
  });
  dash.draw('wd_kpi_h', (tr) => winHead(tr, 'web_tr', '指標', ['集計期間']));
  const WK = [['sessions', 'セッション', MX.num, 'sum'], ['pv', 'PV', MX.num, 'sum'], ['users', 'ユーザー', MX.num, 'sum'], ['new_users', '新規ユーザー', MX.num, 'sum'], ['engagement', 'エンゲージメント率', (v) => pctS(v), 'rate'], ['avg_sec', '平均セッション継続時間（秒）', MX.num, 'avg']];
  dash.draw('wd_kpi', (tb) => {
    if (!ok('web_tr', 'web_per')) { tb.replaceChildren(); return; }
    const r = rows('web_tr'), P = r0('web_per');
    const out = [];
    WK.forEach(([k, lab, f, kind]) => {
      const a = el('tr'); const n = el('td', '', lab); n.style.fontWeight = '700'; a.append(n);
      r.forEach((x) => { const td = el('td', 'r', f(x[k])); if (x.sel) td.style.fontWeight = '700'; a.append(td); });
      a.append(el('td', 'r', f(P[k])));
      const b = el('tr'); b.append(el('td', 'mx-tp', kind === 'rate' ? '　差' : '　増減率'));
      r.forEach((x) => { const v = x[k] != null && x[k + '_prev'] != null ? (kind === 'rate' ? x[k] - x[k + '_prev'] : x[k + '_prev'] ? x[k] / x[k + '_prev'] - 1 : null) : null; b.append(tone2(el('td', 'r', kind === 'rate' ? MX.pt(v) : MX.pct(v)), v)); });
      const tv = kind === 'rate' ? P.engagement_diff : P[k + '_yoy']; b.append(tone2(el('td', 'r', kind === 'rate' ? MX.pt(tv) : MX.pct(tv)), tv));
      out.push(a, b);
    });
    tb.replaceChildren(...out);
  });
  dash.draw('wd_ch_h', (tr) => winHead(tr, 'web_tr', 'チャネル', ['横軸の合計']));
  dash.draw('wd_ch', (tb) => {
    if (!ok('web_ch_tr', 'web_tr')) { tb.replaceChildren(); return; }
    const n = rows('web_tr').length, sel = rows('web_tr').map((x) => x.sel);
    tb.replaceChildren(...rows('web_ch_tr').map((r) => {
      const tr = el('tr'); tr.dataset.key = r.channel; tr.append(el('td', '', r.channel));
      for (let i = 0; i < n; i++) { const td = el('td', 'r', MX.num(r['m' + i])); if (sel[i]) td.style.fontWeight = '700'; tr.append(td); }
      tr.append(el('td', 'r', MX.num(r.total)));
      return tr;
    }));
  });
  const monthRows = (tb, id, label, opts = {}) => {
    if (!ok(id, 'web_tr')) { tb.replaceChildren(); return; }
    const n = rows('web_tr').length, sel = rows('web_tr').map((x) => x.sel);
    const list = opts.filter ? rows(id).filter(opts.filter) : rows(id);
    tb.replaceChildren(...list.map((r) => {
      const tr = el('tr'); tr.dataset.key = r[opts.key]; if (opts.bold && opts.bold(r)) tr.style.fontWeight = '700'; if (opts.dim && opts.dim(r)) tr.style.color = '#8792a2';
      tr.append(el('td', '', label(r)));
      for (let i = 0; i < n; i++) { const td = el('td', 'r', MX.num(r['m' + i])); if (sel[i]) td.style.fontWeight = '700'; tr.append(td); }
      tr.append(el('td', 'r', MX.num(r.total)), el('td', 'r', MX.num(r.prev)), tone2(el('td', 'r', MX.pct(r.yoy)), r.yoy));
      if (opts.share) tr.append(el('td', 'r', pctS(r.share)));
      return tr;
    }));
  };
  dash.draw('wd_area_h', (tr) => winHead(tr, 'web_tr', '居住地', ['集計期間', '比較の基準', '増減率']));
  dash.draw('wd_area', (tb) => {
    const top = Math.max(5, +(dash.params().atop || 25));
    monthRows(tb, 'web_area_tr', (r) => (r.rank ? r.rank + '. ' : '') + r.region, { key: 'region', filter: (r) => r.kind !== '国内' || r.rank <= top, dim: (r) => r.kind !== '国内' });
  });
  // ページ別・検索クエリ（月次）：行ごとに多い月ほど濃い色
  const heatRows = (tb, id, key, first, extra, cols) => {
    if (!ok(id, 'web_tr')) { tb.replaceChildren(); return; }
    const list = rows(id), n = rows('web_tr').length, sel = rows('web_tr').map((x) => x.sel);
    if (!list.length) { const tr = el('tr'); const td = el('td', 'mx-tp', '月次データを取り込むと表示されます（データポータルの表を月ごとに出力して取り込み）。'); td.colSpan = n + cols; td.style.whiteSpace = 'normal'; tr.append(td); tb.replaceChildren(tr); return; }
    tb.replaceChildren(...list.map((r) => {
      const tr = el('tr'); tr.dataset.key = r[key]; first(r).forEach((c) => tr.append(c));
      const mx = Math.max(1, ...d3.range(n).map((i) => r['m' + i] || 0));
      for (let i = 0; i < n; i++) { const v = r['m' + i]; const td = el('td', 'r', MX.num(v)); if (v) td.style.background = `rgba(29,91,191,${(0.06 + 0.34 * v / mx).toFixed(2)})`; if (sel[i]) td.style.fontWeight = '700'; tr.append(td); }
      extra(r).forEach((c) => tr.append(c));
      return tr;
    }));
  };
  const yoyTd = (v) => tone2(el('td', 'r', MX.pct(v)), v);
  dash.draw('wd_pcat_h', (tr) => winHead(tr, 'web_tr', '分類', ['集計期間', '比較の基準', '増減率']));
  dash.draw('wd_pcat', (tb) => heatRows(tb, 'page_cat_tr', 'category', (r) => [el('td', '', r.category)], (r) => [el('td', 'r', MX.num(r.total)), el('td', 'r', MX.num(r.prev)), yoyTd(r.yoy)], 4));
  dash.draw('wd_ptop_h', (tr) => { winHead(tr, 'web_tr', 'ページ', ['集計期間', 'PV', '比較の基準', '増減率']); tr.prepend(el('th', 'r', '順位')); tr.children[1].after(el('th', '', '分類')); });
  dash.draw('wd_ptop', (tb) => heatRows(tb, 'page_top_tr', 'page', (r) => [el('td', 'r', r.rank), el('td', '', r.page), el('td', 'mx-tp', r.category)], (r) => [el('td', 'r', MX.num(r.total)), el('td', 'r', MX.num(r.pv)), el('td', 'r', MX.num(r.prev)), yoyTd(r.yoy)], 7));
  dash.draw('wd_qtop_h', (tr) => { winHead(tr, 'web_tr', '検索クエリ', ['クリック', '表示回数', 'クリック率', '平均順位', '比較の基準', '増減率']); tr.prepend(el('th', 'r', '順位')); });
  dash.draw('wd_qtop', (tb) => heatRows(tb, 'query_top_tr', 'query', (r) => [el('td', 'r', r.rank), el('td', '', r.query)], (r) => [el('td', 'r', MX.num(r.total)), el('td', 'r', MX.num(r.impressions)), el('td', 'r', pctS(r.ctr)), el('td', 'r', r.position == null ? '—' : r.position.toFixed(1)), el('td', 'r', MX.num(r.prev)), yoyTd(r.yoy)], 9));
  txt('demo_unk', ['web_demo_tr'], (e) => { const r = rows('web_demo_tr').find((x) => x.key === '不明|計'); e.textContent = r ? pctS(r.share) : '—'; });
  dash.draw('wd_demo_h', (tr) => winHead(tr, 'web_tr', '性別・年齢', ['集計期間', '比較の基準', '増減率', '構成比']));
  dash.draw('wd_demo', (tb) => monthRows(tb, 'web_demo_tr', (r) => (r.sub ? r.gender + ' ' + r.age : '　' + r.age), { key: 'key', share: true, bold: (r) => r.sub, dim: (r) => r.gender === '不明' }));
  dash.draw('demo_chart', (e) => {
    if (MX.wait(e, ['web_demo'])) return;
    const r = rows('web_demo').filter((x) => x.male + x.female + x.male_prev + x.female_prev > 0);
    MX.gbar(e, r.map((x) => ({ key: x.age, label: x.age.replace('歳', ''), tip: x.age })), [
      { name: '男性', color: BLUE, get: (k) => r.find((x) => x.age === k)?.male }, { name: '男性（比較の基準）', color: '#b9cdee', get: (k) => r.find((x) => x.age === k)?.male_prev },
      { name: '女性', color: CUR, get: (k) => r.find((x) => x.age === k)?.female }, { name: '女性（比較の基準）', color: '#f2b9a8', get: (k) => r.find((x) => x.age === k)?.female_prev },
    ], { height: 240, tipFmt: MX.num, label: '年齢・性別' });
  });
  const cell = (tr, text, cls) => { const td = el('td', cls, text); tr.appendChild(td); return td; };
  dash.draw('wd_cat', (tb) => {
    if (!ok('page_cat')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('page_cat').map((r) => { const tr = el('tr'); tr.dataset.key = r.category; cell(tr, r.category); cell(tr, MX.num(r.s2024), 'r'); cell(tr, MX.num(r.s2025), 'r'); tone2(cell(tr, MX.pct(r.yoy), 'r'), r.yoy); cell(tr, r.n, 'r'); return tr; }));
  });
  dash.draw('wd_pages', (tb) => {
    if (!ok('ga_pages')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('ga_pages').map((r) => { const tr = el('tr'); tr.dataset.key = r.rank; cell(tr, r.rank, 'r'); cell(tr, r.page); cell(tr, r.category); cell(tr, MX.num(r.s2024), 'r'); cell(tr, MX.num(r.s2025), 'r'); return tr; }));
  });
  dash.draw('wd_q', (tb) => {
    if (!ok('ga_queries')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('ga_queries').map((r) => { const tr = el('tr'); tr.dataset.key = r.rank; cell(tr, r.rank, 'r'); cell(tr, r.query); cell(tr, MX.num(r.clicks), 'r'); cell(tr, MX.num(r.impressions), 'r'); cell(tr, pctS(r.ctr), 'r'); return tr; }));
  });

  // ---- 広告：ターゲット地域（複数選択・北から） ----
  dash.draw('ads_real_chart', (e) => {
    if (MX.wait(e, ['ads_real'])) return;
    const r = rows('ads_real');
    MX.gbar(e, r.map((x) => ({ key: x.ym, label: x.ym.slice(2).replace('-', '/'), tip: ymLabel(x.ym) })), [{ name: 'SNS広告', color: BLUE, get: (k) => r.find((x) => x.ym === k)?.sns }, { name: 'ディスプレイ広告', color: CUR, get: (k) => r.find((x) => x.ym === k)?.display }], { tipFmt: MX.num, label: '広告経由のセッション' });
  });
  const REGIONS = [
    ['北海道・東北', ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県']],
    ['関東', ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県']],
    ['中部', ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県']],
    ['近畿', ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県']],
    ['中国', ['鳥取県', '島根県', '岡山県', '広島県', '山口県']],
    ['四国', ['徳島県', '香川県', '愛媛県', '高知県']],
    ['九州・沖縄', ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']],
  ];
  const ORDER47 = REGIONS.flatMap((g) => g[1]);
  const setPrefs = (list) => dash.setParams({ aprefs: ORDER47.filter((p) => list.includes(p)) });
  dash.draw('apref_chips', (box) => {
    const cur = window.APREFS();
    box.replaceChildren(...cur.map((p) => {
      const b = el('button', 'mx-chip', p + ' ×'); b.type = 'button'; b.setAttribute('aria-label', p + 'を外す');
      b.addEventListener('click', () => { const n = cur.filter((x) => x !== p); if (n.length) setPrefs(n); });
      return b;
    }));
  });
  dash.draw('apref_pick', (box) => {
    const have = new Set(ok('ga_area') ? rows('ga_area').filter((r) => r.kind === '国内').map((r) => r.region) : []);
    const cur = window.APREFS();
    box.replaceChildren(...REGIONS.map(([g, ps]) => {
      const row = el('div', 'mx-pref-row'), avail = ps.filter((p) => have.has(p)), all = avail.length && avail.every((p) => cur.includes(p));
      const gb = el('button', 'mx-pref-g', g); gb.type = 'button'; gb.setAttribute('aria-pressed', String(!!all));
      gb.addEventListener('click', () => { const n = all ? cur.filter((p) => !ps.includes(p)) : [...new Set([...cur, ...avail])]; if (n.length) setPrefs(n); });
      const wrap = el('div', 'mx-pref-ps');
      ps.forEach((p) => {
        const b = el('button', 'mx-pb', p === '北海道' ? p : p.slice(0, -1)); b.type = 'button'; b.title = p;
        b.setAttribute('aria-pressed', String(cur.includes(p))); b.disabled = !have.has(p);
        b.addEventListener('click', () => { const n = cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]; if (n.length) setPrefs(n); });
        wrap.append(b);
      });
      row.append(gb, wrap); return row;
    }));
  });
  // GA4の最終日（日別×地域の最後の日）を、サイドバーと日付入力の上限に出す
  dash.onData(() => {
    const d = ok('ga_area_daily') ? rows('ga_area_daily').reduce((m, r) => (String(r.date) > m ? String(r.date) : m), '') : '';
    const lab = document.getElementById('ga-last'); if (lab) lab.textContent = d ? `GA4：${+d.slice(5, 7)}月${+d.slice(8, 10)}日まで（毎日更新）` : `GA4：${+window.GA_END.slice(0, 4)}年${+window.GA_END.slice(5, 7)}月まで`;
    if (d) ['ad0-input', 'ad1-input'].forEach((id) => { const i = document.getElementById(id); if (i) i.max = d; });
  });
  // ② 期間（このカード専用）：開始日・終了日と、すぐ選べるボタン
  const adSet = (a, b) => dash.setParams({ ad0: a, ad1: b });
  ['ad0-input', 'ad1-input'].forEach((id) => { const i = document.getElementById(id); if (i) i.addEventListener('change', () => { const a = document.getElementById('ad0-input').value, b = document.getElementById('ad1-input').value; if (a && b) adSet(a, b); }); });
  dash.onData(() => { const r = window.ADR(); [['ad0-input', r.d0], ['ad1-input', r.d1]].forEach(([id, v]) => { const i = document.getElementById(id); if (i && document.activeElement !== i) i.value = v; }); });
  const adSel = () => rows('ad_camp').find((r) => r.id === window.ACAMP());
  dash.draw('ad_presets', (box) => {
    const c = ok('ad_camp') ? adSel() : null, mk = (lab, f, title) => { const b = el('button', 'mx-chip', lab); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', f); return b; };
    const list = [];
    if (c) list.push(mk(`選んだ施策（${c.name}）の配信期間と配信エリア`, () => { const pad = 28; dash.setParams({ ad0: window.dAdd(c.start, -pad), ad1: window.dAdd(c.end, pad), aprefs: [...new Set(c.areas.split(',').map((x) => (x === '松江市' ? '島根県' : x)))] }); }, '配信期間の前後4週間を含めて表示'));
    list.push(mk('2026年8〜10月', () => adSet('2026-08-01', '2026-10-31')), mk('2026年1〜10月', () => adSet('2026-01-01', '2026-10-31')), mk('2025年8月〜2026年10月', () => adSet('2025-08-01', '2026-10-31')));
    box.replaceChildren(...list);
  });
  dash.draw('ad_gran', (e) => {
    if (!ok('ads_area')) { e.textContent = '—'; return; }
    const r = rows('ads_area'), { d0, d1 } = window.ADR();
    e.textContent = r[0]?.gran === 'day' ? `${d0} 〜 ${d1}（日別・前年は364日前の同じ曜日）` : `${d0} 〜 ${d1}（日別×地域のデータが未取り込みのため月別で表示。月の途中から／までの月は月全体の値）`;
  });
  dash.draw('apref_chart', (e) => {
    if (MX.wait(e, ['ads_area'])) return;
    const r = rows('ads_area'), c = ok('ad_camp') ? adSel() : null;
    if (!r.length) { MX.msg(e, 'この期間のデータはありません。'); return; }
    if (r[0].gran === 'day') {
      const sh = c ? [{ x0: MX.parse(c.start), x1: new Date(+MX.parse(c.end) + 86400000), label: c.name + ' 配信' }] : [];
      MX.line(e, { x: 'time', height: 300, shades: sh, series: [
        { name: '前年（364日前の同じ曜日）', color: '#8792a2', dashed: true, width: 1.5, values: r.map((x) => ({ x: MX.parse(x.key), y: x.prev })) },
        { name: '選んだ期間', color: CUR, width: 2, values: r.map((x) => ({ x: MX.parse(x.key), y: x.cur })) },
      ], xFmt: MX.md, tipFmt: (v) => MX.num(v) + 'セッション', label: 'ターゲット地域のセッション（日別）' });
      return;
    }
    MX.combo(e, r.map((x) => ({ key: x.key, label: x.x + (x.part ? '*' : ''), tip: ymLabel(x.key) + (x.part ? '（期間は月の途中まで。値は月全体）' : ''), cur: x.cur, prev: x.prev, sel: true })), { tipFmt: (v) => MX.num(v) + 'セッション', label: 'ターゲット地域のセッション', curName: '選んだ期間', prevName: '前年同月', ratioName: '前年比' });
  });
  dash.draw('apref_yoy', (e) => {
    if (MX.wait(e, ['ads_area'])) return;
    const r = rows('ads_area'); if (!r.length) { e.replaceChildren(); return; }
    const day = r[0].gran === 'day', X = (x) => (day ? MX.parse(x.key) : x.x);
    MX.line(e, { x: day ? 'time' : 'band', domain: day ? undefined : r.map((x) => x.x), height: 240, zero: false, ref: 0, dots: !day, series: [
      { name: 'それ以外の国内', color: '#8792a2', values: r.map((x) => ({ x: X(x), y: x.others_yoy })) },
      { name: 'ターゲット地域', color: CUR, width: 3, values: r.map((x) => ({ x: X(x), y: x.yoy })) },
    ], xFmt: day ? MX.md : undefined, yFmt: (v) => MX.pct(v, 0), tipFmt: (v) => MX.pct(v), label: day ? '前年比（7日移動平均）' : '前年比' });
  });
  dash.draw('apref_rows', (tb) => {
    if (!ok('ads_pref')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('ads_pref').map((r) => {
      const tr = el('tr'); tr.dataset.key = r.region; if (r.total) tr.style.fontWeight = '700';
      tr.append(el('td', '', r.region), el('td', 'r', MX.num(r.cur)), el('td', 'r', MX.num(r.prev)), tone2(el('td', 'r', MX.pct(r.yoy)), r.yoy), tone2(el('td', 'r', r.lift == null ? '—' : MX.pt(r.lift)), r.lift));
      return tr;
    }));
  });

  // ================= 広告施策（実データ） =================
  const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;
  dash.draw('ad_rows', (tb) => {
    if (!ok('ad_camp')) { tb.replaceChildren(); return; }
    const sel = window.ACAMP(); let lastTheme = null;
    const out = [];
    rows('ad_camp').forEach((r) => {
      if (r.theme !== lastTheme) { lastTheme = r.theme; const th = el('tr', 'sub'); const td = el('td', '', r.theme_name); td.colSpan = 11; td.style.fontWeight = '700'; td.style.color = '#142f5c'; th.append(td); out.push(th); }
      const tr = el('tr'); tr.dataset.key = r.id; if (r.id === sel) tr.className = 'sel'; tr.style.cursor = 'pointer';
      const st = el('span', 'mx-met ' + (r.status === '配信中' ? 'ok' : 'na'), r.status);
      const n = el('td', '', r.name + (r.onsite ? ' ◎' : '')); n.style.whiteSpace = 'normal'; n.style.minWidth = '180px';
      const s = el('td'); s.append(st);
      tr.append(n, el('td', 'mx-tp', r.platform), el('td', '', `${md(r.start)}〜${md(r.end)}`), el('td', 'mx-tp', r.areas.replace(/,/g, '・')), el('td', 'r', MX.yen(r.budget)), el('td', 'r', MX.num(r.impressions)), el('td', 'r', MX.num(r.clicks)), el('td', 'r', pctS(r.ctr, 2)), el('td', 'r', r.cpc_budget == null ? '—' : MX.yen(r.cpc_budget)));
      const k = el('td', 'r', r.kpi_target ? `${MX.num(r.group_clicks)} / ${MX.num(r.kpi_target)}（${pctS(r.kpi_rate, 0)}）` : '—'); if (r.kpi_rate != null) k.classList.add(r.kpi_rate >= 1 ? 'mx-good' : 'mx-bad');
      tr.append(k, s);
      tr.addEventListener('click', () => { dash.setParams({ acamp: r.id }); const t = document.getElementById('ad-detail-card'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      const go = el('span', 'mx-chip', r.id === sel ? '表示中' : '詳細 ↓'); go.style.marginLeft = '6px'; if (r.id === sel) { go.style.background = '#142f5c'; go.style.color = '#fff'; } n.append(go);
      out.push(tr);
    });
    tb.replaceChildren(...out);
  });
  dash.draw('ad_select', (sel) => {
    const cs = ok('ad_camp') ? rows('ad_camp') : [];
    sel.replaceChildren(...cs.map((c) => new Option(`${c.theme_name.slice(0, 2)}${c.name}（${c.platform}・${md(c.start)}〜${md(c.end)}）`, c.id)));
    sel.value = window.ACAMP(); sel.onchange = () => dash.setParams({ acamp: sel.value });
  });
  // ファネル：広告 → Web（配信エリア） → 誘導先 → 宿泊（枠） → イベント（枠）
  dash.draw('ad_funnel', (box) => {
    if (MX.wait(box, ['ad_camp', 'ad_link'])) return;
    const r = adSel(); if (!r) { box.replaceChildren(); return; }
    const L = rows('ad_link').filter((x) => x.in_period), cur = L.reduce((t, x) => t + x.cur, 0), prev = L.reduce((t, x) => t + x.prev, 0);
    const oy = L.length ? L.reduce((t, x) => t + (x.others_yoy || 0), 0) / L.length : null, yy = prev ? cur / prev - 1 : null, lift = yy != null && oy != null ? yy - oy : null;
    const step = (title, rowsA, foot, ph) => { const b = el('div', 'mx-step'); if (ph) { b.style.background = '#fff'; b.style.borderStyle = 'dashed'; } b.append(el('div', 'mx-step-t', title)); rowsA.forEach(([k, v, tv]) => { const d = el('div', 'mx-step-r'); const vb = el('b', '', v); if (tv !== undefined && tv !== null) tone2(vb, tv); d.append(el('span', '', k), vb); b.append(d); }); if (foot) b.append(el('div', 'mx-src', foot)); return b; };
    const arrow = () => { const a = el('div', 'mx-arrow', '→'); a.setAttribute('aria-hidden', 'true'); return a; };
    const months = L.map((x) => x.x).join('・') || '—';
    box.replaceChildren(
      step('① 広告', [['表示回数', MX.num(r.impressions)], ['クリック', MX.num(r.clicks)], ['クリック率', pctS(r.ctr, 2)]], `${r.platform}／${md(r.start)}〜${md(r.end)}`), arrow(),
      step('② Web：配信エリアからのアクセス', [['セッション（配信月）', MX.num(cur)], ['前年比', MX.pct(yy), yy], ['それ以外の国内', MX.pct(oy), oy], ['上乗せ', lift == null ? '—' : MX.pt(lift), lift]], `${r.areas.replace(/,/g, '・').replace('松江市', '島根県')}／${months}（GA4・月別）`), arrow(),
      step('③ 誘導先', [[r.onsite ? '水の都サイト内' : '外部サイト', r.onsite ? 'GA4で計測' : '計測外']], r.onsite ? 'ページ別（月次）を取り込むと、誘導先ページのセッションが入ります' : '誘導先サイトのアクセス解析が必要'), arrow(),
      step('④ 宿泊：配信エリアからの宿泊者', [['配信期間', '— 未接続'], ['前年比', '—']], '観光予報PF（有料）の居住地別・日別の宿泊実績で接続予定', true), arrow(),
      evStep(r, step),
    );
  });
  // ⑤ イベント系列の施策（水燈路）は、人流（おでかけウォッチャー）の来訪者数を入れる
  function evStep(r, step) {
    const o = ok('ad_out') ? rows('ad_out')[0] : null;
    if (o && o.kind === 'landing') return step('⑤ 成果：' + o.label, [['広告クリック', MX.num(o.clicks)], ['GA4 広告セッション', MX.num(o.sessions)], ['着地率', pctS(o.rate, 0)]], o.note);
    const v = ok('ev_tot') ? rows('ev_tot').find((x) => x.key === 'visitors') : null, n = ok('ev_tot') ? rows('ev_tot').find((x) => x.key === 'night') : null, f = ok('ev_tot') ? rows('ev_tot').find((x) => x.key === 'far100') : null;
    if (o && o.kind === 'event' && !v) return step('⑤ 成果：' + o.label, [['来訪者数', '— 未登録'], ['前年比', '—']], 'この施策のイベントの人流（おでかけウォッチャーの会場スポット・開催日と前年の同じ日）を登録すると表示', true);
    if (!v) return step('⑤ 成果', [['成果指標', '— 未設定']], 'この施策の成果（イベント来場・誘導先の行動など）は未設定です', true);
    const b = step('⑤ 成果：' + o.label, [['来訪者（9日間）', MX.num(v.y2026)], ['前年比', MX.pct(v.yoy), v.yoy], ['天候補正後', MX.pct(v.adj_yoy), v.adj_yoy], ['18〜21時 前年比', MX.pct(n?.yoy), n?.yoy], ['100km以上 前年比', MX.pct(f?.yoy), f?.yoy]], 'おでかけウォッチャー（松江城）・気象庁。詳しくは下の⑤');
    b.style.cursor = 'pointer'; b.title = '下の「イベント × 人流」へ'; b.addEventListener('click', () => { const t = document.getElementById('ev-card'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    return b;
  }
  dash.draw('ad_link_chart', (e) => {
    if (MX.wait(e, ['ad_link'])) return;
    const r = rows('ad_link'); if (!r.length) { MX.msg(e, 'この施策の期間のGA4データはまだありません。'); return; }
    MX.combo(e, r.map((x) => ({ key: x.ym, label: x.x + (x.in_period ? '★' : ''), tip: ymLabel(x.ym) + (x.in_period ? '（配信中）' : ''), cur: x.cur, prev: x.prev, sel: x.in_period })), { tipFmt: (v) => MX.num(v) + 'セッション', label: '配信エリアからのセッション', curName: '2026年（濃色＝配信月）', prevName: '前年', ratioName: '前年比' });
  });
  dash.draw('ad_link_yoy', (e) => {
    if (MX.wait(e, ['ad_link'])) return;
    const r = rows('ad_link'); if (!r.length) { e.replaceChildren(); return; }
    MX.line(e, { x: 'band', domain: r.map((x) => x.x + (x.in_period ? '★' : '')), zero: false, ref: 0, dots: true, height: 200, series: [
      { name: '配信エリア以外の国内', color: '#8792a2', values: r.map((x) => ({ x: x.x + (x.in_period ? '★' : ''), y: x.others_yoy })) },
      { name: '配信エリア', color: CUR, width: 3, values: r.map((x) => ({ x: x.x + (x.in_period ? '★' : ''), y: x.yoy })) },
    ], yFmt: (v) => MX.pct(v, 0), tipFmt: (v) => MX.pct(v), label: '前年比の比較' });
  });
  ['ad_name', 'ad_name2', 'ad_name3'].forEach((nm) => dash.draw(nm, (e) => { const r = ok('ad_camp') ? adSel() : null; e.textContent = r ? r.name : '—'; }));
  dash.draw('ad_detail', (box) => {
    if (MX.wait(box, ['ad_camp'])) return;
    const r = adSel(); if (!r) { MX.msg(box, '施策を選んでください。'); return; }
    const item = (label, val) => { const d = el('div', 'mx-step-r'); d.append(el('span', '', label), el('b', '', val)); return d; };
    const a = el('div', 'mx-step'); a.append(el('div', 'mx-step-t', '配信'), item('媒体', r.platform), item('期間', `${md(r.start)}〜${md(r.end)}（${r.status}）`), item('エリア', r.areas.replace(/,/g, '・')), item('年齢', r.age), item('予算', MX.yen(r.budget)));
    const b = el('div', 'mx-step'); b.append(el('div', 'mx-step-t', `成果（${r.last_report ? md(r.last_report) + 'まで' : '未着'}）`), item('表示回数', MX.num(r.impressions)), item('クリック', MX.num(r.clicks)), item('クリック率', pctS(r.ctr, 2)), item('予算÷クリック', r.cpc_budget == null ? '—' : MX.yen(r.cpc_budget)), item('目標の達成', r.kpi_target ? `${pctS(r.kpi_rate, 0)}（目標 ${MX.num(r.kpi_target)}）` : '—'));
    const c = el('div', 'mx-step'); c.append(el('div', 'mx-step-t', '誘導先'));
    const u = el('div', 'mx-step-r'); const lk = el('a', '', r.url.replace(/^https:\/\//, '')); lk.href = r.url; lk.target = '_blank'; lk.rel = 'noopener'; lk.style.wordBreak = 'break-all'; u.append(lk); c.append(u);
    c.append(el('div', 'mx-src', r.onsite ? 'この施策の誘導先は水の都サイトです。GA4の広告流入・ページ別（月次）で到着後の行動まで追えます。' : '誘導先は別サイトのため、水の都のGA4では到着後が見えません（誘導先サイトのGA4が必要）。'));
    const btn = el('button', 'mx-chip', 'この施策の地域・期間でWeb流入を見る →'); btn.type = 'button'; btn.style.marginTop = '8px';
    btn.addEventListener('click', () => {
      const prefs = [...new Set(r.areas.split(',').map((x) => (x === '松江市' ? '島根県' : x)))];
      dash.setParams({ aprefs: prefs, ad0: window.dAdd(r.start, -28), ad1: window.dAdd(r.end, 28) });
      const t = document.getElementById('ads-area'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    c.append(btn);
    box.replaceChildren(a, b, c);
  });
  dash.draw('ad_week_chart', (e) => {
    if (MX.wait(e, ['ad_week'])) return;
    const w = rows('ad_week');
    if (!w.length) { MX.msg(e, 'この施策の成果はまだ届いていません。'); return; }
    MX.vbar(e, w.map((x) => ({ key: x.start, label: x.label, tip: x.label, value: x.clicks, color: CUR, note: `表示 ${MX.num(x.impressions)}・クリック率 ${pctS(x.ctr, 2)}` })), { height: 220, fmt: MX.short, tipFmt: (v) => MX.num(v) + 'クリック', label: '週別クリック数' });
  });
  dash.draw('ad_ga_chart', (e) => {
    if (MX.wait(e, ['ad_vs_ga'])) return;
    const r = rows('ad_vs_ga');
    MX.gbar(e, r.map((x) => ({ key: x.ym, label: ymLabel(x.ym).replace('2026年', '') + (x.partial ? '（途中）' : ''), tip: ymLabel(x.ym) })), [
      { name: '広告クリック（水の都へ誘導する施策）', color: CUR, get: (k) => r.find((x) => x.ym === k)?.ad_clicks_onsite },
      { name: 'GA4 広告流入（SNS広告＋ディスプレイ広告）', color: BLUE, get: (k) => r.find((x) => x.ym === k)?.ga_paid },
    ], { height: 220, tipFmt: MX.num, label: '広告クリックとGA4の広告流入' });
  });

  // ================= 施策ごとの効果の道筋 =================
  const LV = { '◎': ['直接計測', '#1b873b'], '○': ['対照あり', '#1d5bbf'], '△': ['前年比のみ', '#b26a00'], '—': ['—', '#8792a2'] };
  const liveVal = (key) => {
    const c = ok('ad_camp') ? adSel() : null;
    if (key === 'clicks' && c) return [`クリック ${MX.num(c.clicks)}（クリック率 ${pctS(c.ctr, 2)}）`, null];
    if (key === 'web_lift' && ok('ad_link')) { const L = rows('ad_link').filter((x) => x.in_period), cur = L.reduce((t, x) => t + x.cur, 0), prev = L.reduce((t, x) => t + x.prev, 0); const oy = L.length ? L.reduce((t, x) => t + (x.others_yoy || 0), 0) / L.length : null, yy = prev ? cur / prev - 1 : null, lift = yy != null && oy != null ? yy - oy : null; return lift == null ? ['—', null] : [`上乗せ ${MX.pt(lift)}（前年比 ${MX.pct(yy)}）`, lift]; }
    if (key === 'event' && ok('ev_tot')) { const v = rows('ev_tot').find((x) => x.key === 'visitors'); return v ? [`来訪者 ${MX.pct(v.yoy)}・天候補正後 ${MX.pct(v.adj_yoy)}`, v.adj_yoy] : ['— 未登録', null]; }
    if (key === 'landing' && ok('ad_out')) { const o = rows('ad_out')[0]; return o && o.rate != null ? [`着地率 ${pctS(o.rate, 0)}`, null] : ['—', null]; }
    if (key === 'spots' && ok('ad_spot')) { const g = rows('ad_spot').find((x) => x.role === 'gap'); return g && g.yoy != null ? [`コース上 − 対照 ${MX.pt(g.yoy)}`, g.yoy] : ['配信月の入込が未公表', null]; }
    return [null, null];
  };
  dash.draw('ad_plan_view', (box) => {
    if (MX.wait(box, ['ad_plan'])) return;
    const s = rows('ad_plan'); if (!s.length) { MX.msg(box, 'この施策の効果の道筋は未登録です。'); return; }
    const head = el('div', 'mx-controls'); const b = el('span', 'mx-pill', s[0].type_name); b.style.background = '#142f5c'; b.style.color = '#fff';
    head.append(b, el('b', '', s[0].target), el('span', 'mx-sub', s[0].type_desc)); head.lastChild.style.margin = '0';
    const chain = el('div', 'mx-funnel');
    s.forEach((x, i) => {
      if (i) { const a = el('div', 'mx-arrow', '→'); a.setAttribute('aria-hidden', 'true'); chain.append(a); }
      const st = el('div', 'mx-step'); if (/未接続|配信前|計測外/.test(x.status)) { st.style.background = '#fff'; st.style.borderStyle = 'dashed'; }
      const lv = LV[x.level] || LV['—'], lb = el('span', 'mx-pill', `${x.level} ${lv[0]}`); lb.style.borderColor = lv[1]; lb.style.color = lv[1]; lb.style.marginLeft = '6px';
      const t = el('div', 'mx-step-t', x.stage); t.append(lb); st.append(t, el('div', '', x.metric));
      const [v, tv] = liveVal(x.key); if (v) { const vb = el('b', '', v); if (tv != null) tone2(vb, tv); const d = el('div', 'mx-step-r'); d.append(vb); st.append(d); }
      st.append(el('div', 'mx-src', '比べ方：' + x.compare), el('div', 'mx-src', 'データ：' + x.source + '／' + x.status));
      chain.append(st);
    });
    const out = [head, chain];
    const todo = String(s[0].todo || '').split('\n').filter(Boolean);
    if (todo.length) { const ul = el('ul', 'mx-list'); todo.forEach((t) => ul.append(el('li', '', t))); const h = el('div', 'mx-h3', '確認・取得が必要なこと'); out.push(h, ul); }
    box.replaceChildren(...out);
  });
  dash.draw('ad_spot_rows', (tb) => {
    if (!ok('ad_spot')) { tb.replaceChildren(); return; }
    const r = rows('ad_spot');
    if (!r.length) { const tr = el('tr'); const td = el('td', 'mx-tp', 'この施策は、スポットの入込で見る型ではありません（またはスポット未登録）。'); td.colSpan = 7; td.style.whiteSpace = 'normal'; tr.append(td); tb.replaceChildren(tr); return; }
    tb.replaceChildren(...r.map((x) => { const tr = el('tr'); tr.dataset.key = x.name; if (x.total) tr.style.fontWeight = '700';
      tr.append(el('td', '', x.name), el('td', 'mx-tp', x.role === 'course' ? 'コース上' : x.role === 'control' ? '対照（コース外）' : ''), el('td', '', x.months), el('td', 'r', MX.num(x.cur)), el('td', 'r', MX.num(x.prev)), tone2(el('td', 'r', x.total ? (x.yoy == null ? '—' : MX.pt(x.yoy)) : MX.pct(x.yoy)), x.yoy));
      if (x.note) tr.lastChild.title = x.note; const n = el('td', 'mx-tp', x.note || ''); n.style.whiteSpace = 'normal'; tr.append(n);
      return tr; }));
  });
  dash.draw('ad_plans_rows', (tb) => {
    if (!ok('ad_plans')) { tb.replaceChildren(); return; }
    const sel = window.ACAMP();
    tb.replaceChildren(...rows('ad_plans').map((r) => { const tr = el('tr'); tr.dataset.key = r.id; if (r.id === sel) tr.className = 'sel'; tr.style.cursor = 'pointer';
      tr.append(el('td', '', r.name), el('td', '', r.type_name), el('td', 'mx-tp', r.final_metric), el('td', '', r.final_status), el('td', 'r', String(r.todo_n)));
      tr.addEventListener('click', () => dash.setParams({ acamp: r.id })); return tr; }));
  });
  dash.draw('ad_types_rows', (tb) => {
    if (!ok('ad_types_t')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('ad_types_t').map((r) => { const tr = el('tr'); tr.dataset.key = r.type; const s = el('td', 'mx-tp', r.steps); s.style.whiteSpace = 'pre-line'; const d = el('td', '', r.desc); d.style.whiteSpace = 'normal'; tr.append(el('td', '', r.name), d, s); return tr; }));
  });

  // ================= イベント × 人流（松江水燈路） =================
  const evLab = (s) => String(s || '').replace(/^W(\d)/, '第$1週 ');
  const evT = (key) => rows('ev_tot').find((r) => r.key === key);
  const evName = () => { const o = ok('ad_out') ? rows('ad_out')[0] : null, c = ok('ad_camp') ? adSel() : null; return { o, c }; };
  dash.draw('ev_title', (e) => { const { c } = evName(); e.textContent = c ? c.name : '—'; });
  // イベントの人流が無い施策では、グラフの行ごと隠す
  dash.onData(() => { const b = document.getElementById('ev-body'); if (b) b.hidden = !(ok('ev_tot') && rows('ev_tot').length); });
  dash.draw('ev_cards', (box) => {
    if (MX.wait(box, ['ev_tot', 'ad_out'])) return;
    if (!rows('ev_tot').length) {
      const { o, c } = evName(), nm = c ? c.name : 'この施策';
      const t = o && o.kind === 'event' ? `${nm}のイベント人流はまだ登録されていません。おでかけウォッチャーの会場スポットの来訪者（開催日と前年の同じ日、時間帯・距離帯）と、気象庁の日照・降水量を登録すると、水燈路と同じ形で表示します。`
        : o && o.kind === 'landing' ? `${nm}はイベントではなく誘導先（モデルコース）への着地で見る施策です。上のファネル⑤に着地率を出しています。` : `${nm}には、イベントの人流は紐づいていません。`;
      MX.msg(box, t); if (box.firstElementChild) box.firstElementChild.style.gridColumn = '1 / -1'; return;
    }
    const tile = (r, opt = {}) => {
      const t = el('div', 'mx-tile'), f = opt.f || MX.num;
      t.append(el('div', 'mx-tl', r.label), el('div', 'mx-tp', opt.sub || '2026年（9日間）'));
      const b = el('div', 'mx-big'); b.append(el('span', '', f(r.y2026)), el('small', '', r.unit)); t.append(b);
      const pv = el('div', 'mx-prev', '2025年：'); pv.append(el('b', '', f(r.y2025) + r.unit)); t.append(pv);
      if (!opt.noYoy) { const c = el('div', 'mx-chg', '前年比 '); c.append(tone2(el('b', '', MX.pct(r.yoy)), r.yoy), el('span', '', `（${sgn(r.diff)}）`)); t.append(c); }
      if (r.adj2026 != null) { const a = el('div', 'mx-prev', '天候を2025年並みにすると '); a.append(el('b', '', MX.num(r.adj2026)), el('span', '', '　')); a.append(tone2(el('b', '', MX.pct(r.adj_yoy)), r.adj_yoy)); t.append(a); }
      if (opt.note) t.append(el('div', 'mx-tp', opt.note));
      return t;
    };
    const out = [];
    const v = evT('visitors'), n = evT('night'), far = evT('far100'), sun = evT('sun'), rain = evT('rain');
    if (v) out.push(tile(v, { note: '会場（松江城エリア）に来た人数。おでかけウォッチャー' }));
    if (n) out.push(tile(n, { note: 'ライトアップの時間帯。晴れると増えるため天候補正後はマイナス' }));
    if (far) out.push(tile(far, { note: '300km以上（配信エリア外）が+41.5%で伸びをけん引' }));
    if (sun) out.push(tile(sun, { f: (x) => (x == null ? '—' : x.toFixed(2)), sub: '開催日9日間の平均', noYoy: true, note: '気象庁 松江（47741）' }));
    if (rain) out.push(tile(rain, { f: (x) => (x == null ? '—' : x.toFixed(1)), sub: '開催日9日間の合計', noYoy: true, note: '2026年は雨がほぼ無く、2025年より好天' }));
    box.replaceChildren(...out);
  });
  dash.draw('ev_day_chart', (e) => {
    if (MX.wait(e, ['ev_day'])) return;
    const r = rows('ev_day');
    MX.combo(e, r.map((x) => ({ key: String(x.i), label: x.label.replace(/^W(\d)/, '$1週'), tip: `${evLab(x.label)}（2026年 ${x.date26.slice(5).replace('-', '/')}／2025年 ${x.date25.slice(5).replace('-', '/')}）`, cur: x.night26, prev: x.night25, sel: true })),
      { tipFmt: (v) => MX.num(v) + '人', label: '開催日ごとの18〜21時の来訪者数', curName: '2026年', prevName: '2025年', ratioName: '前年比' });
  });
  dash.draw('ev_sun_chart', (e) => {
    if (MX.wait(e, ['ev_day', 'ev_fit'])) return;
    const r = rows('ev_day'), fit = r0('ev_fit');
    const pts = [...r.map((x) => ({ y: 2025, s: x.sun25, n: x.night25, l: x.label, d: x.date25 })), ...r.map((x) => ({ y: 2026, s: x.sun26, n: x.night26, l: x.label, d: x.date26 }))].filter((p) => p.s != null && p.n != null);
    const W = Math.max(300, e.clientWidth || 480), H = 250, m = { t: 12, r: 14, b: 36, l: 52 };
    const x = d3.scaleLinear().domain([0, 11]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([0, d3.max(pts, (p) => p.n) * 1.1]).nice().range([H - m.b, m.t]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', '日照時間と18〜21時の来訪者数の散布図');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat((v) => v + 'h')).call((g) => g.selectAll('text').attr('font-size', 11));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(MX.short)).call((g) => g.selectAll('text').attr('font-size', 11));
    svg.append('text').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#5b6472').text('日照時間（時間）');
    if (fit.b != null) svg.append('line').attr('x1', x(0)).attr('x2', x(11)).attr('y1', y(fit.a)).attr('y2', y(fit.a + fit.b * 11)).attr('stroke', '#18202e').attr('stroke-dasharray', '4 3').attr('stroke-width', 1.5);
    const g = svg.append('g');
    pts.forEach((p) => { const c = g.append('circle').attr('cx', x(p.s)).attr('cy', y(p.n)).attr('r', 6).attr('fill', p.y === 2026 ? CUR : PREV).attr('fill-opacity', 0.85).attr('stroke', '#fff'); c.append('title').text(`${p.y}年 ${evLab(p.l)}（${p.d.slice(5).replace('-', '/')}）\n日照 ${p.s}時間・18〜21時 ${MX.num(p.n)}人`); });
    e.replaceChildren(svg.node());
  });
  txt('ev_r2', ['ev_fit'], (e) => { const v = r0('ev_fit').r2; e.textContent = v == null ? '—' : v.toFixed(2); });
  txt('ev_b', ['ev_fit'], (e) => { const v = r0('ev_fit').b; e.textContent = v == null ? '—' : MX.num(Math.round(v)); });
  dash.draw('ev_dist_chart', (e) => {
    if (MX.wait(e, ['ev_tot'])) return;
    const r = rows('ev_tot').filter((x) => x.kind === 'dist');
    MX.gbar(e, r.map((x) => ({ key: x.key, label: x.label.replace(/（.*）/, ''), tip: `${x.label}（${x.in_area}）` })), [
      { name: '2025年', color: OLD, get: (k) => r.find((x) => x.key === k)?.y2025 },
      { name: '2026年', color: CUR, get: (k) => r.find((x) => x.key === k)?.y2026 },
    ], { height: 230, tipFmt: (v) => MX.num(v) + '人', extra: (k) => '前年比 ' + MX.pct(r.find((x) => x.key === k)?.yoy), label: '距離帯別の来訪者数' });
  });
  dash.draw('ev_dist_rows', (tb) => {
    if (!ok('ev_tot')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('ev_tot').filter((x) => x.kind === 'dist').map((r) => {
      const tr = el('tr'); tr.dataset.key = r.key; if (r.in_area === '配信エリア') tr.className = 'sel';
      tr.append(el('td', '', r.label), el('td', 'mx-tp', r.in_area), el('td', 'r', MX.num(r.y2025)), el('td', 'r', MX.num(r.y2026)), tone2(el('td', 'r', MX.pct(r.yoy)), r.yoy));
      return tr;
    }));
  });
  dash.draw('ev_day_rows', (tb) => {
    if (!ok('ev_day')) { tb.replaceChildren(); return; }
    const d = (s) => (s ? `${+s.slice(5, 7)}/${+s.slice(8, 10)}` : '—');
    tb.replaceChildren(...rows('ev_day').map((r) => {
      const tr = el('tr'); tr.dataset.key = String(r.i);
      tr.append(el('td', '', evLab(r.label)), el('td', '', d(r.date25)), el('td', 'r', r.sun25 == null ? '—' : r.sun25.toFixed(1)), el('td', 'r', MX.num(r.night25)), el('td', 'r', MX.num(r.total25)),
        el('td', '', d(r.date26)), el('td', 'r', r.sun26 == null ? '—' : r.sun26.toFixed(1)), el('td', 'r', MX.num(r.night26)), el('td', 'r', MX.num(r.total26)), tone2(el('td', 'r', MX.pct(r.yoy)), r.yoy));
      return tr;
    }));
  });

  // ================= 宿泊：松江市 vs 県内他地域 =================
  dash.draw('stay_did_chart', (e) => {
    if (MX.wait(e, ['stays', 'ad_campaigns'])) return;
    const st = new Map();
    rows('stays').forEach((r) => { if (r.segment === '合計' && (r.region === '松江市' || r.region === '島根県')) st.set(`${r.region}|${r.year}|${r.month}`, +r.value); });
    const yms = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) if (y === 2026 || m >= 7) yms.push([y, m]);
    const g = (reg, y, m) => st.get(`${reg}|${y}|${m}`);
    const dom = yms.map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);
    const mat = yms.map(([y, m], i) => { const a = g('松江市', y, m), b = g('松江市', y - 1, m); return { x: dom[i], y: a != null && b ? a / b - 1 : null }; });
    const rest = yms.map(([y, m], i) => { const a = g('松江市', y, m), b = g('松江市', y - 1, m), sa = g('島根県', y, m), sb = g('島根県', y - 1, m); return { x: dom[i], y: a != null && b != null && sa != null && sb != null ? (sa - a) / (sb - b) - 1 : null }; });
    const c = rows('ad_campaigns').find((x) => x.id === window.ACAMP());
    MX.line(e, { x: 'band', domain: dom, zero: false, ref: 0, dots: true, shades: c ? [{ x0: c.start.slice(0, 7), x1: c.end.slice(0, 7), label: c.id }] : [], series: [
      { name: '松江市', color: CUR, width: 3, values: mat }, { name: '島根県（松江市以外）', color: OLD, values: rest },
    ], yFmt: (v) => MX.pct(v, 0), tipFmt: (v) => MX.pct(v), xFmt: (v) => v.slice(2).replace('-', '/'), tipHead: (k) => k.replace('-', '年') + '月', label: '松江市と県内他地域の前年同月比' });
  });

  // ================= 他地域・全国比較 =================
  const REG_COL = { '松江市': '#e0512b', '島根県': '#2f6fb5', '全国': '#18202e' };
  const CMP_COL = ['#3a9b54', '#a3609c', '#e0a526', '#2b9aa8', '#8a6d3b', '#5b6b8c'];
  const cmpList = () => dash.params().cmp || [];
  const regColor = (reg) => REG_COL[reg] || CMP_COL[cmpList().indexOf(reg) % CMP_COL.length] || '#8792a2';
  const periodLabel = (y) => { const [a, b] = window.benchRange(); return `${y}年${a === b ? a + '月' : a + '〜' + b + '月'}`; };
  dash.draw('cmp_chips', (box) => {
    box.replaceChildren(...cmpList().map((p) => {
      const b = el('button', 'mx-chip'); b.type = 'button';
      const d = el('span', 'mx-dot'); d.style.background = regColor(p);
      b.append(d, p + ' ×'); b.setAttribute('aria-label', p + 'を外す');
      b.addEventListener('click', () => dash.setParams({ cmp: cmpList().filter((x) => x !== p) }));
      return b;
    }));
  });
  dash.draw('cmp_add', (sel) => {
    const prefs = ok('stays') ? [...new Set(rows('stays').filter((r) => r.kind === '都道府県').map((r) => r.region))] : [];
    const cur = cmpList();
    sel.replaceChildren(new Option('＋ 県を追加', ''), ...prefs.filter((p) => !cur.includes(p) && p !== '島根県').map((p) => new Option(p, p)));
    sel.value = '';
    sel.onchange = () => { if (sel.value) dash.setParams({ cmp: [...cur, sel.value] }); };
  });
  dash.draw('b_period', (e) => { const p = dash.params(); e.textContent = `${periodLabel(window.BP().cy)} と ${periodLabel(window.BP().by)} の比較（${p.seg2 || '合計'}）`; });
  const ORDER = () => ['松江市', '島根県', '全国', ...cmpList()];
  const bRow = (reg) => rows('bench2').find((r) => r.region === reg);
  dash.draw('b_cards', (box) => {
    if (MX.wait(box, ['bench2'])) return;
    box.replaceChildren(...ORDER().map((reg) => {
      const r = bRow(reg); const c = el('div', 'mx-rc');
      const n = el('div', 'mx-rc-n'); const sw = el('span', 'mx-sw'); sw.style.background = regColor(reg); n.append(sw, reg);
      const v = tone2(el('div', 'mx-rc-v', MX.pct(r?.rate)), r?.rate);
      const s1 = el('div', 'mx-rc-s', r && r.base != null && r.cur != null ? `${MX.num(r.base)} → ${MX.num(r.cur)} 人泊` : 'データなし');
      const s2 = el('div', 'mx-rc-s', r?.rank == null ? '' : reg === '松江市' ? `県だったら ${r.rank}位相当` : `47都道府県中 ${r.rank}位`);
      c.append(n, v, s1, s2); return c;
    }));
  });
  dash.draw('b_h_base', (e) => { e.textContent = periodLabel(window.BP().by); });
  dash.draw('b_h_cur', (e) => { e.textContent = periodLabel(window.BP().cy); });
  dash.draw('b_rows', (tb) => {
    if (!ok('bench2')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...['松江市', '島根県', '島根県（松江市以外）', '全国', ...cmpList()].map(bRow).filter(Boolean).map((r) => {
      const tr = el('tr'); tr.dataset.key = r.region; if (r.region === '松江市') tr.className = 'sel';
      tr.append(el('td', '', r.region), el('td', 'r', MX.num(r.base)), el('td', 'r', MX.num(r.cur)));
      tr.append(tone2(el('td', 'r', r.diff == null ? '—' : (r.diff >= 0 ? '+' : '−') + MX.num(Math.abs(r.diff))), r.diff), tone2(el('td', 'r', MX.pct(r.rate)), r.rate));
      tr.append(el('td', 'r', r.rank == null ? '—' : r.rank + '位' + (r.kind === '都道府県' ? '' : '相当')));
      return tr;
    }));
  });
  dash.draw('b_sm_legend', (e) => {
    const a = el('span'); const s1 = el('i', 'mx-sw'); s1.style.background = CUR; a.append(s1, window.BP().cy + '年');
    const b = el('span'); const s2 = el('i', 'mx-sw dash'); b.append(s2, window.BP().by + '年');
    e.replaceChildren(a, b);
  });
  dash.draw('b_sm', (box) => {
    if (MX.wait(box, ['bench2_monthly'])) return;
    const [m1, m2] = window.benchRange();
    const r = rows('bench2_monthly');
    box.replaceChildren(...ORDER().map((reg) => {
      const w = el('div'); const t = el('div', 'mx-sm-t'); const sw = el('span', 'mx-sw'); sw.style.background = regColor(reg); t.append(sw, reg);
      const ch = el('div', 'mx-chart'); ch.style.minHeight = '170px';
      w.append(t, ch);
      requestAnimationFrame(() => {
        const rr = r.filter((x) => x.region === reg);
        MX.line(ch, { x: 'band', domain: MON.map((m) => m + '月'), height: 170, dots: true, shades: [{ x0: m1 + '月', x1: m2 + '月', label: '' }], series: [
          { name: window.BP().by + '年', color: PREV, dashed: true, width: 1.5, values: rr.map((x) => ({ x: x.month + '月', y: x.base })) },
          { name: window.BP().cy + '年', color: CUR, width: 2.5, values: rr.map((x) => ({ x: x.month + '月', y: x.cur })) },
        ], tipFmt: (v) => MX.num(v) + '人泊', label: reg + 'の月別推移' });
      });
      return w;
    }));
  });
  dash.draw('b_rank', (e) => {
    if (MX.wait(e, ['bench2'])) return;
    const cmp = cmpList();
    const rr = rows('bench2').filter((r) => (r.kind === '都道府県' || r.region === '松江市' || r.region === '全国') && r.rate != null).sort((a, b) => b.rate - a.rate);
    if (!rr.length) { MX.msg(e, 'この期間は比べられるデータがありません。'); return; }
    MX.hbar(e, rr.map((r) => ({ label: (r.kind === '都道府県' ? r.rank + '. ' : '') + r.region, value: r.rate, strong: r.region in REG_COL || cmp.includes(r.region),
      color: r.region in REG_COL || cmp.includes(r.region) ? regColor(r.region) : '#c9ced6' })), { fmt: (v) => (v >= 0 ? '+' : '') + (v * 100).toFixed(1), tipFmt: (v) => MX.pct(v), rowH: 16, label: '47都道府県の増減率順位' });
  });
  dash.draw('b_heat_sub', (e) => { e.textContent = `${window.BP().cy}年の各月を、${window.BP().by}年の同じ月と比べた増減率です。`; });
  dash.draw('b_heat', (tb) => {
    if (!ok('bench2_monthly')) { tb.replaceChildren(); return; }
    const r = rows('bench2_monthly');
    tb.replaceChildren(...ORDER().map((reg) => {
      const tr = el('tr'); const n = el('td', '', reg); n.style.fontWeight = '700'; tr.append(n);
      MON.forEach((m) => { const x = r.find((q) => q.region === reg && q.month === m); const v = x?.rate; const td = el('td', v == null ? 'na' : 'heat', v == null ? '—' : (v >= 0 ? '+' : '') + (v * 100).toFixed(1)); if (v != null) td.style.background = MX.heat(v); tr.append(td); });
      return tr;
    }));
  });
  dash.draw('b_share', (tb) => {
    if (!ok('share2')) { tb.replaceChildren(); return; }
    tb.replaceChildren(...rows('share2').map((r) => { const tr = el('tr'); tr.dataset.key = r.period; tr.append(el('td', '', r.period), el('td', 'r', pctS(r.share))); return tr; }));
  });
})();
