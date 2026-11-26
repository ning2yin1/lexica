# LEXICA

Word Card Collection — 出会った英単語や熟語を集める、iPhone向けのコレクションPWAです。

## 使い方

1. 「カード登録」で生成コマンドをコピーし、ChatGPT に貼り付けて末尾に単語や熟語を入力します。
2. 生成された JSON を「カード登録」に貼り付けて追加します。JSON コードブロックもそのまま貼り付けられます。
3. コレクションでは、単語や日本語の意味で検索し、属性とレア度で絞り込めます。カードを開くと辞書情報の確認・編集・削除ができます。
4. iPhone の Safari で開いて、共有メニューから「ホーム画面に追加」を選びます。初回のオンライン読み込みでアプリのキャッシュが作成されます。

## 登録用JSON

```json
{
  "cards": [
    {
      "word": "adamant",
      "homonymKey": "default",
      "ipa": "/ˈædəmənt/",
      "partOfSpeech": ["形容詞"],
      "meanings": ["断固とした", "頑として譲らない"],
      "etymology": "ギリシャ語の adamas に由来する。",
      "coreImage": "硬く、容易には変えられない",
      "attribute": "MATTER",
      "attributeReason": "硬い石を表した語源に基づく。",
      "rarity": "SSR",
      "examples": [
        {"en": "He was adamant that he was right.", "ja": "彼は自分が正しいと言い張った。"},
        {"en": "She remained adamant in her refusal.", "ja": "彼女は断固として拒み続けた。"}
      ],
      "nuance": "考えを変えるつもりがないことを表す。",
      "usage": "日常会話・ニュース・文章"
    }
  ]
}
```

すべての項目が必須で、例文は英文と日本語訳の組を2件以上指定します。属性IDは `data.js` の14種類、レア度は `N`、`R`、`SR`、`SSR`、`UR` から選びます。単語と同綴異語キーの組で重複を判定し、前後の空白と英字の大文字・小文字を区別しません。異なる語源の同綴異語には、それぞれ固有のキーを使います。有効なカードを追加し、重複と不正な行は結果に表示します。獲得日は登録時の端末の現地日付で、編集画面から修正できます。

## 保存とバックアップ

カードはオリジンごとの IndexedDB、表示と音の設定は localStorage に保存します。外部API、アカウント、同期用サーバーは不要です。ブラウザーでサイトデータを消去するとコレクションも消えるため、「設定」からバックアップを保存できます。

バックアップは `format: "lexica-backup"` と `version: 1` を持つ別形式です。カードのID、獲得日、登録日時、更新日時と設定を含みます。復元時は、既存カードを優先する「統合」と、確認後にカード全体を入れ替える「全置換」から選べます。どちらでもバックアップの設定を復元します。

## ローカル起動と公開

ビルドや依存関係のインストールは不要です。このリポジトリで `python3 -m http.server 3000` を起動し、ブラウザーで `http://localhost:3000/` を開きます。Service Worker は localhost または HTTPS で動作します。

GitHub Pages の公開元を GitHub Actions に設定すると、`main` へのプッシュで `.github/workflows/pages.yml` が静的ファイルをデプロイします。ワークフロー画面からの手動実行にも対応します。

公開先 [LEXICA on GitHub Pages](https://ning2yin1.github.io/lexica/)

## 素材の差し替え

| 対象 | 編集ファイル |
|---|---|
| アプリ背景、カードの基本背景・属性色・レア度枠、ボタン | `style.css` の `body`、`.card-face`、`[data-attribute]`、`.rarity-*`、`.button` |
| 属性シンボルとUIアイコン | `assets/icons.js` |
| ブラウザー・ホーム画面のアイコン | `assets/icon.svg`、`assets/icon-*.png`、必要に応じて `manifest.json` |
| 操作音 | `sound.js` の操作別設定と再生処理 |
| ChatGPT用生成コマンド | `assets/prompt.txt` |

オフラインで必要な素材を追加したら、`sw.js` のキャッシュ対象を更新し、公開ごとにキャッシュバージョンを上げてください。起動中のタブを閉じて開き直すと待機中の更新が適用されます。
