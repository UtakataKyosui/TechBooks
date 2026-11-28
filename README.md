# TechBooks

Zennで公開する本のMarkdownを、印刷・配布向けのPDFへ組版する。
原稿はこのリポジトリへ複製せず、外部のMyZennsリポジトリから読み込む。

現在の組版エンジンはminitypeです。Vivliostyleへの移行可否を判断するまで、
この実装を出力比較の基準として維持する。

## 必要な環境

- Node.js 22以降
- pnpm 9以降
- MyZennsのローカルcheckout

## セットアップ

```bash
pnpm install
```

## ビルド

TechBooksとMyZennsを同じディレクトリにcheckoutした場合は、次のように実行する。

```bash
pnpm build --source ../MyZenns --book deterministic-codegen-with-llm
pnpm build --source ../MyZenns --book deterministic-codegen-with-llm --book tauri-app-from-scratch
pnpm build --source ../MyZenns --all
```

原稿リポジトリは環境変数でも指定できる。

```bash
MYZENNS_ROOT=../MyZenns pnpm build --book deterministic-codegen-with-llm
```

生成物は `out/<slug>.pdf` に保存される。`out/` はGit管理外です。

ブラウザでプレビューする場合は、原稿リポジトリとslugを環境変数で渡す。

```bash
MYZENNS_ROOT=../MyZenns BOOK=deterministic-codegen-with-llm pnpm dev
```

## 原稿との境界

- MyZennsが `books/<slug>/config.yaml` と章のMarkdownを所有する。
- TechBooksは原稿を読み取るだけで、MyZennsを変更しない。
- 章の順序と書誌情報にはZennの `config.yaml` をそのまま使う。
- 本のディレクトリに `cover.png` があれば、PDFの先頭に全面画像の表紙ページを置く。ない本は扉から始まる。
- PDF、キャッシュ、一時的なHTMLはTechBooks側にだけ生成する。
- CIではMyZennsのcommit SHAを固定してcheckoutし、再現可能にする。

連携と移行の詳細は
[`docs/myzenns-integration.md`](docs/myzenns-integration.md)を参照する。
組版エンジンの比較は
[`docs/typesetting-engine-evaluation.md`](docs/typesetting-engine-evaluation.md)に記録する。

## 組版エンジンの選定

2026年9月にminitypeとVivliostyle CLI 11.3.0を、同じZenn原稿とJIS B5の
条件で比較した。VivliostyleはCSSによる紙面設計、PDF/X、EPUB、WebPubへの
拡張性に優れ、試作でも `:::message`、`:::details`、脚注を保持できた。

一方、試作ではPDFが約5.0MBとなり、minitype版の約550KBより大きかった。
ビルド時間も約5.0秒に対してminitypeは約3.5秒だった。また、Chromium由来の
PDFでは一部の日本語が互換漢字として抽出され、検索、コピー、アクセシビリティに
影響することを確認した。単一HTMLによる試作ではPDF outlineも生成されなかった。

用途は個人・サークルによる有償頒布であり、minitypeが明示的に許可する範囲に
収まる。PDF/XやEPUBも現時点の必須要件ではない。このため、組版エンジンには
minitype 0.1系を継続して使用する。法人・業務利用や複数形式での出力が必要に
なった場合はVivliostyleを再評価する。

比較中に見つかった `:::details` の本文欠落は、minitype用の変換を追加して
修正した。詳しい計測結果と再評価条件は
[`docs/typesetting-engine-evaluation.md`](docs/typesetting-engine-evaluation.md)に残す。

## フォント

`fonts/` のSource HanとSource Code Proを使用する。MyZennsのスライドも同じ
フォントを使うため、分離時には移動せず両リポジトリで保持する。
ライセンスは `fonts/LICENSE.txt` を参照する。

## ライセンス上の注意

minitype 0.1系はPolyForm Noncommercial License 1.0.0で配布されている。
現在のパッケージ説明では、生成されたPDF自体には同ライセンスを適用せず、
個人・サークルの同人活動では有償頒布も認めるとしている。用途がこの範囲を
外れる場合は、採用前に提供者へ確認する。
