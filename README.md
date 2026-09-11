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
- PDF、キャッシュ、一時的なHTMLはTechBooks側にだけ生成する。
- CIではMyZennsのcommit SHAを固定してcheckoutし、再現可能にする。

連携と移行の詳細は
[`docs/myzenns-integration.md`](docs/myzenns-integration.md)を参照する。
組版エンジンの比較は
[`docs/typesetting-engine-evaluation.md`](docs/typesetting-engine-evaluation.md)に記録する。

## フォント

`fonts/` のSource HanとSource Code Proを使用する。MyZennsのスライドも同じ
フォントを使うため、分離時には移動せず両リポジトリで保持する。
ライセンスは `fonts/LICENSE.txt` を参照する。

## ライセンス上の注意

minitype 0.1系はPolyForm Noncommercial License 1.0.0で配布されている。
現在のパッケージ説明では、生成されたPDF自体には同ライセンスを適用せず、
個人・サークルの同人活動では有償頒布も認めるとしている。用途がこの範囲を
外れる場合は、採用前に提供者へ確認する。
