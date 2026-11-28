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

Node.jsとpnpmは版を固定せず、実行のたびに最新版を入れる。pnpmのメジャー更新で
lockfileの形式が変わり `--frozen-lockfile` が失敗したら、手元で最新のpnpmを使って
`pnpm install` を実行し、更新したlockfileをcommitする。

ワークフローが使うActionは、`.github/workflows/actions.lock` にcommit SHAで固定する。
Actionを足したり版を上げたりしたら、`gh actions-lock` を実行してlockfileを更新する。
このファイルは手で書き換えない。

Actionとnpmの依存関係は、Dependabotが週に1回、エコシステムごとに1つのPRで
最新版へ上げる。DependabotのPRにはActionsのsecretが渡らないため、
`MYZENNS_READ_TOKEN` と `PDF_PASSWORD` をDependabotのsecretにも登録する。

```bash
gh secret set MYZENNS_READ_TOKEN --app dependabot -R UtakataKyosui/TechBooks
gh secret set PDF_PASSWORD --app dependabot -R UtakataKyosui/TechBooks
```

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

### publicリポジトリとしての前提

TechBooksは2026年11月28日にpublicへ切り替えた。Artifactとログはログインした
誰でも読める。

mainはrulesetの `main` で守る。mainへの変更はPRからだけ入れられ、force pushと
ブランチの削除はできない。1人で運用するため承認の数は0にして、レビューの
スレッドがすべて解決していることだけをマージの条件にする。ビルドのジョブは
組版に関わる変更でしか起動しないため、必須のステータスチェックにはしない。
forkからのPRはbaseブランチのキャッシュを戻せるため、ワークフローを書き換えれば
secretを使わずにキャッシュの中身を取り出せる。キャッシュとArtifactには
暗号化したPDFしか入れないため、取り出されても開けない。

暗号化を入れる前に作ったArtifactと、`pdf-node` で始まるキャッシュは
2026年11月28日にすべて消した。

forkからのPRにはsecretが渡らないため、原稿もパスワードも読めない。
外部の人のPRに承認を求める設定は追加しない。初めての人のPRで承認を待つ
GitHubの既定値は変えない。

ワークフローには `pull_request_target` を使わない。このイベントはforkからの
PRにもsecretを渡すため、上の前提が成り立たなくなる。

### 実行時間

publicリポジトリの標準runnerは実行時間が課金されないが、privateに戻したときに
備えて実行時間を抑えておく。privateではGitHubがジョブごとの実行時間を
1分単位へ切り上げて無料枠から引くため、ジョブを1つにまとめ、起動の回数を減らす。draftのPRと、組版に関わらないファイルだけの変更では
ワークフローを起動しない。`pull_request` の `paths` はPR全体とbaseの差分で
判定されるため、組版に関わるファイルを含むPRでは、その後のどのpushでも
起動する。同じブランチで新しい実行が始まると、古い実行は取り消される。

privateだった間にPR #4で測ったジョブの実行時間は次のとおりで、どの経路も課金は1分に収まった。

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
