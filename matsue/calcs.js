// 計算値 v3（期間はページ上部の「表示期間」で全ページ共通）
const ymAdd = (ym, n) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12 + 1; return `${yy}-${String(mm).padStart(2, '0')}`; };
window.ymAdd = ymAdd;
// GA4（Web）のデータがそろっている最後の月（途中の月＝partial は除く）。ga_monthly から自動で決める
let GA_END = '2026-11';
window.GA_END = GA_END;
dash.onData(() => {
  const d = dash.data('ga_monthly'); if (d.status !== 'ok') return;
  const full = d.data.filter((r) => !r.partial).map((r) => r.ym).sort(), e = full[full.length - 1];
  if (e && e !== GA_END) { GA_END = e; window.GA_END = e; dash.setParams({}); }
});
// 今月の途中（ga_mtd：毎日、前日まで）。月次の表示に「途中の月」として足す
let GA_PART = null;
const mtdOf = (m) => { const a = (m || []).find((r) => r.period === 'cur'), b = (m || []).find((r) => r.period === 'prev'); if (!a || !a.start) return null; return { ym: String(a.start).slice(0, 7), start: String(a.start).slice(0, 10), end: String(a.end).slice(0, 10), cur: a, prev: b || null }; };
dash.onData(() => {
  const d = dash.data('ga_mtd'); if (d.status !== 'ok') return;
  const t = mtdOf(d.data), v = t && t.ym > GA_END ? t.ym : null;
  if (v !== GA_PART) { GA_PART = v; window.GA_PART = v; dash.setParams({}); }
});
const partNote = (t) => (t ? `${+t.start.slice(8, 10)}〜${+t.end.slice(8, 10)}日` : '');
window.partNote = partNote;
const ymJ = (ym) => `${+ym.slice(0, 4)}年${+ym.slice(5, 7)}月`;
const fyStart = (ym) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7); return `${m >= 4 ? y : y - 1}-04`; };
// 表示期間：ym＝終わりの月、pm＝m 単月／cy 1月からの累計／fy 年度累計／rg 期間指定（ym0〜ym）、cb＝py 前年／2019 2019年
const PER = () => { const p = dash.params(); return { ym: p.ym || '2026-07', pm: p.pm || 'm', ym0: p.ym0 || '2026-04', cb: p.cb === 'bg' ? 'tg' : p.cb || 'py' }; };
window.PER = PER;
const monthsTo = (end, p) => {
  let s = end;
  if (p.pm === 'cy') s = end.slice(0, 4) + '-01';
  else if (p.pm === 'fy') s = fyStart(end);
  else if (p.pm === 'rg') s = p.ym0 <= end ? p.ym0 : end;
  const out = []; for (let m = s; m <= end; m = ymAdd(m, 1)) out.push(m);
  return out;
};
const shiftOf = (months, p) => { if (!/^\d{4}$/.test(p.cb)) return -12; const s = -12 * (+months[0].slice(0, 4) - +p.cb); return s < 0 ? s : -12; };
// 比較の基準の名前：前年／2019年など／目標／予算
const BASEINFO = () => { const cb = PER().cb; return cb === 'tg' ? { kind: 'tg', name: '目標', ratio: '目標に対する比率（達成率）' } : cb === 'bg' ? { kind: 'bg', name: '予算', ratio: '予算に対する比率' } : /^\d{4}$/.test(cb) ? { kind: 'yr', name: cb + '年', ratio: cb + '年の同じ月に対する比率' } : { kind: 'py', name: '前年', ratio: '前年比' }; };
window.BASEINFO = BASEINFO;
const spanJ = (ms) => {
  if (!ms.length) return '—';
  const a = ms[0], b = ms[ms.length - 1];
  if (a === b) return ymJ(a);
  return a.slice(0, 4) === b.slice(0, 4) ? `${+a.slice(0, 4)}年${+a.slice(5, 7)}〜${+b.slice(5, 7)}月` : `${ymJ(a)}〜${ymJ(b)}`;
};
window.spanJ = spanJ;
// 窓（グラフの横軸）：単月・1月から→その暦年、年度→その年度、期間指定→その期間
const windowOf = (p) => {
  let s, e;
  if (p.pm === 'fy') { s = fyStart(p.ym); e = ymAdd(s, 11); }
  else if (p.pm === 'rg') { s = p.ym0 <= p.ym ? p.ym0 : p.ym; e = p.ym; }
  else { s = p.ym.slice(0, 4) + '-01'; e = p.ym.slice(0, 4) + '-12'; }
  const out = []; for (let m = s; m <= e; m = ymAdd(m, 1)) out.push(m);
  return out;
};

