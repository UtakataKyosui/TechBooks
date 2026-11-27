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

`.github/workflows/build-book.yml` がPDFをビルドする。PDFが必要なときは
`workflow_dispatch` から手動で実行する。入力値には対象のbook slugと
MyZennsのcommit SHAかブランチ名を使い、slugを空にすると全冊をビルドする。
PRでは、組版に関わるファイルを変えたときだけ全冊をビルドして確かめる。
PRの実行は、原稿をワークフローの `MYZENNS_PR_SHA` のcommitに固定し、
組版の変更による違いだけを比べられるようにする。手動実行で使ったMyZenns
のSHAは、Artifactの名前と `build-info.txt` に残る。同じPDFを作り直すときは、
そのSHAを `myzenns_ref` に渡す。

処理の流れは次のとおりです。

1. TechBooksをcheckoutする。
2. 読み取り専用トークンでMyZennsの指定commitの `books/` だけをcheckoutする。
3. 本ごとのgit tree hashを集める。
4. 組版の入力が同じ前回のPDFをキャッシュから戻し、tree hashが変わった本だけを組版する。
5. 組版したPDFに、開くときのパスワードをAES-256でかける。
6. すべてのPDFが暗号化されていることを確かめる。1つでも平文があれば失敗する。
7. PDFとビルド情報をActions Artifactとして7日間保存する。

privateリポジトリ間のcheckoutには、MyZennsだけを読めるfine-grained PATか
GitHub Appのinstallation tokenを使う。トークンはsecretの
`MYZENNS_READ_TOKEN` に登録する。標準の `GITHUB_TOKEN` が別のprivate
リポジトリを読めることを前提にしない。

### PDFの暗号化

PDFは原稿をそのまま含むため、キャッシュとArtifactに入れる前に暗号化する。
暗号化にはqpdfの静的ビルドを使い、ワークフローに書いた版とSHA-256で固定する。
開くときのパスワードはsecretの `PDF_PASSWORD` に置く。印刷やコピーを
制限する権限パスワードはツールで外せるため使わず、実行ごとに乱数で作る。

パスワードは推測されない長さのランダムな文字列にする。

```bash
openssl rand -base64 24 | gh secret set PDF_PASSWORD -R UtakataKyosui/TechBooks
```

パスワードを変えたら、repository variableの `PDF_PASSWORD_VERSION` を
1つ上げる。キャッシュキーにこの値が入っているため、古いパスワードで
暗号化したPDFは使い回されない。

```bash
gh variable set PDF_PASSWORD_VERSION -R UtakataKyosui/TechBooks --body 2
```

### publicに切り替える前に

publicにすると、Artifactとログはログインした誰でも読めるようになる。
forkからのPRはbaseブランチのキャッシュを戻せるため、ワークフローを書き換えれば
secretを使わずにキャッシュの中身を取り出せる。切り替える前に次を行う。

1. 暗号化を入れる前に作ったArtifactをすべて消す。
2. `pdf-node` で始まる、暗号化を入れる前のキャッシュをすべて消す。
3. 外部の人のPRでワークフローを動かすときに、承認を求める設定にする。

```bash
gh api repos/UtakataKyosui/TechBooks/actions/artifacts --paginate -q '.artifacts[].id' \
  | xargs -I{} gh api -X DELETE repos/UtakataKyosui/TechBooks/actions/artifacts/{}
gh cache list -R UtakataKyosui/TechBooks --key pdf-node --json key -q '.[].key' \
  | xargs -I{} gh cache delete -R UtakataKyosui/TechBooks {}
gh api -X PUT repos/UtakataKyosui/TechBooks/actions/permissions/fork-pr-contributor-approval \
  -f approval_policy=all_external_contributors
```

### 実行時間

TechBooksはprivateのため、実行時間はActionsの無料枠から引かれる。GitHubは
ジョブごとの実行時間を1分単位へ切り上げるので、ジョブを1つにまとめ、
起動の回数を減らす。draftのPRと、組版に関わらないファイルだけの変更では
ワークフローを起動しない。`pull_request` の `paths` はPR全体とbaseの差分で
判定されるため、組版に関わるファイルを含むPRでは、その後のどのpushでも
起動する。同じブランチで新しい実行が始まると、古い実行は取り消される。

PR #4で測ったジョブの実行時間は次のとおりで、どの経路も課金は1分に収まる。

| 経路 | 実行時間 |
| --- | --- |
| キャッシュなしで依存関係のインストールから全冊を組版する | 58秒 |
| node_modulesを戻して全冊を組版する | 36秒 |
| 前回のPDFをそのまま返す | 14秒 |

キャッシュのない経路が1分の境目に近い。本が増えて1分を超えたら、
`font-caches.db` のキャッシュを試す。手元では1冊のビルドが4.8秒から
1.5秒に縮んだが、216MBあり、圧縮しても約30MBあるため、戻す時間と比べて
判断する。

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
