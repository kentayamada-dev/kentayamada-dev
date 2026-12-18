---
name: prune-local-leftovers
description: 手元に残ったブランチと、Claude Code の worktree・一時ファイルを片付ける。PR かデフォルトブランチに含まれるブランチを削除し、そのブランチの worktree を外すコマンドを示す。実行中のセッションのもの以外の一時ファイルも削除する。マージ済みや閉じた PR のブランチ、使い終わった worktree、過去のセッションの一時ファイルを片付けたいときに使う
disable-model-invocation: true
---

先端のコミットが PR の head かデフォルトブランチに含まれる手元のブランチを削除する。
そのブランチをチェックアウトしている Claude Code の worktree は、外すコマンドを示す。
あわせて、Claude Code が作った一時ファイルを、実行中のセッションが使うものを除いて削除する。

含まれていれば、削除しても GitHub から作り直せる。 PR がないブランチと、PR に含まれないコミットがあるブランチは、push していない作業を消さないよう残す。

worktree は、サンドボックスのなかでは外せない。 worktree を管理する `.git/worktrees` に書き込めないため。
そのため、外すコマンドをユーザーに示し、ターミナルで実行してもらう。

起動後は、確認を挟まずに最後まで進めてよい。
スキルを起動したら、手順 1 で「消す」になったブランチと、手順 3 で削除の対象になった一時ファイルは、削除を指示されたとみなす。
ほかに動いているセッションがあると、そのセッションの一時ファイルも消える。

## 1. ブランチを分類する

手元のブランチを一覧で取る。出力は 3 列で、ブランチ名・先端コミットの SHA・チェックアウトしている worktree のパスになる。

```bash
git for-each-ref --format='%(refname:short)%09%(objectname)%09%(worktreepath)' refs/heads
```

ブランチをチェックアウトしていない（detached HEAD の）worktree は一覧に出ず、どのブランチの作業か判定できないので触れない。

今いる worktree のパスを取る。手順 2 のコマンドでは、このパスを `<リポジトリのパス>` に入れる。

```bash
git rev-parse --show-toplevel
```

worktree のパスが `.claude/worktrees/` の下にあるブランチは、その worktree にコミットしていない変更がないかを見る。 Claude Code が worktree を作る場所のため、ここにある worktree だけを外す対象にする。

```bash
git -C <worktree のパス> status --porcelain
```

出力が空でなければ、コミットしていない変更か、git が無視していない未追跡のファイルがある。 git が無視しているファイル（ビルドの出力など）は、worktree を外すと一緒に消える。

PR の一覧を取る。出力は 4 列で、ブランチ名・head の SHA・状態・番号になる。

```bash
gh pr list --state all --limit 1000 --json number,headRefName,headRefOid,state --jq '.[] | [.headRefName, .headRefOid, .state, (.number | tostring)] | @tsv'
```

判定では、名前が手元のブランチと同じ PR を探し、その head のコミットを使う。
手元にないコミットは、SHA を指定して fetch する。 fetch したコミットは `FETCH_HEAD` だけが指し、ブランチは増えない。

```bash
git fetch --no-tags origin <PR の head の SHA> ...
```

含まれるかは、次のコマンドが成功するかで判定する。 2 つ目の引数は、デフォルトブランチなら `origin/HEAD`、PR なら head の SHA にする。

```bash
git merge-base --is-ancestor <先端の SHA> <含むかを見るコミット>
```

ブランチを、次の条件を上から見て分ける。

- 残す: 今いる worktree でチェックアウトしている
- 残す: `.claude/worktrees/` の外にある worktree でチェックアウトしている。リポジトリの本体などが当たる
- 残す: チェックアウトしている worktree に、コミットしていない変更か未追跡のファイルがある
- 残す: 名前が同じ PR に、開いているものがある
- 消す: デフォルトブランチに含まれる
- 消す: `#<番号>` はマージ済み。名前が同じマージした PR の head に含まれる
- 消す: `#<番号>` をマージせずに閉じた。名前が同じ閉じた PR の head に含まれる
- 残す: PR の head とデフォルトブランチのどちらにも含まれないコミットがある。PR がないブランチも当たる

## 2. ブランチを削除する

worktree でチェックアウトしていない「消す」のブランチを削除する。 PR のマージでコミットがまとめられると、git からはマージ済みに見えないため、`-D` で消す。

```bash
git branch -D <ブランチ名> ...
```

`.git/config` を書き換えられないと、警告が出てもブランチは削除され、ブランチの設定だけが残る。残った設定の消し方は、手順 4 で伝える。

worktree でチェックアウトしている「消す」のブランチは、worktree を外してから消す。 worktree ごとに次のコマンドを作り、`;` でつないで 1 行にする。 worktree を外せないと `&&` の先は実行されないので、ブランチも残る。