const SERIES = {
  stay_dmp: ['延べ宿泊者数（DMP・松江市）', '人泊', 'DMP 観光数値概況「1-7 市区町村宿泊者数推移」（宿泊旅行統計）', '宿泊'],
  stay_dmp_jp: ['延べ宿泊者数 日本人（DMP）', '人泊', 'DMP 観光数値概況「1-7 市区町村宿泊者数推移」（宿泊旅行統計）', '宿泊'],
  stay_dmp_fg: ['延べ宿泊者数 外国人（DMP）', '人泊', 'DMP 観光数値概況「1-7 市区町村宿泊者数推移」（宿泊旅行統計）', '宿泊'],
  stay_svy: ['延べ宿泊者数（観光動態調査・市）', '人泊', '松江市観光動態調査（速報値・外部公開不可）', '宿泊'],
  pref_stay: ['島根県 延べ宿泊者数', '人泊', '観光庁 宿泊旅行統計（DMP D01・島根県）', '宿泊'],
  pref_stay_jp: ['島根県 延べ宿泊者数 日本人', '人泊', '観光庁 宿泊旅行統計（DMP D01・島根県）', '宿泊'],
  pref_stay_fg: ['島根県 延べ宿泊者数 外国人', '人泊', '観光庁 宿泊旅行統計（DMP D01・島根県）', '宿泊'],
  shinjiko: ['しんじ湖温泉 宿泊者数', '人', 'DMP 島根県 月別主要観光動向', '宿泊'],
  tamatsukuri: ['玉造温泉 宿泊者数', '人', 'DMP 島根県 月別主要観光動向', '宿泊'],
  onsen_mt: ['温泉地の宿泊者数（しんじ湖・玉造）', '人', 'DMP 島根県 月別主要観光動向', '宿泊'],
  visit_svy: ['観光入込客数', '人', '松江市観光動態調査（速報値・外部公開不可）', '入込'],
  matsue4: ['主要4施設 計', '人', 'DMP 島根県 月別主要観光動向（堀川・松江城・由志園・八重垣）', '入込'],
  matsuejo: ['松江城 登閣者数', '人', 'DMP 島根県 月別主要観光動向／観光動態調査', '入込'],
  horikawa: ['堀川遊覧船 乗船者数', '人', 'DMP 島根県 月別主要観光動向／観光動態調査', '入込'],
  yuushien: ['由志園 入園者数', '人', 'DMP 島根県 月別主要観光動向', '入込'],
  yaegaki: ['八重垣神社 参拝者数', '人', 'DMP 島根県 月別主要観光動向／観光動態調査', '入込'],
  shiomi: ['塩見縄手エリア 観光客数', '人', 'おでかけウォッチャー（外部公開不可）', '入込'],
  dom_visit: ['国内からの来訪者数', '人', 'デジタル観光統計オープンデータ（DMP D05）', '人流'],
  inb_visit: ['訪日外国人の来訪者数', '人', 'Azira インバウンド人流（DMP D09・傾向値）', '人流'],
  ga_pv: ['Webサイト PV', 'PV', 'GA4（水の都・データポータル）', 'Web'],
  ga_sessions: ['Webサイト セッション', 'セッション', 'GA4（水の都・データポータル）', 'Web'],
  ga_users: ['Webサイト ユーザー', '人', 'GA4（水の都・データポータル）', 'Web'],
  jnto: ['訪日外客数（全国）', '人', 'JNTO（DMP D12）', '全国'],
};
window.SERIES = SERIES;
const indexSeries = (rows) => { const m = new Map(); rows.forEach((r) => { if (!m.has(r.key)) m.set(r.key, new Map()); m.get(r.key).set(r.ym, +r.value); }); return m; };
const sumOf = (mp, ms) => { let t = 0; for (const m of ms) { const v = mp.get(m); if (v == null) return null; t += v; } return t; };
// ボット（中国の地域からのアクセス）を差し引く：セッション・ユーザー・PVから同数を引く推定
const BOT = () => dash.params().bot === 'on';
window.BOT = BOT;
const chinaByYm = (area) => { const m = new Map(); (area || []).forEach((r) => { if (r.kind === '中国') m.set(r.ym, (m.get(r.ym) || 0) + +r.sessions); }); return m; };
const botAdj = (ga, area) => {
  if (!BOT()) return ga;
  const ch = chinaByYm(area);
  return ga.map((r) => { const c = Math.min(ch.get(r.ym) || 0, +r.sessions - 1), s = +r.sessions, s2 = s - c;
    return { ...r, sessions: s2, users: Math.max(0, +r.users - c), new_users: Math.max(0, +r.new_users - c), pv: Math.max(0, +r.pv - c), engagement: r.engagement * s / s2, avg_sec: r.avg_sec * s / s2 }; });
};
const chAdj = (ch, area) => { if (!BOT()) return ch; const c = chinaByYm(area); return ch.map((r) => (r.channel === 'ダイレクト' ? { ...r, sessions: Math.max(0, +r.sessions - (c.get(r.ym) || 0)) } : r)); };
// 比較の基準の値（目標は KPI の年度目標を、前年度までの月別の割合で按分）
const TGT = { stay_svy: ['stay', 1000], matsuejo: ['castle', 1000], ga_pv: ['pv', 10000] };
const mkCtx = (rows, kpi, plan, area) => {
  const p = PER(), idx = indexSeries(rows);
  if (BOT() && area) { const ch = chinaByYm(area); ['ga_sessions', 'ga_users', 'ga_pv'].forEach((k) => { const m = idx.get(k); if (m) m.forEach((v, ym) => m.set(ym, Math.max(0, v - (ch.get(ym) || 0)))); }); }
  const a = idx.get('shinjiko'), b = idx.get('tamatsukuri');
  if (a && b) { const m = new Map(); a.forEach((v, ym) => { if (b.has(ym)) m.set(ym, v + b.get(ym)); }); idx.set('onsen_mt', m); }
  const pl = new Map(); (plan || []).forEach((r) => pl.set(r.key + '|' + r.ym, +r.value));
  return { p, idx, kpi: kpi || [], pl };
};
const tgtMonth = (key, ym, c) => {
  const t = TGT[key]; if (!t) return null;
  const fy = +fyStart(ym).slice(0, 4), k = c.kpi.find((r) => r.id === t[0] && +r.fy === fy); if (!k || k.target == null) return null;
  const mp = c.idx.get(key) || new Map();
  for (const back of [1, 2, 3]) {
    const s = `${fy - back}-04`, ms = []; for (let m = s; m <= ymAdd(s, 11); m = ymAdd(m, 1)) ms.push(m);
    const tot = sumOf(mp, ms), v = mp.get(ymAdd(ym, -12 * back));
    if (tot && v != null) return Math.round(k.target * t[1] * (v / tot));
  }
  return null;
};
// 目標：月別の目標値（plan_monthly）が登録されていればそれを、無ければKPIの年度目標を按分
const baseOne = (key, ym, c, sh) => ((c.p.cb === 'tg' || c.p.cb === 'bg') ? (c.pl.get(key + '|' + ym) ?? tgtMonth(key, ym, c)) : (c.idx.get(key) || new Map()).get(ymAdd(ym, sh)) ?? null);
const baseSum = (key, ms, c, sh) => { let t = 0; for (const m of ms) { const v = baseOne(key, m, c, sh); if (v == null) return null; t += v; } return t; };
const baseLabel = (ms, c, sh) => (c.p.cb === 'tg' ? '目標' : c.p.cb === 'bg' ? '予算' : spanJ(ms.map((m) => ymAdd(m, sh))));

dash.calc('pc', {
  title: '選んだ期間の値と前年（全指標）',
  inputs: ['series', 'dmp_kpi2', 'plan_monthly', 'ga_area'],
  fn: (rows, kpi, plan, area) => {
    const c = mkCtx(rows, kpi, plan, area), p = c.p, idx = c.idx;
    return Object.entries(SERIES).map(([key, [label, unit, src, grp]]) => {
      const mp = idx.get(key) || new Map();
      const yms = [...mp.keys()].sort(), last = yms[yms.length - 1] || null;
      const ms = monthsTo(p.ym, p), sh = shiftOf(ms, p);
      const cur = sumOf(mp, ms), prev = baseSum(key, ms, c, sh);
      return { key, label, unit, src, grp, cur, prev, diff: cur != null && prev != null ? cur - prev : null, yoy: cur != null && prev ? cur / prev - 1 : null, ratio: cur != null && prev ? cur / prev : null,
        period: spanJ(ms), prev_period: p.cb === 'tg' && !TGT[key] ? '目標（KPIに無い指標）' : baseLabel(ms, c, sh), nodata: cur == null, last, last_label: last ? ymJ(last) : '—', n: ms.length };
    });
  },
});

dash.calc('ptr', {
  title: '月別の推移（選んだ年・年度・期間と前年）',
  inputs: ['series', 'dmp_kpi2', 'plan_monthly', 'ga_area'],
  fn: (rows, kpi, plan, area) => {
    const c = mkCtx(rows, kpi, plan, area), p = c.p, idx = c.idx, win = windowOf(p), sh = shiftOf(win, p);
    const selS = new Set(monthsTo(p.ym, p));
    const multiYear = win[0].slice(0, 4) !== win[win.length - 1].slice(0, 4) && p.pm === 'rg';
    const out = [];
    Object.keys(SERIES).forEach((key) => {
      const mp = idx.get(key) || new Map();
      win.forEach((ym, i) => out.push({ k: key + '|' + ym, key, ym, i, x: multiYear ? `${ym.slice(2, 4)}/${+ym.slice(5, 7)}` : `${+ym.slice(5, 7)}月`, cur: mp.get(ym) ?? null, prev: baseOne(key, ym, c, sh), sel: selS.has(ym) }));
    });
    return out;
  },
});

