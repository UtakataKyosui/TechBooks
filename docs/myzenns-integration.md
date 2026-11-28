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

`.github/workflows/build-book.yml` がPDFをビルドする。MyZennsの `books/**`
がmainへ入ると、MyZenns側のワークフローが変わった本だけを指定して
`workflow_dispatch` で起動する（[MyZennsからの自動ビルド](#myzennsからの自動ビルド)）。
手動でも実行できる。入力値には対象のbook slugと
MyZennsのcommit SHAかブランチ名を使う。slugは空白で区切って複数指定でき、
空にすると全冊をビルドする。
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
7. キャッシュを保存する。一部の本だけの実行では、他の本のPDFとmanifestの行を
   残し、次の全冊ビルドで使い回す。全冊の実行では、MyZennsから消えた本のPDFを除く。
8. PDFとビルド情報をActions Artifactとして7日間保存する。本を指定した実行では
   指定した本を、全冊の実行ではその実行で組版し直した本だけを入れる。
   組版し直した本がない全冊の実行では、Artifactを作らない。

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

### MyZennsからの自動ビルド

MyZennsの `books/**` がmainへ入ったら、MyZenns側のワークフローが
変わった本のslugとcommit SHAを入力値にして、TechBooksの `build-book.yml` を
`workflow_dispatch` で起動する。

`repository_dispatch` は使わない。このAPIはTechBooksへのContentsの書き込み権限を
要求し、そのトークンでブランチへpushできてしまう。`workflow_dispatch` は
Actionsの書き込み権限で足り、TechBooksのコードを書き換えられない。

#### トークン

MyZennsのActions secret `TECHBOOKS_DISPATCH_TOKEN` に、次のfine-grained PATを置く。

| 項目 | 値 |
| --- | --- |
| Repository access | `UtakataKyosui/TechBooks` だけ |
| Repository permissions | Actions: Read and write（Metadata: Readは自動で付く） |
| 有効期限 | 1年以内。切れる前に作り直して secret を更新する |

このトークンでは、TechBooksのワークフローの実行、取り消し、再実行と、
Artifactとキャッシュの削除ができる。キャッシュとArtifactには暗号化したPDFしか
入れないため、漏れても原稿は読めない。

```bash
gh secret set TECHBOOKS_DISPATCH_TOKEN -R UtakataKyosui/MyZenns
```

#### MyZennsに置くワークフロー

MyZennsの `.github/workflows/build-techbooks.yml` に置く。

```yaml
name: Build TechBooks PDF

on:
  push:
    branches: [main]
    paths:
      - "books/**"

permissions:
  contents: read

jobs:
  dispatch:
    runs-on: ubuntu-24.04
    timeout-minutes: 2
    steps:
      - uses: actions/checkout@v7.0.1
        with:
          sparse-checkout: books
          filter: blob:none

      - name: Dispatch TechBooks build
        env:
          GH_TOKEN: ${{ github.token }}
          DISPATCH_TOKEN: ${{ secrets.TECHBOOKS_DISPATCH_TOKEN }}
          BEFORE: ${{ github.event.before }}
        run: |
          # compare API は 300 ファイルまでしか返さない。比べられないときは全冊をビルドする。
          books=""
          if compare=$(gh api "repos/$GITHUB_REPOSITORY/compare/$BEFORE...$GITHUB_SHA") \
            && [ "$(printf '%s' "$compare" | jq '.files | length')" -lt 300 ]; then
            # 移動したファイルは、移動元の本もビルドし直す。
            files=$(printf '%s' "$compare" | jq -r '.files[] | .filename, (.previous_filename // empty)')
            for s in $(printf '%s\n' "$files" | sed -n 's|^books/\([^/]*\)/.*|\1|p' | sort -u); do
              if [ -f "books/$s/config.yaml" ]; then
                books="$books $s"
              fi
            done
            books="${books# }"
            if [ -z "$books" ]; then
              echo "ビルドする本がない"
              exit 0
            fi
          fi
          echo "ビルドする本: ${books:-全冊}"
          GH_TOKEN="$DISPATCH_TOKEN" gh api \
            repos/UtakataKyosui/TechBooks/actions/workflows/build-book.yml/dispatches \
            -f ref=main -f "inputs[book]=$books" -f "inputs[myzenns_ref]=$GITHUB_SHA"
```

別の本へ移したファイルは、移動先と移動元の両方の本をビルドする。
削除しただけの本と `config.yaml` のないディレクトリは、slugに入れない。

#### 失敗したとき

| 失敗した場所 | 再実行の手順 |
| --- | --- |
| MyZennsの起動ジョブ（トークンの期限切れなど） | 原因を直し、MyZennsのActionsで失敗したジョブを再実行する。同じpushの差分で起動し直す |
| TechBooksのビルド | TechBooksのActionsで失敗した実行を再実行する。入力値は前回と同じになる |
| どちらの実行も残っていない | TechBooksの `build-book.yml` を手動で実行し、`book` に本のslug、`myzenns_ref` にMyZennsのcommit SHAを渡す |

同じ本の組み合わせで新しい実行が始まると、古い実行は取り消される。
新しい実行のほうが新しいMyZennsのcommitを使うため、取り消された実行はやり直さなくてよい。

## MyZennsから削除するもの

TechBooks側のビルドが安定してから、別の変更として次を削除する。

- `tech-books/`
- pnpm workspaceの `tech-books` エントリ
- ルートpackage.jsonの `tech-book*` scripts
- lint設定とREADMEにある `tech-books` の参照
- lockfileの `tech-books` importerと不要になった依存関係

`fonts/` はMyZennsの `slides/` が利用しているため削除しない。
