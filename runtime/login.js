/*
 * login.js — パスコード入力とデータの読み込み
 * パスコードは画面には書かず、Apps Script 側で確認します。
 * 「この端末で覚える」を選ぶと localStorage に、選ばないとタブを閉じるまで sessionStorage に保存します。
 */
(function () {
  const CFG = window.DASH_CONFIG || {};
  const KEY = 'dash:code:' + (CFG.area || '');

  function saved() { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function save(code, remember) {
    try { (remember ? localStorage : sessionStorage).setItem(KEY, code); } catch (e) { /* 保存できない環境 */ }
  }
  function forget() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) { /* */ } }

  async function load(code) {
    const url = CFG.api + '?area=' + encodeURIComponent(CFG.area) + '&code=' + encodeURIComponent(code);
    const res = await fetch(url, { method: 'GET', redirect: 'follow', cache: 'no-store' });
    if (!res.ok) throw new Error('http ' + res.status);
    return res.json();
  }

  function gate(msg) {
    const box = document.getElementById('dash-login');
    const app = document.getElementById('dash-app');
    if (app) app.hidden = true;
    box.hidden = false;
    box.querySelector('.dash-login-msg').textContent = msg || '';
    const input = box.querySelector('input[type=password]');
    input.value = '';
    input.focus();
  }

  async function start(code, remember) {
    const box = document.getElementById('dash-login');
    const btn = box.querySelector('button');
    btn.disabled = true; btn.textContent = '確認中…';
    try {
      const r = await load(code);
      if (!r.ok) {
        forget();
        gate(r.error === 'locked' ? '間違いが続いたため、しばらく入力できません。15分ほどおいてお試しください。' : 'パスコードが違います。');
        return;
      }
      save(code, remember);
      const data = {};
      Object.keys(r.datasets || {}).forEach((k) => { data[k] = r.datasets[k]; });
      box.hidden = true;
      document.getElementById('dash-app').hidden = false;
      window.dash._setData(data, r.updated);
      const u = document.getElementById('dash-updated');
      if (u) {
        // データ更新日：各データセットの updated のうち一番新しい日（日付型が文字になっていても読めるように）
        const ymd = (v) => { const t = String(v || ''); if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10); const d = new Date(t); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
        const all = [ymd(r.updated), ...Object.values(r.datasets || {}).map((x) => ymd(x.meta && x.meta.updated))].filter(Boolean).sort();
        u.textContent = all.length ? 'データ更新：' + all[all.length - 1] : '';
      }
    } catch (e) {
      gate('データを読み込めませんでした。通信状況を確認して、もう一度お試しください。');
    } finally {
      btn.disabled = false; btn.textContent = '開く';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('dash-login');
    box.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const code = box.querySelector('input[type=password]').value.trim();
      const remember = box.querySelector('input[type=checkbox]').checked;
      if (code) start(code, remember);
    });
    const out = document.getElementById('dash-logout');
    if (out) out.addEventListener('click', () => { forget(); location.reload(); });
    const c = saved();
    if (c) start(c, !!localStorage.getItem(KEY)); else gate('');
  });
})();