dash.calc('per_info', {
  title: '表示期間の説明',
  inputs: ['series'],
  fn: () => {
    const p = PER(), ms = monthsTo(p.ym, p), sh = shiftOf(ms, p);
    const mode = { m: '単月', cy: '1月からの累計', fy: '年度累計（4月〜）', rg: '期間指定' }[p.pm];
    const bi = BASEINFO();
    return [{ period: spanJ(ms), base: bi.kind === 'tg' ? '目標（KPIの年度目標を月別に按分）' : bi.kind === 'bg' ? '予算' : spanJ(ms.map((m) => ymAdd(m, sh))), mode, cb: bi.name, win: spanJ(windowOf(p)) }];
  },
});

// ===== KPI（DMPのKPIページをそのまま） =====
// KPI（年次）は年度だけで選ぶ。表示期間（月）とは連動させず、既定はR8（2026年度）
const KFY = () => +(dash.params().kfy || 2026);
window.KFY = KFY;
dash.calc('kpi_y', {
  title: 'KPI 選んだ年度の実績・目標・前年度',
  inputs: ['dmp_kpi2'],
  fn: (k) => {
    const fy = KFY(), ids = [...new Set(k.map((r) => r.id))];
    return ids.map((id) => {
      const r = k.find((x) => x.id === id && +x.fy === fy), b = k.find((x) => x.id === id && +x.fy === fy - 1), any = k.find((x) => x.id === id);
      const a = r ? r.actual : null, t = r ? r.target : null, pa = b ? b.actual : null;
      return { id, name: any.name, unit: any.unit, fy, target: t, actual: a, rate: a != null && t ? a / t : null, met: a != null && t != null ? a >= t : null, prelim: !!(r && r.prelim),
        prev_actual: pa, prev_target: b ? b.target : null, diff: a != null && pa != null ? a - pa : null, yoy: a != null && pa ? a / pa - 1 : null, has: !!r };
    });
  },
});
dash.calc('kpi_met', { title: 'KPI 達成した指標の数', inputs: ['kpi_y'], fn: (k) => [{ met: k.filter((r) => r.met === true).length, n: k.filter((r) => r.actual != null).length, fy: KFY() }] });
dash.calc('kpi_tbl', {
  title: 'KPI管理表（R4〜R8）',
  inputs: ['dmp_kpi2'],
  fn: (k) => {
    const ids = [...new Set(k.map((r) => r.id))];
    return ids.map((id) => {
      const any = k.find((x) => x.id === id), row = { id, name: any.name, unit: any.unit };
      [2022, 2023, 2024, 2025, 2026].forEach((y) => { const r = k.find((x) => x.id === id && +x.fy === y); row['t' + y] = r ? r.target : null; row['a' + y] = r ? r.actual : null; row['p' + y] = !!(r && r.prelim); });
      return row;
    });
  },
});

// ===== Web（GA4）：表示期間で集計 =====
const gaMonths = () => { const p = PER(), end = p.ym > GA_END ? GA_END : p.ym, ms = monthsTo(end, p), sh = shiftOf(ms, p); return { ms, pm: ms.map((m) => ymAdd(m, sh)) }; };
// Web の集客KPI（カード・月別グラフ・PV目標）は、今月の途中（前日まで）も含める。途中の月の比較は前年の同じ日付
const gaMonthsW = () => { const p = PER(), lim = GA_PART || GA_END, end = p.ym > lim ? lim : p.ym, ms = monthsTo(end, p), sh = shiftOf(ms, p); return { ms, pm: ms.map((m) => ymAdd(m, sh)), sh }; };
const KS = ['pv', 'sessions', 'users', 'new_users', 'engagement', 'avg_sec'];
dash.calc('web_per', {
  title: 'Web 表示期間の集客KPI',
  description: 'GA4の月次を表示期間で合計（エンゲージメント率・平均時間はセッションで重み付けした平均）。今月は前日までの途中経過（ga_mtd）を使い、比較は前年の同じ日付。',
  inputs: ['ga_monthly', 'ga_area', 'ga_mtd'],
  fn: (ga0, area, mtd) => {
    const ga = botAdj(ga0, area), t = mtdOf(mtd), { ms, pm, sh } = gaMonthsW();
    const pick = (m, i, side) => { if (t && ms[i] === GA_PART) return side === 'cur' ? t.cur : sh === -12 ? t.prev : null; return ga.find((x) => x.ym === m && !x.partial); };
    const agg = (list, side) => {
      const r = list.map((m, i) => pick(m, i, side)); if (!r.length || r.some((x) => !x)) return null;
      const s = (k) => r.reduce((tt, x) => tt + +x[k], 0), ss = s('sessions');
      return { pv: s('pv'), sessions: ss, users: s('users'), new_users: s('new_users'), engagement: r.reduce((tt, x) => tt + x.engagement * x.sessions, 0) / ss, avg_sec: r.reduce((tt, x) => tt + x.avg_sec * x.sessions, 0) / ss };
    };
    const a = agg(ms, 'cur') || {}, b = agg(pm, 'prev') || {};
    const inPart = GA_PART && ms.includes(GA_PART), nt = inPart ? `（${+GA_PART.slice(5, 7)}月は${partNote(t)}）` : '';
    const out = { period: spanJ(ms) + nt, prev_period: spanJ(pm) + (inPart ? '（同じ日付）' : ''), partial: !!inPart };
    KS.forEach((k) => { out[k] = a[k] ?? null; out[k + '_prev'] = b[k] ?? null; out[k + '_yoy'] = a[k] != null && b[k] ? a[k] / b[k] - 1 : null; });
    out.engagement_diff = a.engagement != null && b.engagement != null ? a.engagement - b.engagement : null;
    return [out];
  },
});
dash.calc('web_tr', {
  title: 'Web 月別の集客KPI（横軸の期間）',
  description: '横軸の期間の各月の値と比較の基準。今月は前日までの途中経過で、比較は前年の同じ日付（partial＝true）。',
  inputs: ['ga_monthly', 'ga_area', 'ga_mtd'],
  fn: (ga0, area, mtd) => {
    const ga = botAdj(ga0, area), t = mtdOf(mtd), p = PER(), win = windowOf(p), sh = shiftOf(win, p), sel = new Set(monthsTo(p.ym, p));
    return win.map((ym) => {
      const part = t && ym === GA_PART;
      const a = part ? t.cur : ga.find((r) => r.ym === ym && !r.partial), b = part ? (sh === -12 ? t.prev : null) : ga.find((r) => r.ym === ymAdd(ym, sh));
      const row = { ym, x: `${+ym.slice(5, 7)}月${part ? '*' : ''}`, sel: sel.has(ym), partial: !!part, note: part ? `${partNote(t)}・前年は同じ日付` : '' };
      KS.forEach((k) => { row[k] = a ? +a[k] : null; row[k + '_prev'] = b ? +b[k] : null; });
      return row;
    });
  },
});
dash.calc('web_ch', {
  title: 'Web チャネル別セッション（表示期間）',
  inputs: ['ga_channel', 'ga_area'],
  fn: (ch0, area) => {
    const ch = chAdj(ch0, area), { ms, pm } = gaMonths(), S = new Set(ms), P = new Set(pm);
    const names = [...new Set(ch.map((r) => r.channel))];
    const tot = ch.filter((r) => S.has(r.ym)).reduce((t, r) => t + +r.sessions, 0);
    return names.map((n) => {
      const c = ch.filter((r) => r.channel === n && S.has(r.ym)).reduce((t, r) => t + +r.sessions, 0), b = ch.filter((r) => r.channel === n && P.has(r.ym)).reduce((t, r) => t + +r.sessions, 0);
      return { channel: n, sessions: c, prev: b, yoy: b ? c / b - 1 : null, share: tot ? c / tot : null };
    }).filter((r) => r.sessions > 0 || r.prev > 0).sort((a, b) => b.sessions - a.sessions);
  },
});
dash.calc('web_ch_tr', {
  title: 'Web チャネル別セッション（月別）',
  inputs: ['ga_channel', 'ga_area'],
  fn: (ch0, area) => {
    const ch = chAdj(ch0, area), win = windowOf(PER()), names = [...new Set(ch.map((r) => r.channel))];
    return names.map((n) => { const row = { channel: n }; let t = 0; win.forEach((ym, i) => { const r = ym <= (GA_PART || GA_END) ? ch.find((x) => x.ym === ym && x.channel === n) : null; row['m' + i] = r ? +r.sessions : null; t += r ? +r.sessions : 0; }); row.total = t; return row; })
      .filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  },
});
dash.calc('web_area', {
  title: 'Web 居住地（都道府県）別セッション（表示期間）',
  inputs: ['ga_area'],
  fn: (area) => {
    const { ms, pm } = gaMonths(), S = new Set(ms), P = new Set(pm);
    const regs = [...new Set(area.filter((r) => r.kind === '国内').map((r) => r.region))];
    return regs.map((g) => {
      const a = area.filter((r) => r.region === g && S.has(r.ym)).reduce((t, r) => t + +r.sessions, 0), b = area.filter((r) => r.region === g && P.has(r.ym)).reduce((t, r) => t + +r.sessions, 0);
      return { region: g, cur: a, prev: b, yoy: b ? a / b - 1 : null };
    }).sort((x, y) => y.cur - x.cur).map((r, i) => ({ ...r, rank: i + 1 }));
  },
});
dash.calc('web_demo', {
  title: 'Web 年齢・性別（表示期間）',
  inputs: ['ga_demo'],
  fn: (demo) => {
    const { ms, pm } = gaMonths(), S = new Set(ms), P = new Set(pm);
    const ages = ['18-24歳', '25-34歳', '35-44歳', '45-54歳', '55-64歳', '65歳以上', '不明'];
    const s = (g, a, set) => demo.filter((r) => set.has(r.ym) && r.gender === g && r.age === a).reduce((t, r) => t + +r.sessions, 0);
    return ages.map((a) => ({ age: a, male: s('男性', a, S), female: s('女性', a, S), unknown: s('不明', a, S), male_prev: s('男性', a, P), female_prev: s('女性', a, P), unknown_prev: s('不明', a, P) }));
  },
});
dash.calc('pv_goal', {
  title: 'Web 年度PV目標の進捗',
  description: '表示期間の終わりの月を含む年度の4月から、その月までのPV（今月は前日まで）。目標はDMP KPI管理表のWEBサイトPV数（万回）。前年度は同じ時点まで。',
  inputs: ['series', 'dmp_kpi2', 'ga_mtd'],
  fn: (rows, kpi, mtd) => {
    const p = PER(), t = mtdOf(mtd), lim = GA_PART || GA_END, end = p.ym > lim ? lim : p.ym, s = fyStart(end), fy = +s.slice(0, 4);
    const ms = []; for (let m = s; m <= end; m = ymAdd(m, 1)) ms.push(m);
    const mp = indexSeries(rows.filter((r) => r.key === 'ga_pv')).get('ga_pv') || new Map();
    const done = ms.filter((m) => m !== GA_PART), part = t && ms.includes(GA_PART);
    let pv = sumOf(mp, done), prev = sumOf(mp, done.map((m) => ymAdd(m, -12)));
    if (part) { pv = pv == null ? null : pv + +t.cur.pv; prev = prev == null || !t.prev ? null : prev + +t.prev.pv; }
    const k = kpi.find((r) => r.id === 'pv' && +r.fy === fy);
    return [{ fy, period: spanJ(ms) + (part ? `（${+GA_PART.slice(5, 7)}月は${partNote(t)}）` : ''), pv, prev, yoy: pv != null && prev ? pv / prev - 1 : null, target: k ? k.target : null, rate: pv != null && k ? pv / (k.target * 10000) : null }];
  },
});

