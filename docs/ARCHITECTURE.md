# DMO ダッシュボード：構成（公開前提）

URL：`https://dmo-jp.github.io/dashboard/<地域名>/`（例：`https://dmo-jp.github.io/dashboard/matsue/`）。地域が増えたらフォルダを足す。

## 3つの部品

| 部品 | 置き場所 | 中身 |
|---|---|---|
| 画面 | GitHub 組織のリポジトリ `dashboard`（GitHub Pages） | HTML・CSS・JS だけ。データは置かない（リポジトリが公開でも数字は漏れない） |
| データ | DMO共用の Google アカウントのスプレッドシート（地域ごとに1ファイル） | シート1枚＝データセット1つ。`_meta` シートに説明・出典・更新日・公開区分 |
| 受け渡し | スプレッドシートに付けた Google Apps Script（ウェブアプリ） | パスコードを確認して、合えばその地域のデータを JSON で返す |

```
dashboard/                  ← GitHub リポジトリ
├── index.html              ← 地域の一覧（パスコード不要・数字なし）
├── runtime/
│   ├── dash.js             ← 実行環境（calc・draw・params）
│   └── login.js            ← パスコード入力とAPI呼び出し
├── matsue/
│   ├── index.html          ← DASH_CONFIG（area・api・初期値）と画面の骨組み
│   ├── lib.js / calcs.js / draw.js / style.css
└── <次の地域>/
backend/Code.gs             ← Apps Script（リポジトリには参考として置く。パスコードは置かない）
```

## パスコード
- Apps Script の「スクリプト プロパティ」`PASSCODES` に JSON で保存：`{"<コード>": {"label": "松江DMO 職員", "role": "full", "area": "matsue"}}`
- 人・団体ごとに別のコードを配れる。止めるときはその行を消すだけ（画面の作り直し不要）
- `role: "full"` だけが外部公開不可のデータ（`_meta` の restricted = TRUE）を受け取れる
- 間違いが8回続くと15分止める（総当たり対策）
- 画面側は、入力したコードを「この端末で覚える」とき localStorage、それ以外は sessionStorage に保存

## データの更新
- **GA4・Search Console は毎日自動**：`backend/GaSync.gs`（Apps Script、Code.gs と同じプロジェクト）が毎朝6時台に GA4 Data API から前日までを取り、ga_monthly・ga_channel・ga_area・ga_demo・ga_pages_m・ga_area_daily・series（ga_*）・ga_mtd（今月の途中経過と前年同日）を書き換える。当月は partial（月の途中）として入り、月次の比較は前月までの完了した月で行う。日別×地域は前日まで
  - 準備：サービスに「Google Analytics Data API」を追加、スクリプト プロパティ GA4_PROPERTY（任意で SC_SITE）、backfillGa を1回、installDailyTrigger を1回
  - 動かすアカウントに GA4 プロパティ（と Search Console）の閲覧権限が必要
- 毎月：Claude がDMP・データポータルなどから取得 → スプレッドシートの該当シートを書き換え → `_meta` の updated を更新
- 画面は最長10分（キャッシュ）で反映。急ぐときは Apps Script の `clearCache` を実行
- 手で直すときもスプレッドシートを直すだけ

## 外部公開不可のデータ
- 松江市観光動態調査（速報値）、塩見縄手（おでかけウォッチャー）は restricted = TRUE のシートに分ける
- 観光予報PFの画面値は、利用条件の確認が済むまで restricted

## 新しい地域を足す手順
1. スプレッドシートを複製してデータを入れ替える
2. Apps Script のスクリプト プロパティ `SHEETS` に `{"<地域名>": "<スプレッドシートID>"}` を足す
3. リポジトリに `<地域名>/` フォルダを足し、DASH_CONFIG の area を変える
4. その地域用のパスコードを `PASSCODES` に足す
