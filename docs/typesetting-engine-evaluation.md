# 組版エンジンの選定

## 状態

2026年9月12日にminitypeの継続利用を決定した。Vivliostyle版の試作結果は、
将来要件が変わった場合に判断を見直せるよう、この文書に残す。

## 必須条件

- MyZennsの `config.yaml` から章順と書誌情報を取得できる。
- Zennの原稿を変更せずに組版できる。
- `:::message` と `:::message alert` を表現できる。
- `:::details` を欠落させず印刷向けの表現へ変換できる。
- `lang:filename` 形式のコードフェンスを表示できる。
- Mermaid、脚注、表、画像を扱える。
- B5、柱、ノンブル、目次、章扉を実現できる。
- フォントをリポジトリ内に固定し、環境差を抑えられる。

## 比較する成果物

`deterministic-codegen-with-llm` を基本サンプルにする。加えて、Mermaidと
`:::details` を含む章を選び、未対応記法が見落とされないようにする。

次を同じ条件で確認する。

- 改ページ、禁則、孤立行、コードブロックのはみ出し
- 目次、PDF bookmark、リンク、脚注
- 初回と差分ビルドの所要時間
- ローカルプレビューの変更反映
- CIでの再現性と印刷所向けPDFの生成方法
- ライセンスと有償頒布時の条件

## 暫定評価

minitypeは現在のTypeScript実装を再利用でき、文字数と行数から版面を直接
計算できる。移行コストが低く、紙面をプログラムで細かく制御しやすい。

VivliostyleはHTML/CSSを中間表現に使い、PDF、EPUB、WebPub、ブラウザ
プレビュー、PDF/X-1aへの変換を同じCLIで扱える。長期的な拡張性は高いが、
Zenn固有構文をVFMまたはHTMLへ変換する前処理と、現在の紙面を再現するCSSが
必要になる。

最終判断はVivliostyleの試作PDFを目視比較してから記録する。

## 試作で判明したこと

- VFMは `lang:filename` のコードフェンスを標準でfigureとfigcaptionへ変換する。
- VFMはZennの `:::message` と `:::details` を直接は解釈しない。
- コンテナをHTMLブロックへ前処理すると、内部のMarkdownを維持できる。
- 脚注はVFMの `gcpm` モードからCSS Paged Mediaの脚注へ変換できる。
- Mermaidは試作段階ではソース表示に留め、両エンジンで条件を揃える。
- VFM 2.7.2のUnified系は古く、最新remarkプラグインをそのまま追加できない。

## 計測結果

`deterministic-codegen-with-llm` を同じJIS B5、同じフォントで生成した。

| 項目 | minitype 0.1.4 | Vivliostyle CLI 11.3.0 |
| --- | ---: | ---: |
| ページ数 | 25 | 22 |
| PDFサイズ | 550KB | 5.0MB |
| 2回目のビルド時間 | 約3.5秒 | 約5.0秒 |
| PDF outline | 12件 | 0件 |

Vivliostyleのページ数が少ない主因は、目次が1ページに収まることと、CSS側の
アキ量です。組版能力の差を直接示す値ではない。

Vivliostyle試作は単一HTMLとして生成したため、目次のページ番号とリンクは
動作するがPDF outlineが生成されない。採用する場合はWeb Publication形式か
複数entryの構成へ変更し、outlineが生成されることを受け入れ条件にする。

`nextjs-or-tanstack-start` でZenn記法を比較したところ、現行minitype版は
`:::details` の見出しと内部本文を2箇所ともPDFから欠落させた。Vivliostyle
試作はdetails、message、脚注をすべてHTMLへ残した。

VivliostyleのPDFから文字を抽出すると、一部のCJK統合漢字が康熙部首などの
互換文字へ割り当てられた。見た目は同じでも、検索、コピー、アクセシビリティに
影響する。Chromium由来PDFのToUnicode CMapに関する既知問題と同じ症状であり、
採用前に解消方法か許容方針を決める必要がある。

## 決定

頒布形態は個人・サークルによる有償頒布であり、minitypeが明示的に許可する
利用範囲に収まる。現時点ではPDF出力が中心で、VivliostyleのPDF/X、EPUB、
WebPubは必須要件ではない。

実測ではminitypeのPDFが小さく、ビルドも速かった。PDF outlineと日本語の
文字抽出は正常で、既存のTypeScriptによる紙面制御もそのまま利用できる。
以上から、組版エンジンにはminitype 0.1系を継続して使用する。

比較で判明した `:::details` の本文欠落には、専用の変換を追加した。将来、
法人・業務利用、PDF/X、EPUB、WebPubが具体的な要件になった場合は、
Vivliostyleを再評価する。