dash.calc('web_area_tr', {
  title: 'Web 居住地別セッション（月別）',
  inputs: ['ga_area'],
  fn: (area) => {
    const p = PER(), win = windowOf(p), { ms, pm } = gaMonths(), S = new Set(ms), P = new Set(pm);
    const name = (r) => (r.kind === '国内' ? r.region : r.kind === '中国' ? '中国の地域（ボット疑い）' : r.kind === '海外' ? '海外（中国以外）' : '不明');
    const m = new Map();
    area.filter((r) => !(BOT() && r.kind === '中国')).forEach((r) => { const n = name(r); if (!m.has(n)) m.set(n, new Map()); const g = m.get(n); g.set(r.ym, (g.get(r.ym) || 0) + +r.sessions); });
    const out = [...m.entries()].map(([n, g]) => {
      const row = { region: n, kind: n === '不明' ? '不明' : /^中国の地域/.test(n) ? '中国' : /^海外/.test(n) ? '海外' : '国内' };
      win.forEach((ym, i) => { row['m' + i] = ym <= (GA_PART || GA_END) ? g.get(ym) ?? null : null; });
      row.total = [...S].reduce((t, ym) => t + (g.get(ym) || 0), 0); row.prev = [...P].reduce((t, ym) => t + (g.get(ym) || 0), 0);
      row.yoy = row.prev ? row.total / row.prev - 1 : null;
      return row;
    }).sort((a, b) => b.total - a.total);
    let k = 0; out.forEach((r) => { if (r.kind === '国内') r.rank = ++k; });
    return out;
  },
});
dash.calc('web_demo_tr', {
  title: 'Web 年齢・性別のセッション（月別）',
  inputs: ['ga_demo'],
  fn: (demo) => {
    const p = PER(), win = windowOf(p), { ms, pm } = gaMonths(), S = new Set(ms), P = new Set(pm);
    const ages = ['18-24歳', '25-34歳', '35-44歳', '45-54歳', '55-64歳', '65歳以上', '不明'];
    const keys = [];
    ['男性', '女性'].forEach((g) => { keys.push([g, null]); ages.forEach((a) => keys.push([g, a])); });
    keys.push(['不明', null]);
    const sum = (g, a, f) => demo.filter((r) => r.gender === g && (a == null || r.age === a) && f(r.ym)).reduce((t, r) => t + +r.sessions, 0);
    const all = demo.filter((r) => S.has(r.ym)).reduce((t, r) => t + +r.sessions, 0);
    return keys.map(([g, a]) => {
      const row = { key: g + '|' + (a || '計'), gender: g, age: a || (g === '不明' ? '性別・年齢 不明' : '計'), sub: a == null };
      win.forEach((ym, i) => { const v = sum(g, a, (x) => x === ym); row['m' + i] = ym <= (GA_PART || GA_END) && demo.some((r) => r.ym === ym) ? v : null; });
      row.total = sum(g, a, (x) => S.has(x)); row.prev = sum(g, a, (x) => P.has(x)); row.yoy = row.prev ? row.total / row.prev - 1 : null; row.share = all ? row.total / all : null;
      return row;
    }).filter((r) => !(r.gender !== '不明' && r.age === '不明' && r.total === 0 && r.prev === 0));
  },
});

