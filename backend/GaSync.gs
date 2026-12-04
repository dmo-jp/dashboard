/**
 * GA4・Search Console → スプレッドシート 毎日の自動取り込み（Google Apps Script）
 *
 * Code.gs と同じ Apps Script プロジェクトに、別ファイルとして追加します。
 * データポータル（Looker Studio）と同じ GA4 プロパティから、Google の API で直接取ります。
 * データは前日まで（当日分は途中で少なく見えるため入れない）。
 *
 * 準備（1回だけ）
 *  1. 左の「サービス ＋」→「Google Analytics Data API」を追加（ID は AnalyticsData のまま）
 *  2. プロジェクトの設定 → スクリプト プロパティ
 *       GA4_PROPERTY : GA4 のプロパティID（数字だけ。松江観光協会は 364732260）
 *       SC_SITE      : （任意）Search Console のプロパティ。例 https://www.kankou-matsue.jp/ または sc-domain:kankou-matsue.jp
 *  3. 関数 backfillGa を1回実行（2023年4月から全部入れ直す。数分かかります）
 *  4. 関数 installDailyTrigger を1回実行（毎朝6時台に syncGa が自動で動く）
 *
 * このスクリプトを動かす Google アカウントに、GA4 プロパティの閲覧権限（と Search Console の権限）が必要です。
 */

const GA_FROM = '2023-04';        // 月次の始まり
const GA_DAILY_FROM = '2025-01-01'; // 日別×地域の始まり（前年同日と比べるため2025年から）
const PAGE_TOP = 200;             // ページ別：月ごとの上位
const QUERY_TOP = 200;            // 検索クエリ：月ごとの上位
const TZ = 'Asia/Tokyo';

// ---------- 入口 ----------
// 毎日：前月と当月（前日まで）を入れ直し、日別×地域は直近10日を入れ直す（GA4は数日あとまで値が動くため）
function syncGa() {
  const y = yesterday_();
  const prevMonth = ymAdd_(y.slice(0, 7), -1);
  runSync_(prevMonth, y, dAdd_(y, -9));
}
// 最初の1回：全期間を入れ直す
function backfillGa() {
  runSync_(GA_FROM, yesterday_(), GA_DAILY_FROM);
}
function installDailyTrigger() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'syncGa').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncGa').timeBased().everyDays(1).atHour(6).inTimezone(TZ).create();
}

