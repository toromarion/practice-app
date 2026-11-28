# 練習アプリ

スケート・トレーニング用の、端末内にデータを保存するPWAです。
初回は通信できる状態で開き、その後はホーム画面への追加とオフライン利用ができます。
端末やブラウザーを変更する場合は、CSV入りZIPを書き出して読み込んでください。

## 画面

- スケートで起動。右上のメニューからトレーニングに切り替えます。
- 練習：未実施を先頭に、最後の実施日が古い順。検索、全文展開、編集、削除。
- チェックすると、その項目の回数を入力して個別に記録。既定値は登録回数です。
- 練習記録：きょうから表示。前日・翌日への切り替え、カレンダーでの日付指定。同日の同じ項目は回数を合算します。
- アイデア：タイトル・内容を登録し、登録日を確認できます。
- きょうのメニュー：練習・アイデアから追加。アイデアの既定回数は1回。日付が変わるとこの一覧だけを消去します。

## 保存・バックアップ

IndexedDB（データベース名`practice-app/data`）内のmenus、ideas、records、todayが保存先です。
ZIPには同名のCSVを4つ収録します。UTF-8 BOM、ヘッダー付きで、引用符・カンマ・改行を保持します。
インポートは検証後に一括処理します。同じIDは追加せず、現在のデータを残します。
過去の日付のtoday行は読み込みません。日付は利用端末の現地日付です。
メニューの削除は論理削除で、以前の記録は残します。記録には実施時点の項目内容を保持します。

## 公開

https://toromarion.github.io/practice-app/ で公開しています（GitHub Pages）。
mainに取り込むと、`.github/workflows/deploy-pages.yml`がビルドして自動で公開します。
同じtoromarion.github.ioに別のアプリも置くため、Service Workerは`/practice-app/`の範囲だけで動きます。保存領域の名前はすべて`practice-app/`で始まります。

## 開発

- `npm run dev`：Vite開発用プレビュー（`http://127.0.0.1:5173/practice-app/`）。
- `npm run build`：配信ファイルと、全画面資産を事前保存するService Workerを生成。公開パスは環境変数`BASE_PATH`で変更できます（既定は`/practice-app/`）。
- `npm start`：完成版PWAを`http://127.0.0.1:5173/practice-app/`で確認。
- `node node_modules/typescript/bin/tsc --noEmit`：型検査。
- `PRACTICE_PLAYWRIGHT_PATH`をPlaywrightのindex.mjsに設定し、`node tests/verify.mjs`で保存・復元・オフライン・主要操作を確認。

実装は`app/practice-app.tsx`、保存は`lib/practice-data.ts`、入出力は`lib/backup.ts`です。
オフライン配信は`scripts/build-offline.mjs`、公開は`.github/workflows/deploy-pages.yml`で管理します。

WebMCPの検索ツールは利用可能なブラウザーで登録します。今回のブラウザーには標準機能がなく、実環境での登録確認は未実施です。