// ===== Web：ページ別・検索クエリ（月次） =====
const pcat = (p) => {
  p = String(p || '');
  if (p === '/') return 'トップ';
  if (/^\/(course|machiaruki\/course)/.test(p)) return 'モデルコース';
  if (/^\/(kankou|shinjiko|matsuejo|onsen)/.test(p)) return '観光ガイド';
  if (/^\/omoshiro/.test(p)) return '特集';
  if (/^\/gourmet/.test(p)) return 'グルメ';
  if (/^\/(event|news)/.test(p)) return 'イベント・ニュース';
  if (/^\/(information|access)/.test(p)) return '交通・案内';
  if (/^\/shukuhaku/.test(p)) return '宿泊';
  return 'その他';
};
const monthly = (list, keyOf, val, top) => {
  const p = PER(), win = windowOf(p), { ms, pm } = gaMonths(), S = new Set(ms), P = new Set(pm);
  const m = new Map();
  list.forEach((r) => { const k = keyOf(r); if (!m.has(k)) m.set(k, { g: new Map(), cur: 0, prev: 0, rows: [] }); const o = m.get(k); const v = +val(r) || 0; o.g.set(r.ym, (o.g.get(r.ym) || 0) + v); if (S.has(r.ym)) { o.cur += v; o.rows.push(r); } if (P.has(r.ym)) o.prev += v; });
  const out = [...m.entries()].map(([k, o]) => { const row = { name: k, total: o.cur, prev: o.prev, yoy: o.prev ? o.cur / o.prev - 1 : null, _rows: o.rows }; win.forEach((ym, i) => { row['m' + i] = ym <= (GA_PART || GA_END) ? o.g.get(ym) ?? null : null; }); return row; })
    .filter((r) => r.total > 0 || r.prev > 0).sort((a, b) => b.total - a.total);
  return top ? out.slice(0, top) : out;
};
const PTOP = () => +(dash.params().ptop || 20);
dash.calc('page_cat_tr', {
  title: 'Web ページ分類別セッション（月次）',
  inputs: ['ga_pages_m'],
  fn: (pg) => monthly(pg, (r) => pcat(r.page), (r) => r.sessions).map(({ _rows, ...r }) => ({ ...r, category: r.name })),
});
dash.calc('page_top_tr', {
  title: 'Web ページ別セッション 上位（月次）',
  inputs: ['ga_pages_m'],
  fn: (pg) => monthly(pg, (r) => r.page, (r) => r.sessions, PTOP()).map(({ _rows, ...r }, i) => ({ ...r, rank: i + 1, page: r.name, category: pcat(r.name), pv: _rows.reduce((t, x) => t + (+x.pv || 0), 0) })),
});
dash.calc('query_top_tr', {
  title: 'Web 検索クエリ 上位（月次）',
  inputs: ['ga_queries_m'],
  fn: (q) => monthly(q, (r) => r.query, (r) => r.clicks, PTOP()).map(({ _rows, ...r }, i) => {
    const imp = _rows.reduce((t, x) => t + (+x.impressions || 0), 0), pos = imp ? _rows.reduce((t, x) => t + (+x.position || 0) * (+x.impressions || 0), 0) / imp : null;
    return { ...r, rank: i + 1, query: r.name, impressions: imp, ctr: imp ? r.total / imp : null, position: pos };
  }),
});

// ===== 広告施策（実データ：進捗共有レポート） =====
const TODAY = '2026-11-30';
const ACAMP = () => dash.params().acamp || 'C4';
window.ACAMP = ACAMP;
dash.calc('ad_camp', {
  title: '広告施策ごとの成果',
  inputs: ['ad_campaigns', 'ad_weekly'],
  fn: (cs, wk) => {
    const grp = new Map();
    cs.forEach((c) => { const s = wk.filter((w) => w.id === c.id).reduce((t, w) => t + +w.clicks, 0); grp.set(c.kpi_group, (grp.get(c.kpi_group) || 0) + s); });
    return cs.map((c) => {
      const w = wk.filter((x) => x.id === c.id), imp = w.reduce((t, x) => t + +x.impressions, 0), clk = w.reduce((t, x) => t + +x.clicks, 0);
      const last = w.length ? w[w.length - 1].end : null, g = grp.get(c.kpi_group) || 0;
      return { id: c.id, theme: c.theme, theme_name: c.theme_name, name: c.name, platform: c.platform, budget: +c.budget, start: c.start, end: c.end, areas: c.areas, age: c.age, url: c.url, onsite: !!c.onsite,
        impressions: w.length ? imp : null, clicks: w.length ? clk : null, ctr: imp ? clk / imp : null, cpc_budget: clk ? c.budget / clk : null, last_report: last, weeks: w.length,
        status: c.start > TODAY ? '予定' : c.end < TODAY ? '終了' : '配信中', kpi_group: c.kpi_group, kpi_target: +c.kpi_target, group_clicks: g, kpi_rate: c.kpi_target ? g / c.kpi_target : null };
    });
  },
});
dash.calc('ad_week', {
  title: '選んだ広告施策の週次成果',
  inputs: ['ad_weekly'],
  fn: (wk) => wk.filter((w) => w.id === ACAMP()).sort((a, b) => a.i - b.i),
});
dash.calc('ad_vs_ga', {
  title: '広告クリックとGA4の広告流入（月別）',
  inputs: ['ad_campaigns', 'ad_weekly', 'ga_channel'],
  fn: (cs, wk, ch) => {
    const on = new Set(cs.filter((c) => c.onsite).map((c) => c.id));
    return ['2026-08', '2026-09', '2026-10', '2026-11'].map((ym) => ({ ym, ad_clicks_onsite: wk.filter((w) => on.has(w.id) && w.ym === ym).reduce((t, w) => t + +w.clicks, 0), ad_clicks_all: wk.filter((w) => w.ym === ym).reduce((t, w) => t + +w.clicks, 0),
      ga_paid: ch.filter((r) => r.ym === ym && (r.channel === 'SNS広告' || r.channel === 'ディスプレイ広告')).reduce((t, r) => t + +r.sessions, 0), partial: ym > GA_END }));
  },
});

dash.calc('ad_link', {
  title: '選んだ広告施策の配信エリアからのWebセッション（月別）',
  inputs: ['ad_campaigns', 'ga_area'],
  fn: (cs, area) => {
    const c = cs.find((x) => x.id === ACAMP()); if (!c) return [];
    const T = new Set(c.areas.split(',').map((x) => (x === '松江市' ? '島根県' : x)));
    const s0 = ymAdd(c.start.slice(0, 7), -3), e0 = ymAdd(c.end.slice(0, 7), 1), e = e0 > GA_END ? GA_END : e0;
    const sum = (ym, inT) => area.filter((r) => r.ym === ym && r.kind === '国内' && T.has(r.region) === inT).reduce((t, r) => t + +r.sessions, 0);
    const out = [];
    for (let ym = s0; ym <= e; ym = ymAdd(ym, 1)) {
      const a = sum(ym, true), b = sum(ymAdd(ym, -12), true), oa = sum(ym, false), ob = sum(ymAdd(ym, -12), false);
      out.push({ ym, x: `${+ym.slice(5, 7)}月`, cur: a, prev: b, yoy: b ? a / b - 1 : null, others_yoy: ob ? oa / ob - 1 : null, lift: b && ob ? a / b - oa / ob : null, in_period: ym >= c.start.slice(0, 7) && ym <= c.end.slice(0, 7) });
    }
    return out;
  },
});