function runSync_(fromYm, endDate, dailyFrom) {
  const prop = PropertiesService.getScriptProperties().getProperty('GA4_PROPERTY');
  if (!prop) throw new Error('スクリプト プロパティ GA4_PROPERTY（GA4のプロパティID）を入れてください');
  const P = 'properties/' + String(prop).replace(/\D/g, '');
  const start = fromYm + '-01';
  const months = []; for (let m = fromYm; m <= endDate.slice(0, 7); m = ymAdd_(m, 1)) months.push(m);
  const M = new Set(months);
  const lastYm = endDate.slice(0, 7), partial = dAdd_(endDate, 1).slice(0, 7) === lastYm; // 月の途中まで
  const base = (ym) => ({ ym, year: +ym.slice(0, 4), month: +ym.slice(5, 7), fy: +ym.slice(5, 7) >= 4 ? +ym.slice(0, 4) : +ym.slice(0, 4) - 1 });

  // 1) サイト全体（月別）
  const tot = report_(P, start, endDate, ['yearMonth'], ['screenPageViews', 'sessions', 'totalUsers', 'newUsers', 'engagedSessions', 'averageSessionDuration']);
  const monthly = tot.map((r) => {
    const ym = ymOf_(r.yearMonth), s = +r.sessions;
    return Object.assign(base(ym), { partial: partial && ym === lastYm, pv: +r.screenPageViews, sessions: s, users: +r.totalUsers, new_users: +r.newUsers,
      engagement: s ? Math.round((+r.engagedSessions / s) * 10000) / 10000 : null, avg_sec: Math.round(+r.averageSessionDuration) }); // avg_sec＝データポータルの「平均セッション継続時間」と同じ
  });
  replaceRows_('ga_monthly', monthly, (r) => M.has(r.ym));
  const ser = [];
  monthly.filter((r) => !r.partial).forEach((r) => { [['ga_pv', r.pv], ['ga_sessions', r.sessions], ['ga_users', r.users]].forEach(([key, value]) => ser.push({ key, ym: r.ym, year: r.year, month: r.month, value })); });
  replaceRows_('series', ser, (r) => /^ga_/.test(r.key) && M.has(r.ym));

  // 2) チャネル
  const ch = report_(P, start, endDate, ['yearMonth', 'sessionDefaultChannelGroup'], ['sessions']).map((r) => {
    const en = r.sessionDefaultChannelGroup, c = CHANNEL_[en] || [en, /^Paid/.test(en)];
    return Object.assign(base(ymOf_(r.yearMonth)), { channel: c[0], channel_en: en, paid: c[1], sessions: +r.sessions });
  });
  replaceRows_('ga_channel', ch, (r) => M.has(r.ym));

  // 3) 地域（月別）
  const area = report_(P, start, endDate, ['yearMonth', 'country', 'region'], ['sessions']).map((r) => Object.assign(base(ymOf_(r.yearMonth)), placeOf_(r.country, r.region), { sessions: +r.sessions }));
  replaceRows_('ga_area', sumBy_(area, ['ym', 'kind', 'region'], 'sessions'), (r) => M.has(r.ym));

  // 4) 年齢・性別
  const demo = report_(P, start, endDate, ['yearMonth', 'userGender', 'userAgeBracket'], ['sessions']).map((r) => Object.assign(base(ymOf_(r.yearMonth)), {
    gender: { male: '男性', female: '女性' }[r.userGender] || '不明', age: AGE_[r.userAgeBracket] || '不明', sessions: +r.sessions }));
  replaceRows_('ga_demo', sumBy_(demo, ['ym', 'gender', 'age'], 'sessions'), (r) => M.has(r.ym));

  // 5) ページ別（月ごとの上位）
  const pg = report_(P, start, endDate, ['yearMonth', 'pagePath'], ['sessions', 'screenPageViews']).map((r) => Object.assign(base(ymOf_(r.yearMonth)), { page: r.pagePath, sessions: +r.sessions, pv: +r.screenPageViews }));
  replaceRows_('ga_pages_m', topPer_(pg, 'ym', 'sessions', PAGE_TOP), (r) => M.has(r.ym));

  // 6) 日別×地域（広告効果の②を日単位で見るため）
  const daily = report_(P, dailyFrom, endDate, ['date', 'country', 'region'], ['sessions']).map((r) => Object.assign({ date: r.date.slice(0, 4) + '-' + r.date.slice(4, 6) + '-' + r.date.slice(6, 8) }, placeOf_(r.country, r.region), { sessions: +r.sessions }));
  replaceRows_('ga_area_daily', sumBy_(daily.filter((r) => r.kind === '国内'), ['date', 'kind', 'region'], 'sessions'), (r) => String(r.date) >= dailyFrom); // 画面で使うのは国内だけ（データを軽くする）

  // 7) 検索クエリ（Search Console、任意）
  const site = PropertiesService.getScriptProperties().getProperty('SC_SITE');
  if (site) {
    const q = [];
    months.forEach((ym) => {
      const e = ym === lastYm ? endDate : dAdd_(ymAdd_(ym, 1) + '-01', -1);
      scQuery_(site, ym + '-01', e).forEach((r) => q.push(Object.assign(base(ym), { query: r.keys[0], clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: Math.round(r.position * 10) / 10 })));
    });
    replaceRows_('ga_queries_m', topPer_(q, 'ym', 'clicks', QUERY_TOP), (r) => M.has(r.ym));
  }

  // 8) 今月の途中経過（前日まで）と前年の同じ日付：Web解析 サマリの「今月の途中経過」と、表示期間の今月（途中）に使う
  const mStart = lastYm + '-01', pyS = (+mStart.slice(0, 4) - 1) + mStart.slice(4), pyE = (+endDate.slice(0, 4) - 1) + endDate.slice(4);
  const mt = (a, b) => { const r = report_(P, a, b, [], ['screenPageViews', 'sessions', 'totalUsers', 'newUsers', 'engagedSessions', 'averageSessionDuration'])[0] || {}, s2 = +r.sessions || 0;
    return { start: a, end: b, pv: +r.screenPageViews || 0, sessions: s2, users: +r.totalUsers || 0, new_users: +r.newUsers || 0, engagement: s2 ? Math.round((+r.engagedSessions / s2) * 10000) / 10000 : null, avg_sec: Math.round(+r.averageSessionDuration || 0) }; };
  replaceRows_('ga_mtd', [Object.assign({ period: 'cur' }, mt(mStart, endDate)), Object.assign({ period: 'prev' }, mt(pyS, pyE))], () => true);

  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  ['ga_monthly', 'ga_channel', 'ga_area', 'ga_demo', 'ga_pages_m', 'ga_area_daily', 'ga_mtd', 'series'].concat(site ? ['ga_queries_m'] : []).forEach((id) => touchMeta_(id, today));
  if (typeof clearCache === 'function') clearCache();
  console.log('GA同期 完了：' + fromYm + '〜' + endDate);
}