```bash
git -C <リポジトリのパス> worktree remove <worktree のパス> && git -C <リポジトリのパス> branch -D <ブランチ名>
```

削除に失敗したブランチは飛ばして、エラーを手順 4 で報告する。

すべて終えたら、ブランチの一覧をもう一度取り、worktree でチェックアウトしていない「消す」のブランチが残っていないことを確認する。

## 3. 一時ファイルを削除する

Claude Code の一時ファイルは、環境変数 `CLAUDE_CODE_TMPDIR` のディレクトリにある。
次のものは残し、それ以外を削除する。

- このセッションのもの: 名前に環境変数 `CLAUDE_CODE_SESSION_ID` の値を含むものと、このセッションの scratchpad がある `s/<数字>`
- `bash-edit-diff` と `plugin-tool-staging`: サンドボックスが書き込みを禁じるため、消せない

次のどちらかに当たるときは、この手順を飛ばして手順 4 で伝える。

- `CLAUDE_CODE_SESSION_ID` が空。自分のものを見分けられないため
- `CLAUDE_CODE_TMPDIR` のフォルダー名が `claude-<ユーザー ID>` でない。値が空のときも当たる。ほかのアプリと共有する場所を消すおそれがあるため

フォルダー名は、次のコマンドが成功するかで確認する。

```bash
[[ "$(basename "${CLAUDE_CODE_TMPDIR}")" == "claude-$(id -u)" ]]
```

[ドキュメント](https://code.claude.com/docs/en/env-vars) では、`CLAUDE_CODE_TMPDIR` はユーザーが設定する場所になっている。 Claude Code は、その下の `claude-<ユーザー ID>` を一時ディレクトリにする。 Bash に入る値は、`claude-<ユーザー ID>` まで足したものだった。
ユーザーの設定した値が、そのまま入る場合もあるかは未確認。

`<数字>` には、システムプロンプトにある Scratchpad directory のパスで、`s/` に続く部分を入れる。

```bash
find "${CLAUDE_CODE_TMPDIR}" -mindepth 1 -maxdepth 1 ! -name s ! -name '-*' ! -name bash-edit-diff ! -name plugin-tool-staging ! -name "*${CLAUDE_CODE_SESSION_ID}*" -exec rm -rf {} +
find "${CLAUDE_CODE_TMPDIR}" -mindepth 1 -maxdepth 2 ! -path "${CLAUDE_CODE_TMPDIR}/-*" -prune -o -path "${CLAUDE_CODE_TMPDIR}/-*/*" ! -name "${CLAUDE_CODE_SESSION_ID}" -exec rm -rf {} +
find "${CLAUDE_CODE_TMPDIR}" -mindepth 1 -maxdepth 1 -name '-*' -type d -empty -delete
find "${CLAUDE_CODE_TMPDIR}/s" -mindepth 1 -maxdepth 1 ! -name <数字> -exec rm -rf {} +
```

1 行目は、直下にあるファイルとフォルダーを消す。 `-` で始まるフォルダーは作業したディレクトリごとにあり、2 行目でセッションごとの中身を消し、3 行目で空になったものを消す。 4 行目は、ほかのセッションが使う scratchpad を消す。

2 行目は、`-` で始まらないフォルダーに入らない。 `bash-edit-diff` はサンドボックスが読み取りも禁じていて、なかを開くとエラーで終わるため。

削除できなかったものは飛ばして、エラーを手順 4 で報告する。

## 4. 報告する

次のことをユーザーに伝える。

- 削除したブランチと、SHA・分類
- 外す worktree と、そのブランチ・SHA・分類
- 残したブランチと、その理由
- 削除に失敗したブランチと、そのエラー
- 一時ファイルを削除したことと、削除できなかったもの・そのエラー
- 手順 3 を飛ばしたときは、その理由
- 間違えて削除したブランチの作り直し方
- 手順 2 で作った、worktree を外すコマンド
- `.git/config` にブランチの設定が残ったときは、その消し方

worktree を外すコマンドと、`.git/config` に残った設定を消すコマンドは、ターミナルで実行するよう伝える。
ユーザーが実行したと伝えたら、ブランチの一覧をもう一度取り、外した worktree のブランチがなくなったことを確認する。

間違えて削除したブランチは、PR に含まれていたなら PR の head から、デフォルトブランチに含まれていたなら SHA から作り直せる。

```bash
git fetch origin pull/<番号>/head:<ブランチ名>
```

```bash
git branch <ブランチ名> <SHA>
```

`.git/config` に残ったブランチの設定は、次のコマンドで消える。

```bash
git config --name-only --get-regexp '^branch\.' | sed -E 's/^branch\.(.*)\.[^.]+$/\1/' | sort -u | while read -r b; do git show-ref --verify --quiet "refs/heads/$b" || git config --remove-section "branch.$b"; done
```