// ===== 広告効果：ターゲット地域（複数選択） =====
const APREFS = () => { const a = dash.params().aprefs; return Array.isArray(a) && a.length ? a : ['岡山県', '広島県']; };
window.APREFS = APREFS;
// ② ターゲット地域：このカード専用の期間（日付 ad0〜ad1）。GA4の日別×地域（ga_area_daily）があれば日単位、無ければ月別で集計
const ADR = () => { const p = dash.params(); let a = p.ad0 || '2026-08-01', b = p.ad1 || '2026-10-31'; if (a > b) [a, b] = [b, a]; return { d0: a, d1: b }; };
window.ADR = ADR;
const dAdd = (s, n) => { const t = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) + n * 86400000); return t.toISOString().slice(0, 10); };
window.dAdd = dAdd;
const adDays = () => { const { d0, d1 } = ADR(), out = []; for (let d = d0; d <= d1 && out.length < 1100; d = dAdd(d, 1)) out.push(d); return out; };
const adGran = (daily) => { const { d0, d1 } = ADR(); return (daily || []).some((r) => r.date >= d0 && r.date <= d1) ? 'day' : 'month'; };
const adMonths = () => { const { d0, d1 } = ADR(), out = []; for (let m = d0.slice(0, 7); m <= d1.slice(0, 7) && m <= GA_END; m = ymAdd(m, 1)) out.push(m); return out; };
dash.calc('ads_area', {
  title: 'ターゲット地域からのセッション（選んだ期間・日別または月別）',
  inputs: ['ga_area', 'ga_area_daily'],
  fn: (area, daily) => {
    const T = new Set(APREFS()), { d0, d1 } = ADR();
    if (adGran(daily) === 'day') {
      const m = new Map(); daily.forEach((r) => { if (r.kind && r.kind !== '国内') return; const k = r.date + '|' + (T.has(r.region) ? 1 : 0); m.set(k, (m.get(k) || 0) + +r.sessions); });
      const g = (d, t) => m.get(d + '|' + t) ?? null, days = adDays();
      const rows = days.map((d) => { const c = g(d, 1), b = g(dAdd(d, -364), 1), oc = g(d, 0), ob = g(dAdd(d, -364), 0); return { key: d, gran: 'day', x: d, cur: c, prev: b, oc, ob }; });
      const roll = (i, f) => { const w = rows.slice(Math.max(0, i - 6), i + 1).map((r) => r[f]); return w.some((v) => v == null) ? null : w.reduce((t, v) => t + v, 0) / w.length; };
      return rows.map((r, i) => { const c7 = roll(i, 'cur'), b7 = roll(i, 'prev'), o7 = roll(i, 'oc'), q7 = roll(i, 'ob');
        return { ...r, cur7: c7, prev7: b7, yoy: c7 != null && b7 ? c7 / b7 - 1 : null, others_yoy: o7 != null && q7 ? o7 / q7 - 1 : null, lift: c7 != null && b7 && o7 != null && q7 ? c7 / b7 - o7 / q7 : null }; });
    }
    const sum = (ym, inT) => area.filter((r) => r.ym === ym && r.kind === '国内' && T.has(r.region) === inT).reduce((t, r) => t + +r.sessions, 0);
    return adMonths().map((ym) => { const c = sum(ym, true), b = sum(ymAdd(ym, -12), true), oc = sum(ym, false), ob = sum(ymAdd(ym, -12), false);
      return { key: ym, gran: 'month', x: `${ym.slice(2, 4)}/${+ym.slice(5, 7)}`, part: d0.slice(0, 7) === ym && d0.slice(8) !== '01' || d1.slice(0, 7) === ym && dAdd(d1, 1).slice(0, 7) === ym, cur: c, prev: b, yoy: b ? c / b - 1 : null, others_yoy: ob ? oc / ob - 1 : null, lift: b && ob ? c / b - oc / ob : null }; });
  },
});
dash.calc('ads_pref', {
  title: 'ターゲット地域ごとのセッション（選んだ期間）',
  inputs: ['ga_area', 'ga_area_daily'],
  fn: (area, daily) => {
    const T = APREFS(), day = adGran(daily) === 'day';
    const S = new Set(day ? adDays() : adMonths()), P = new Set(day ? adDays().map((d) => dAdd(d, -364)) : adMonths().map((m) => ymAdd(m, -12)));
    const src = day ? daily.filter((r) => !r.kind || r.kind === '国内').map((r) => ({ ...r, ym: r.date, kind: '国内' })) : area;
    const s = (f, set) => src.filter((r) => r.kind === '国内' && set.has(r.ym) && f(r.region)).reduce((t, r) => t + +r.sessions, 0);
    const oc = s((g) => !T.includes(g), S), ob = s((g) => !T.includes(g), P), oy = ob ? oc / ob - 1 : null;
    const rows = T.map((g) => { const c = s((x) => x === g, S), b = s((x) => x === g, P), y = b ? c / b - 1 : null; return { region: g, cur: c, prev: b, yoy: y, lift: y != null && oy != null ? y - oy : null }; });
    const tc = rows.reduce((t, r) => t + r.cur, 0), tb = rows.reduce((t, r) => t + r.prev, 0), ty = tb ? tc / tb - 1 : null;
    rows.push({ region: 'ターゲット 計', cur: tc, prev: tb, yoy: ty, lift: ty != null && oy != null ? ty - oy : null, total: true });
    rows.push({ region: 'ターゲット以外の国内', cur: oc, prev: ob, yoy: oy, lift: null, total: true });
    return rows;
  },
});

dash.calc('web_china', {
  title: '中国の地域からのアクセス（月別）',
  inputs: ['ga_area', 'ga_monthly'],
  fn: (area, ga) => ga.map((g) => {
    const c = area.filter((r) => r.ym === g.ym && r.kind === '中国').reduce((t, r) => t + +r.sessions, 0);
    return { ym: g.ym, china: c, sessions: g.sessions, share: g.sessions ? c / g.sessions : null };
  }),
});

dash.calc('page_cat', {
  title: 'ページ分類別セッション（上位40ページ）',
  inputs: ['ga_pages'],
  fn: (pages) => {
    const cats = [...new Set(pages.map((p) => p.category))];
    return cats.map((c) => {
      const p = pages.filter((x) => x.category === c);
      const a = p.reduce((t, x) => t + +x.s2024, 0), b = p.reduce((t, x) => t + +x.s2025, 0);
      return { category: c, s2024: a, s2025: b, yoy: a ? b / a - 1 : null, n: p.length };
    }).sort((x, y) => y.s2025 - x.s2025);
  },
});

dash.calc('ads_real', {
  title: '広告経由のセッション（月別・実データ）',
  inputs: ['ga_channel'],
  fn: (ch) => {
    const yms = [...new Set(ch.map((r) => r.ym))].sort().filter((y) => y >= '2026-01' && y <= GA_END);
    return yms.map((ym) => {
      const r = ch.filter((x) => x.ym === ym);
      const g = (n) => r.filter((x) => x.channel === n).reduce((t, x) => t + +x.sessions, 0);
      return { ym, sns: g('SNS広告'), display: g('ディスプレイ広告'), other: g('検索広告') + g('その他広告'), total: r.filter((x) => x.paid).reduce((t, x) => t + +x.sessions, 0) };
    });
  },
});

