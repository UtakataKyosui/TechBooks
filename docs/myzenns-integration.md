# MyZennsとの連携

## 所有権

MyZennsは原稿の正本を所有する。TechBooksは組版処理、テーマ、フォント、
生成物を所有する。依存方向を `TechBooks -> MyZenns` の一方向に限定し、
Zennでの公開処理を組版ツールから独立させる。

## ローカル開発

2つのリポジトリを兄弟ディレクトリとしてcheckoutする。

```text
Documents/
├── MyZenns/
└── TechBooks/
```

TechBooksの `--source` または `MYZENNS_ROOT` にMyZennsのルートを渡す。
絶対パス、シンボリックリンク、Git submoduleはリポジトリへ記録しない。

## CI

初期段階ではTechBooksの `workflow_dispatch` から手動でビルドする。
入力値には対象のbook slugとMyZennsのcommit SHAを使う。

処理の流れは次のとおりです。

1. TechBooksをcheckoutする。
2. 読み取り専用トークンでMyZennsの指定commitをcheckoutする。
3. `pnpm install --frozen-lockfile` を実行する。
4. 指定したslugをビルドする。
5. PDFとビルド情報をActions Artifactとして保存する。

privateリポジトリ間のcheckoutには、MyZennsだけを読めるfine-grained PATか
GitHub Appのinstallation tokenを使う。標準の `GITHUB_TOKEN` が別のprivate
リポジトリを読めることを前提にしない。

自動連携が必要になったら、MyZennsの `books/**` 更新時に
`repository_dispatch` を送る。ただし、外部書き込み用credentialと失敗時の
再実行経路が増えるため、手動ビルドが安定してから追加する。

## MyZennsから削除するもの

TechBooks側のビルドが安定してから、別の変更として次を削除する。

- `tech-books/`
- pnpm workspaceの `tech-books` エントリ
- ルートpackage.jsonの `tech-book*` scripts
- lint設定とREADMEにある `tech-books` の参照
- lockfileの `tech-books` importerと不要になった依存関係

`fonts/` はMyZennsの `slides/` が利用しているため削除しない。