// ---------- GA4 Data API ----------
function report_(P, start, end, dims, mets) {
  const out = []; let offset = 0;
  for (;;) {
    const res = AnalyticsData.Properties.runReport({ dateRanges: [{ startDate: start, endDate: end }], dimensions: dims.map((name) => ({ name })), metrics: mets.map((name) => ({ name })), limit: 100000, offset, keepEmptyRows: false }, P);
    (res.rows || []).forEach((row) => { const o = {}; dims.forEach((d, i) => { o[d] = row.dimensionValues[i].value; }); mets.forEach((m, i) => { o[m] = row.metricValues[i].value; }); out.push(o); });
    offset += (res.rows || []).length;
    if (!res.rows || offset >= (res.rowCount || 0)) break;
  }
  return out;
}

// ---------- Search Console API ----------
function scQuery_(site, start, end) {
  const url = 'https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent(site) + '/searchAnalytics/query';
  const res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ startDate: start, endDate: end, dimensions: ['query'], rowLimit: QUERY_TOP }), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) { console.warn('Search Console：' + res.getContentText().slice(0, 300)); return []; }
  return JSON.parse(res.getContentText()).rows || [];
}

// ---------- シートの書き換え ----------
// 条件 drop に当たる行を消して rows を入れる。列はシートの1行目に合わせ、足りない列は右に足す
function replaceRows_(name, rows, drop) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  const v = sh.getDataRange().getValues();
  let head = v.length && v[0].some((x) => x !== '') ? v[0].map(String) : [];
  rows.forEach((r) => Object.keys(r).forEach((k) => { if (!head.includes(k)) head.push(k); }));
  const old = v.slice(head.length && v.length ? 1 : 0).filter((r) => r.some((x) => x !== '')).map((r) => { const o = {}; head.forEach((k, i) => { o[k] = r[i] instanceof Date ? Utilities.formatDate(r[i], TZ, k === 'ym' ? 'yyyy-MM' : 'yyyy-MM-dd') : r[i]; }); return o; });
  const keep = old.filter((o) => !drop(o));
  const all = keep.concat(rows);
  const sortKey = head.includes('date') ? 'date' : head.includes('ym') ? 'ym' : null;
  if (sortKey) all.sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey])) || (a.key ? String(a.key).localeCompare(String(b.key)) : 0));
  const out = [head].concat(all.map((o) => head.map((k) => (o[k] == null ? '' : o[k]))));
  sh.clearContents();
  sh.getRange(1, 1, out.length, head.length).setValues(out);
  // 日付や年月が勝手に日付型にならないよう、文字のまま
  ['ym', 'date', 'start', 'end', 'week'].forEach((k) => { const i = head.indexOf(k); if (i >= 0 && out.length > 1) sh.getRange(2, i + 1, out.length - 1, 1).setNumberFormat('@'); });
}
function touchMeta_(id, today) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('_meta'); if (!sh) return;
  const v = sh.getDataRange().getValues(), h = v[0].map(String), iD = h.indexOf('dataset'), iU = h.indexOf('updated'), iS = h.indexOf('source');
  for (let r = 1; r < v.length; r++) if (v[r][iD] === id) {
    sh.getRange(r + 1, iU + 1).setNumberFormat('@').setValue(today);
    if (iS >= 0 && /GA4|Search Console/.test(String(v[r][iS])) && id !== 'series') sh.getRange(r + 1, iS + 1).setValue(id === 'ga_queries_m' ? 'Search Console API（毎日自動）' : 'GA4 Data API（毎日自動・前日まで）');
  }
}