// ===== 他地域・全国比較：表示期間から年・月範囲を決める（松江市のデータがある月まで） =====
const BP = () => {
  const p = PER(), end = p.ym, y = +end.slice(0, 4), m = +end.slice(5, 7);
  let m1 = m;
  if (p.pm === 'cy') m1 = 1; else if (p.pm === 'fy') m1 = m >= 4 ? 4 : 1; else if (p.pm === 'rg') m1 = p.ym0.slice(0, 4) === end.slice(0, 4) && p.ym0 <= end ? +p.ym0.slice(5, 7) : 1;
  return { cy: y, by: /^\d{4}$/.test(p.cb) && +p.cb < y ? +p.cb : y - 1, m1, m2: m };
};
window.BP = BP;
const benchRange = () => { const b = BP(); return [b.m1, b.m2]; };
window.benchRange = benchRange;
dash.calc('bench2', {
  title: '期間比較：増減率と順位',
  inputs: ['stays'],
  fn: (stays) => {
    const p = dash.params(), seg = p.seg2 || '合計', by = BP().by, cy = BP().cy, [m1, m2] = benchRange();
    const idx = new Map(), kinds = new Map();
    stays.forEach((r) => { if (r.segment === seg) { idx.set(`${r.region}|${r.year}|${r.month}`, +r.value); kinds.set(r.region, r.kind); } });
    const sum = (reg, y) => { let t = 0; for (let m = m1; m <= m2; m++) { const v = idx.get(`${reg}|${y}|${m}`); if (v == null) return null; t += v; } return t; };
    const rows = [];
    kinds.forEach((kind, reg) => { const b = sum(reg, by), c = sum(reg, cy); rows.push({ region: reg, kind, base: b, cur: c, diff: b != null && c != null ? c - b : null, rate: b && c != null ? c / b - 1 : null }); });
    const mb = sum('松江市', by), mc = sum('松江市', cy), sb = sum('島根県', by), sc = sum('島根県', cy);
    const rb = mb != null && sb != null ? sb - mb : null, rc = mc != null && sc != null ? sc - mc : null;
    rows.push({ region: '島根県（松江市以外）', kind: '県内', base: rb, cur: rc, diff: rb != null && rc != null ? rc - rb : null, rate: rb && rc != null ? rc / rb - 1 : null });
    const prefs = rows.filter((r) => r.kind === '都道府県' && r.rate != null).sort((a, b) => b.rate - a.rate);
    prefs.forEach((r, i) => { r.rank = i + 1; });
    rows.forEach((r) => { if (r.rank == null) r.rank = r.rate != null && r.kind !== '全国' ? prefs.filter((x) => x.rate > r.rate).length + 1 : null; });
    return rows;
  },
});

dash.calc('bench2_monthly', {
  title: '月別の延べ宿泊者数と増減率（比較）',
  inputs: ['stays'],
  fn: (stays) => {
    const p = dash.params(), seg = p.seg2 || '合計', by = BP().by, cy = BP().cy;
    const want = new Set(['松江市', '島根県', '全国', ...(p.cmp || [])]);
    const idx = new Map();
    stays.forEach((r) => { if (r.segment === seg && want.has(r.region)) idx.set(`${r.region}|${r.year}|${r.month}`, +r.value); });
    const out = [];
    want.forEach((reg) => { for (let m = 1; m <= 12; m++) { const a = idx.get(`${reg}|${by}|${m}`) ?? null, b = idx.get(`${reg}|${cy}|${m}`) ?? null; out.push({ region: reg, month: m, key: `${reg}|${m}`, base: a, cur: b, rate: a && b != null ? b / a - 1 : null }); } });
    return out;
  },
});

dash.calc('share2', {
  title: '島根県に占める松江市のシェア',
  inputs: ['stays'],
  fn: (stays) => {
    const p = dash.params(), seg = p.seg2 || '合計', [m1, m2] = benchRange();
    const s = (reg, y) => { let t = 0; for (let m = m1; m <= m2; m++) { const r = stays.find((x) => x.region === reg && x.segment === seg && +x.year === y && +x.month === m); if (!r) return null; t += +r.value; } return t; };
    return [BP().by, BP().cy].map((y) => { const a = s('松江市', y), b = s('島根県', y); return { period: `${y}年${m1 === m2 ? m1 + '月' : m1 + '〜' + m2 + '月'}`, share: a != null && b ? a / b : null }; });
  },
});

