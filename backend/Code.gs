/**
 * DMO ダッシュボード データAPI（Google Apps Script）
 *
 * このスクリプトは、データを入れたスプレッドシートに「拡張機能 > Apps Script」で付けて使います。
 * - シート1枚＝データセット1つ。1行目が列名、2行目からがデータ。
 * - シート「_meta」に、データセットごとの説明・出典・更新日・公開区分を書きます。
 *     列：dataset | title | description | source | updated | restricted
 *     restricted が TRUE のデータセットは、パスコードの権限が "full" の人にだけ返します。
 * - パスコードは「プロジェクトの設定 > スクリプト プロパティ」の PASSCODES に JSON で入れます。
 *     例：{"matsue-xxxx-xxxx": {"label": "松江DMO 職員", "role": "full", "area": "matsue"}}
 *     area はどの地域のダッシュボードを見られるか（"*" で全地域）。
 * - 「デプロイ > 新しいデプロイ > ウェブアプリ」で、実行ユーザー＝自分、アクセス＝全員 で公開します。
 *
 * 呼び出し：GET <ウェブアプリのURL>?area=matsue&code=<パスコード>
 * 返り値：{ ok: true, area, updated, datasets: { <id>: { meta: {...}, rows: [...] } } }
 */

const CACHE_SEC = 600;        // 同じデータを返す間隔（秒）。シートを直したら最長10分で反映。
const MAX_FAIL = 8;           // 同じ相手が続けて間違えられる回数
const LOCK_SEC = 900;         // 間違いが続いたときに止める時間（秒）

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    const area = String(p.area || '').trim();
    const code = String(p.code || '').trim();
    if (!area || !code) return json_({ ok: false, error: 'missing' });

    // 総当たり対策：パスコードの先頭ごとに失敗回数を数える
    const cache = CacheService.getScriptCache();
    const failKey = 'fail:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, area + '|' + code.slice(0, 3)));
    const fails = +(cache.get(failKey) || 0);
    if (fails >= MAX_FAIL) return json_({ ok: false, error: 'locked' });

    const who = checkCode_(code, area);
    if (!who) {
      cache.put(failKey, String(fails + 1), LOCK_SEC);
      Utilities.sleep(600);
      return json_({ ok: false, error: 'denied' });
    }

    const payload = loadArea_(area, who.role === 'full');
    payload.ok = true;
    payload.user = who.label || '';
    return json_(payload);
  } catch (err) {
    return json_({ ok: false, error: 'server', message: String(err) });
  }
}

function checkCode_(code, area) {
  const raw = PropertiesService.getScriptProperties().getProperty('PASSCODES') || '{}';
  const map = JSON.parse(raw);
  const who = map[code];
  if (!who) return null;
  if (who.area && who.area !== '*' && who.area !== area) return null;
  return who;
}

// 地域ごとのスプレッドシートID：スクリプト プロパティ SHEETS に {"matsue": "<ID>"} の形で。
// 未設定なら、このスクリプトが付いているスプレッドシートを使う。
function sheetFor_(area) {
  const raw = PropertiesService.getScriptProperties().getProperty('SHEETS');
  const map = raw ? JSON.parse(raw) : {};
  return map[area] ? SpreadsheetApp.openById(map[area]) : SpreadsheetApp.getActiveSpreadsheet();
}

function loadArea_(area, full) {
  const cache = CacheService.getScriptCache();
  const key = 'data:' + area + ':' + (full ? 'f' : 'p');
  const hit = getChunked_(cache, key);
  if (hit) return JSON.parse(hit);

  const ss = sheetFor_(area);
  const meta = {};
  const ms = ss.getSheetByName('_meta');
  if (ms) {
    const v = ms.getDataRange().getValues(), h = v.shift();
    v.forEach((r) => { const o = {}; h.forEach((k, i) => { o[k] = r[i]; }); if (o.dataset) meta[o.dataset] = o; });
  }
  const datasets = {};
  let updated = '';
  ss.getSheets().forEach((sh) => {
    const id = sh.getName();
    if (id.startsWith('_')) return;
    const m = meta[id] || {};
    if (m.restricted === true && !full) return;
    const v = sh.getDataRange().getValues();
    if (!v.length) { datasets[id] = { meta: m, rows: [] }; return; }
    const h = v.shift().map(String);
    const rows = v.filter((r) => r.some((x) => x !== '')).map((r) => {
      const o = {};
      h.forEach((k, i) => { if (k) o[k] = cell_(r[i]); });
      return o;
    });
    const up = m.updated instanceof Date ? Utilities.formatDate(m.updated, 'Asia/Tokyo', 'yyyy-MM-dd') : (m.updated ? String(m.updated) : '');
    datasets[id] = { meta: { title: m.title || '', description: m.description || '', source: m.source || '', updated: up }, rows };
    if (up > updated) updated = up;
  });
  const out = { area, updated, datasets };
  putChunked_(cache, key, JSON.stringify(out), CACHE_SEC);
  return out;
}

// セルの値をJSONの値に：空→null、日付→YYYY-MM-DD、"TRUE"/"FALSE"→真偽
function cell_(x) {
  if (x === '' || x === null) return null;
  if (x instanceof Date) return Utilities.formatDate(x, 'Asia/Tokyo', 'yyyy-MM-dd');
  if (x === 'TRUE') return true;
  if (x === 'FALSE') return false;
  return x;
}

// CacheService は1件100KBまでなので分けて入れる
function putChunked_(cache, key, s, sec) {
  const size = 90000, n = Math.ceil(s.length / size), obj = {};
  for (let i = 0; i < n; i++) obj[key + ':' + i] = s.slice(i * size, (i + 1) * size);
  obj[key + ':n'] = String(n);
  try { cache.putAll(obj, sec); } catch (e) { /* 大きすぎるときはキャッシュしない */ }
}
function getChunked_(cache, key) {
  const n = +(cache.get(key + ':n') || 0);
  if (!n) return null;
  const keys = []; for (let i = 0; i < n; i++) keys.push(key + ':' + i);
  const got = cache.getAll(keys);
  if (keys.some((k) => got[k] == null)) return null;
  return keys.map((k) => got[k]).join('');
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// シートを直したあと、すぐ反映したいときに手で実行
function clearCache() {
  const cache = CacheService.getScriptCache();
  ['matsue'].forEach((a) => ['f', 'p'].forEach((r) => {
    const k = 'data:' + a + ':' + r, n = +(cache.get(k + ':n') || 0);
    const keys = [k + ':n']; for (let i = 0; i < n; i++) keys.push(k + ':' + i);
    cache.removeAll(keys);
  }));
}
