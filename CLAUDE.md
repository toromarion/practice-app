# CLAUDE.md

## 守ること（利用者との約束）

- 見た目、機能、画面、バックアップの書き出し・読み込み形式は、利用者から依頼があったときだけ、依頼の範囲で変える。ついでの変更はしない。
- バックアップ形式を変えるときは、利用者に確認する。以前に書き出したZIPが読み込めなくなる変更はしない。
- 保存領域の名前は、GitHub Pages へ移したとき（2026年11月）に `practice-app/` で始まる名前へ変えた。**今後は変えない**（変えると、利用者の端末にあるデータが見えなくなる）。
- 保存データに項目を足すときは、既定値を持たせる（例：`menuIds` は無ければ空）。古い版で保存したデータも、そのまま読めるようにするため。
- 応答は日本語で書き、専門用語には短い補足をつける。

## アプリの概要

「練習アプリ」は、スケートとトレーニングの練習メニューと記録を端末内に保存するPWA（ホーム画面に追加できるWebアプリ）。オフラインで動く。サーバー、ログイン、外部APIは無い。

- 画面：練習／練習記録／アイデア／きょうのメニュー。右上のメニューで、スケートとトレーニングの切り替え、インポート、エクスポートを行う。
- 練習タブ：並び順は「順番どおり」（つまみのドラッグで並べ替えて保存）と「やった日が古い順」を切り替える。場所・種類で絞り込める。展開すると、関連づけたアイデアと、日付ごとの記録（「記録を見る」で開閉）が出る。
- アイデア：登録・編集の画面で、同じモードの練習メニューに関連づける。
- きょうのメニュー：つまみのドラッグで並べ替えて保存する。
- データ：ブラウザの IndexedDB に保存する。端末やブラウザを替えるときは、CSV入りZIPで書き出して読み込む。
- 公開：https://toromarion.github.io/practice-app/（GitHub Pages）。main に取り込むと `.github/workflows/deploy-pages.yml` がビルドして公開する。

## 構成

- `index.html` → `app/main.tsx`（Service Worker の登録）→ `app/practice-app.tsx`（全画面と全操作）
- `lib/practice-data.ts`：データの型（zod）と IndexedDB の読み書き。並べ替え（`reorderWithin`）と記録の集計（`practiceHistory`）もここにある
  - 練習メニューときょうのメニューの順番は、`menus`・`today` 配列の並び順そのもの。順番用の列は持たない
  - アイデアと練習メニューの関連づけは `ideas[].menuIds`。同じモードのメニューだけを指せる
- `lib/backup.ts`：ZIP の書き出し・読み込み。menus/ideas/records/today の CSV 4つと、関連づけの `idea_menus.csv`（`ideaId`,`menuId`）を入れる。列名・列順・BOM・改行・引用符の扱いはすべて形式の一部なので変えない。`idea_menus.csv` の無い以前の ZIP も読める
- ドラッグでの並べ替えは @dnd-kit（`@dnd-kit/core`・`sortable`・`utilities`）を使う。スマホでスクロールとぶつからないよう、行の左端のつまみからだけ掴む
- `scripts/build-offline.mjs`：`vite build` のあと、全ファイルを事前保存する `dist/sw.js` を生成する
- `vite.offline.config.ts`：唯一の Vite 設定。`base` は `BASE_PATH` 環境変数、無ければ `/practice-app/`
- `components/ui/`：shadcn から取り込んだ部品。手を加えない
- `tests/verify.mjs`：Playwright（ブラウザ自動操作）による E2E テスト
- `next` パッケージは `eslint-config-next`（lint 設定）が必要とするためだけに残している。アプリは Next.js を使っていない

## 同じオリジンの他アプリと共存するためのルール

`toromarion.github.io` には他のアプリも置く。オリジン（ブラウザが保存領域を分ける単位）を共有するので、次を守る。

| 種類 | 名前 |
|---|---|
| IndexedDB | `practice-app/data` |
| Cache Storage（Service Worker のキャッシュ） | `practice-app/sw-<ハッシュ>` |
| BroadcastChannel（タブ間の通知） | `practice-app/data` |
| localStorage | `practice-app/menu-sort`（練習タブの並び順の選択）。キーを足すときも `practice-app/` で始める |
| sessionStorage | 未使用。使うならキーは `practice-app/` で始める |

- Service Worker は `import.meta.env.BASE_URL`（例：`/practice-app/`）を scope（担当範囲）にして登録する。`/sw.js` やサイトの一番上には登録しない。
- Service Worker が消してよいのは、`practice-app/sw-` で始まる自分のキャッシュだけ。`caches.keys()` を全部消すような処理は書かない。
- Service Worker の fetch 処理は、自分の担当範囲より下の URL だけを扱う。
- `/` で始まる絶対パスを書かない。`public/` 内では相対パス、コードでは `import.meta.env.BASE_URL` を使う。
- ページ内だけのイベント名（`practice-data-changed` など）は他アプリと共有されないので、このルールの対象外。

## コマンド

- `npm ci`：依存パッケージを入れる
- `npm run dev`：開発用プレビュー（http://127.0.0.1:5173/practice-app/）
- `npm run build`：`dist/` に公開用ファイルと `sw.js` を作る
- `npm start`：完成版の確認（http://127.0.0.1:5173/practice-app/）
- `node node_modules/typescript/bin/tsc --noEmit`：型検査
- `npm run lint`：コードの書き方チェック
- `PRACTICE_PLAYWRIGHT_PATH=<playwright の index.mjs> node tests/verify.mjs`：`npm start` を起動した状態で E2E テストを行う。Microsoft Edge を使う設定なので、Edge が無い環境では `channel:'msedge'` を外したコピーを `.sites-runtime/` に置いて実行する

## 変更するときの注意

- 変更後は、型検査・lint・ビルド・E2E テストを行う。見た目に関わる変更では、変更前後のスクリーンショットを比べ、依頼していない画面が変わっていないことを確かめる。
- 保存データやバックアップに関わる変更では、公開中の版で保存したデータが、更新後もそのまま読めることを確かめる。
- Tailwind はリポジトリ内のテキストからクラス名らしい単語を拾う。そのため、文書を変えただけでも CSS に使われないルールが増え、出力のハッシュが変わることがある（見た目は変わらない）。