// ===== 施策ごとの効果の道筋（計測設計） =====
dash.calc('ad_plan', {
  title: '選んだ広告施策の効果の道筋',
  inputs: ['ad_logic', 'ad_types', 'ad_todo'],
  fn: (lg, ty, td) => {
    const s = lg.filter((x) => x.id === ACAMP()).sort((a, b) => a.i - b.i); if (!s.length) return [];
    const t = ty.find((x) => x.type === s[0].type) || {}, todo = td.filter((x) => x.id === ACAMP()).map((x) => x.text).join('\n');
    return s.map((x) => ({ ...x, type_name: t.name, type_desc: t.desc, todo }));
  },
});
dash.calc('ad_plans', {
  title: '全施策の型と最終着地の接続状況',
  inputs: ['ad_logic', 'ad_types', 'ad_campaigns', 'ad_todo'],
  fn: (lg, ty, cs, td) => [...new Set(lg.map((x) => x.id))].map((id) => { const st = lg.filter((x) => x.id === id).sort((a, b) => a.i - b.i), last = st[st.length - 1], t = ty.find((x) => x.type === last.type) || {}, c = cs.find((x) => x.id === id) || {};
    return { id, name: c.name || id, type: last.type, type_name: t.name, target: last.target, final_metric: last.metric, final_status: last.status, final_level: last.level, todo_n: td.filter((x) => x.id === id).length }; }),
});
dash.calc('ad_types_t', {
  title: '施策の型と計測のひな形',
  inputs: ['ad_types'],
  fn: (ty) => [...ty].sort((a, b) => a.order - b.order).map((t) => ({ type: t.type, name: t.name, desc: t.desc, steps: t.steps })),
});
dash.calc('ad_spot', {
  title: '選んだ施策のコース上・対照スポットの入込（配信月の前年同月比）',
  inputs: ['ad_spots', 'ad_campaigns', 'series'],
  fn: (sp, cs, sr) => {
    const r = { spots: sp.filter((x) => x.id === ACAMP()) }, c = cs.find((x) => x.id === ACAMP()); if (!c || !r.spots.length) return [];
    const ms = []; for (let m = c.start.slice(0, 7); m <= c.end.slice(0, 7); m = ymAdd(m, 1)) ms.push(m);
    const idx = indexSeries(sr);
    const out = r.spots.map((s) => {
      if (!s.series) return { ...s, cur: null, prev: null, yoy: null, months: '—', last: null };
      const mp = idx.get(s.series) || new Map(), ok = ms.filter((m) => mp.has(m) && mp.has(ymAdd(m, -12)));
      const yms = [...mp.keys()].sort(), last = yms[yms.length - 1] || null;
      if (!ok.length) return { ...s, cur: null, prev: null, yoy: null, months: '—', last, note: s.note || `配信月の値が未公表（最新 ${last ? ymJ(last) : '—'}）` };
      const a = ok.reduce((t, m) => t + mp.get(m), 0), b = ok.reduce((t, m) => t + mp.get(ymAdd(m, -12)), 0);
      return { ...s, cur: a, prev: b, yoy: b ? a / b - 1 : null, months: spanJ(ok), last };
    });
    const avg = (role) => { const v = out.filter((x) => x.role === role && x.yoy != null).map((x) => x.yoy); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
    const ca = avg('course'), cb = avg('control');
    out.push({ name: 'コース上の平均 − 対照', role: 'gap', yoy: ca != null && cb != null ? ca - cb : null, cur: null, prev: null, months: spanJ(ms), total: true });
    return out;
  },
});

// ===== イベント系列 × 人流（おでかけウォッチャー）：選んだ施策に紐づくイベントだけ =====
const evOf = (out) => { const o = (out || []).find((r) => r.id === ACAMP()); return o && o.kind === 'event' ? o.event : null; };
dash.calc('ad_out', {
  title: '選んだ広告施策の成果の種類',
  inputs: ['ad_outcome', 'event_sum'],
  fn: (out, s) => { const o = out.find((r) => r.id === ACAMP()); if (!o) return [{ id: ACAMP(), kind: null, has_data: false }]; return [{ ...o, has_data: o.kind === 'event' ? s.some((r) => r.event === o.event) : true, rate: o.clicks ? o.sessions / o.clicks : null }]; },
});
dash.calc('ev_day', {
  title: 'イベント開催日ごとの来訪者（2025年と2026年）',
  inputs: ['event_days', 'ad_outcome'],
  fn: (d0, out) => {
    const ev = evOf(out), d = d0.filter((r) => r.event === ev);
    const g = (y, i) => d.find((r) => +r.year === y && +r.i === i) || {};
    return [...new Set(d.map((r) => +r.i))].sort((a, b) => a - b).map((i) => {
      const a = g(2025, i), b = g(2026, i);
      return { i, label: a.label || b.label, date25: a.date, date26: b.date, night25: a.night ?? null, night26: b.night ?? null, yoy: a.night && b.night != null ? b.night / a.night - 1 : null,
        total25: a.total ?? null, total26: b.total ?? null, sun25: a.sunshine ?? null, sun26: b.sunshine ?? null, rain25: a.rain ?? null, stay25: a.stay_min ?? null, stay26: b.stay_min ?? null };
    });
  },
});
dash.calc('ev_fit', {
  title: '日照時間と18〜21時の来訪者数の関係',
  inputs: ['event_days', 'ad_outcome'],
  fn: (d0, out) => {
    const d = d0.filter((r) => r.event === evOf(out)), p = d.filter((r) => r.sunshine != null && r.night != null), n = p.length;
    if (n < 3) return [];
    const mx = d3.mean(p, (r) => +r.sunshine), my = d3.mean(p, (r) => +r.night);
    let sxy = 0, sxx = 0, syy = 0; p.forEach((r) => { sxy += (r.sunshine - mx) * (r.night - my); sxx += (r.sunshine - mx) ** 2; syy += (r.night - my) ** 2; });
    const b = sxy / sxx, a = my - b * mx;
    return [{ a, b, r2: (sxy * sxy) / (sxx * syy), n }];
  },
});
dash.calc('ev_tot', {
  title: 'イベント期間の合計（2025年と2026年・天候補正後）',
  inputs: ['event_sum', 'ad_outcome'],
  fn: (s0, out) => s0.filter((r) => r.event === evOf(out)).map((r) => ({ ...r, diff: r.y2025 != null && r.y2026 != null ? r.y2026 - r.y2025 : null, yoy: r.y2025 && r.y2026 != null ? r.y2026 / r.y2025 - 1 : null, adj_yoy: r.y2025 && r.adj2026 != null ? r.adj2026 / r.y2025 - 1 : null })).sort((a, b) => (a.kind > b.kind ? 1 : a.kind < b.kind ? -1 : a.order - b.order)),
});

// ===== Web：今月の途中経過（前日まで）と前年同期 =====
dash.calc('web_mtd', {
  title: 'Web 今月の途中経過（前日まで）',
  inputs: ['ga_mtd'],
  fn: (m) => {
    const a = m.find((r) => r.period === 'cur'), b = m.find((r) => r.period === 'prev');
    if (!a) return [];
    const out = { start: a.start, end: a.end, pstart: b ? b.start : null, pend: b ? b.end : null };
    ['pv', 'sessions', 'users', 'new_users', 'engagement', 'avg_sec'].forEach((k) => { out[k] = a[k] ?? null; out[k + '_prev'] = b ? b[k] ?? null : null; out[k + '_yoy'] = out[k] != null && out[k + '_prev'] ? out[k] / out[k + '_prev'] - 1 : null; });
    out.engagement_diff = out.engagement != null && out.engagement_prev != null ? out.engagement - out.engagement_prev : null;
    return [out];
  },
});

// ===== 先行き：DMP 需要予測（島根県全体） =====
const ymN = (v) => String(v || '').slice(0, 7), dN = (v) => String(v || '').slice(0, 10);
dash.calc('fc_m', {
  title: '需要予測 島根県全体（月別）',
  description: 'DMP需要予測の今回予測値・前年実績・観光予報予測値（人泊）。yoy＝今回予測÷前年実績−1。',
  inputs: ['pref_fc_m'],
  fn: (m) => m.map((r) => ({ ym: ymN(r.ym), forecast: +r.forecast, last_year: +r.last_year, kankou: r.kankou_forecast == null ? null : +r.kankou_forecast, yoy: +r.last_year ? r.forecast / r.last_year - 1 : null })).sort((a, b) => a.ym.localeCompare(b.ym)),
});
dash.calc('fc_tot', {
  title: '需要予測 12か月合計',
  inputs: ['fc_m'],
  fn: (m) => { if (!m.length) return []; const f = m.reduce((t, r) => t + r.forecast, 0), l = m.reduce((t, r) => t + r.last_year, 0); return [{ from: m[0].ym, to: m[m.length - 1].ym, forecast: f, last_year: l, diff: f - l, yoy: l ? f / l - 1 : null }]; },
});
dash.calc('fc_w', {
  title: '需要予測 島根県全体（週別）',
  inputs: ['pref_fc_w'],
  fn: (w) => w.map((r) => ({ week: dN(r.week), days: +r.days, forecast: +r.forecast, last_year: +r.last_year, kankou: r.kankou_forecast == null ? null : +r.kankou_forecast })).filter((r) => r.days === 7).sort((a, b) => a.week.localeCompare(b.week)),
});
dash.calc('fc_attr', {
  title: '需要予測 予約属性（予測月別の構成比）',
  description: '予測時点の将来予約の構成比（「不明」を除く）。列 m2026_12 などが予測月。',
  inputs: ['pref_fc_attr'],
  fn: (a) => a.map((r) => ({ ...r, dim_order: +r.dim_order, order: +r.order })).sort((x, y) => x.dim_order - y.dim_order || x.order - y.order),
});

// チャネル・地域・年齢などの内訳は、終わった月まで（今月の内訳は月が終わってから）
dash.calc('ga_done', {
  title: 'Web 内訳の集計期間',
  inputs: ['ga_monthly'],
  fn: () => { const p = PER(), { ms } = gaMonths(), cut = GA_PART && p.ym >= GA_PART; return [{ period: spanJ(ms) + (cut ? `（${+GA_PART.slice(5, 7)}月の内訳は月が終わってから）` : '') }]; },
});
