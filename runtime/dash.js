/*
 * dash.js — DMO ダッシュボードの小さな実行環境（GitHub Pages 用）
 *
 * Claude 上で作ったダッシュボードの calcs.js / draw.js / lib.js を、そのまま動かすための土台です。
 *   dash.calc(name, { inputs, fn })   計算（入力はデータセットか、ほかの計算）
 *   dash.draw(name, fn)               data-draw="name" の要素を描く
 *   dash.data(id)                     { status: 'ok' | 'loading' | 'error', data }
 *   dash.params() / dash.setParams()  画面の選択状態
 *   dash.onData(cb)                   データや選択が変わるたびに呼ぶ
 *   dash.setLink(id)                  URL の # を変える
 *
 * データは Apps Script のAPIから、パスコードを付けて読み込みます（runtime/login.js）。
 * 設定は各地域の index.html で window.DASH_CONFIG に書きます：
 *   { area: 'matsue', api: '<Apps Script のURL>', params: { ...初期値 }, merge: { series: ['series', 'series_r'] } }
 */
(function () {
  const CFG = window.DASH_CONFIG || {};
  const calcs = new Map();      // name -> { inputs, fn }
  const draws = new Map();      // name -> [fn]
  const listeners = [];
  const store = { datasets: {}, status: 'loading', error: null };
  const memo = new Map();       // name -> { status, data }
  const PKEY = 'dash:params:' + (CFG.area || '');

  let params = Object.assign({}, CFG.params || {});
  try { Object.assign(params, JSON.parse(localStorage.getItem(PKEY) || '{}')); } catch (e) { /* 保存なし */ }

  function evalCalc(name, stack) {
    if (memo.has(name)) return memo.get(name);
    const c = calcs.get(name);
    if (!c) return { status: 'error', data: null };
    if (stack.includes(name)) return { status: 'error', data: null };
    const args = [];
    for (const id of c.inputs || []) {
      const d = get(id, stack.concat(name));
      if (d.status !== 'ok') { const r = { status: d.status, data: null }; memo.set(name, r); return r; }
      args.push(d.data);
    }
    let r;
    try { r = { status: 'ok', data: c.fn(...args) }; }
    catch (e) { console.error('[dash] calc ' + name, e); r = { status: 'error', data: null }; }
    memo.set(name, r);
    return r;
  }

  function get(id, stack) {
    if (calcs.has(id)) return evalCalc(id, stack || []);
    if (store.status === 'loading') return { status: 'loading', data: null };
    if (store.status === 'error') return { status: 'error', data: null };
    const d = store.datasets[id];
    return d ? { status: 'ok', data: d.rows || [] } : { status: 'error', data: null };
  }

  let scheduled = false;
  function render() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      memo.clear();
      draws.forEach((fns, name) => {
        document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
          fns.forEach((fn) => { try { fn(el); } catch (e) { console.error('[dash] draw ' + name, e); } });
        });
      });
      listeners.forEach((cb) => { try { cb(); } catch (e) { console.error('[dash] onData', e); } });
    });
  }

  window.dash = {
    calc(name, def) { calcs.set(name, def); },
    draw(name, fn) { if (!draws.has(name)) draws.set(name, []); draws.get(name).push(fn); render(); },
    data(id) { return get(id, []); },
    params() { return params; },
    setParams(p) {
      params = Object.assign({}, params, p);
      try { localStorage.setItem(PKEY, JSON.stringify(params)); } catch (e) { /* 保存できない環境 */ }
      render();
    },
    resetParams() { params = Object.assign({}, CFG.params || {}); try { localStorage.removeItem(PKEY); } catch (e) { /* */ } render(); },
    onData(cb) { listeners.push(cb); render(); },
    setLink(id) { if (id && location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id); },
    meta(id) { const d = store.datasets[id]; return d ? d.meta || {} : {}; },
    // login.js から呼ぶ
    _setData(datasets, updated) {
      // 公開可と外部公開不可に分けたシートを1つのデータセットに戻す（例：series ＝ series ＋ series_r）
      const ds = Object.assign({}, datasets || {});
      // 権限で届かないシート（外部公開不可）は空のデータとして扱う
      (CFG.optional || []).forEach((id) => { if (!ds[id]) ds[id] = { meta: {}, rows: [] }; });
      Object.entries(CFG.merge || {}).forEach(([id, parts]) => {
        ds[id] = { meta: (ds[parts[0]] || {}).meta || {}, rows: parts.flatMap((p) => (ds[p] ? ds[p].rows || [] : [])) };
      });
      store.datasets = ds; store.status = 'ok'; store.updated = updated || ''; render(); },
    _setError(msg) { store.status = 'error'; store.error = msg; render(); },
    updated() { return store.updated || ''; },
  };
  window.addEventListener('resize', () => render());
})();
