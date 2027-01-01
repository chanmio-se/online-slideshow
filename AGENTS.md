# AGENTS.md

## 変更時のルール

- コードを変更してコミットするたびに、バージョンを上げる。
  - `index.html` の `#version` 表示（例: `v1.0.18`）を更新する。
  - 同じ `index.html` 内の `script.js?v=...` と `styles.css?v=...` も同じバージョンに更新する（ブラウザキャッシュでHTMLとJS/CSSがずれるのを防ぐため）。
- コードと `README.md` に差分がないか確認し、機能・設定項目・UI文言・注意事項が変わった場合は `README.md` も更新する。