// ---------- 小さな道具 ----------
function yesterday_() { return Utilities.formatDate(new Date(Date.now() - 86400000), TZ, 'yyyy-MM-dd'); }
function dAdd_(s, n) { const t = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) + n * 86400000); return t.toISOString().slice(0, 10); }
function ymAdd_(ym, n) { const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; return (y + Math.floor(m / 12)) + '-' + String(((m % 12) + 12) % 12 + 1).padStart(2, '0'); }
function ymOf_(s) { return s.slice(0, 4) + '-' + s.slice(4, 6); }
function sumBy_(rows, keys, val) {
  const m = new Map();
  rows.forEach((r) => { const k = keys.map((x) => r[x]).join('|'); if (m.has(k)) m.get(k)[val] += r[val]; else m.set(k, Object.assign({}, r)); });
  return [...m.values()];
}
function topPer_(rows, by, val, n) {
  const g = new Map(); rows.forEach((r) => { if (!g.has(r[by])) g.set(r[by], []); g.get(r[by]).push(r); });
  return [...g.values()].flatMap((list) => list.sort((a, b) => b[val] - a[val]).slice(0, n));
}
function placeOf_(country, region) {
  if (country === 'Japan') return { kind: '国内', region: PREF_[region] || '不明' };
  if (country === 'China') return { kind: '中国', region: CN_[region] || region || '不明' };
  if (!country || country === '(not set)') return { kind: '不明', region: '不明' };
  return { kind: '海外', region: country };
}

const CHANNEL_ = {
  'AI Assistant': ['AIアシスタント', false], 'Direct': ['ダイレクト', false], 'Display': ['ディスプレイ広告', true], 'Email': ['メール', false],
  'Organic Search': ['自然検索', false], 'Organic Social': ['SNS（自然）', false], 'Organic Video': ['動画', false], 'Organic Shopping': ['ショッピング（自然）', false],
  'Paid Other': ['その他広告', true], 'Paid Search': ['検索広告', true], 'Paid Social': ['SNS広告', true], 'Paid Video': ['動画広告', true], 'Paid Shopping': ['ショッピング広告', true],
  'Cross-network': ['クロスネットワーク広告', true], 'Affiliates': ['アフィリエイト', false], 'Audio': ['音声', false], 'SMS': ['SMS', false], 'Mobile Push Notifications': ['プッシュ通知', false],
  'Referral': ['参照サイト', false], 'Unassigned': ['不明', false],
};
const AGE_ = { '18-24': '18-24歳', '25-34': '25-34歳', '35-44': '35-44歳', '45-54': '45-54歳', '55-64': '55-64歳', '65+': '65歳以上' };
const CN_ = { Guangdong: '広東省', Jiangsu: '江蘇省', Shandong: '山東省', Zhejiang: '浙江省', Beijing: '北京市', Sichuan: '四川省', Shanghai: '上海市', Henan: '河南省', Hubei: '湖北省', Fujian: '福建省', Hebei: '河北省', Hunan: '湖南省', Anhui: '安徽省', Liaoning: '遼寧省', Shaanxi: '陝西省', Tianjin: '天津市', Chongqing: '重慶市' };
const PREF_ = {
  Hokkaido: '北海道', Aomori: '青森県', Iwate: '岩手県', Miyagi: '宮城県', Akita: '秋田県', Yamagata: '山形県', Fukushima: '福島県',
  Ibaraki: '茨城県', Tochigi: '栃木県', Gunma: '群馬県', Saitama: '埼玉県', Chiba: '千葉県', Tokyo: '東京都', Kanagawa: '神奈川県',
  Niigata: '新潟県', Toyama: '富山県', Ishikawa: '石川県', Fukui: '福井県', Yamanashi: '山梨県', Nagano: '長野県', Gifu: '岐阜県', Shizuoka: '静岡県', Aichi: '愛知県',
  Mie: '三重県', Shiga: '滋賀県', Kyoto: '京都府', Osaka: '大阪府', Hyogo: '兵庫県', Nara: '奈良県', Wakayama: '和歌山県',
  Tottori: '鳥取県', Shimane: '島根県', Okayama: '岡山県', Hiroshima: '広島県', Yamaguchi: '山口県',
  Tokushima: '徳島県', Kagawa: '香川県', Ehime: '愛媛県', Kochi: '高知県',
  Fukuoka: '福岡県', Saga: '佐賀県', Nagasaki: '長崎県', Kumamoto: '熊本県', Oita: '大分県', Miyazaki: '宮崎県', Kagoshima: '鹿児島県', Okinawa: '沖縄県',
};
