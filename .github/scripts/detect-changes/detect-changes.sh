#!/usr/bin/env bash
set -euo pipefail

# jscpd:ignore-start 版の確認は、各スクリプトだけで読めるよう、意図して同じものを書く
# このリポジトリのシェルスクリプトは bash 5.3 以上を前提にする。5.3 の書き方を足したときに、古い bash で途中まで動いてから止まらないよう、先に版を確かめる
# 必要な版を変えるときは、ほかのスクリプトの同じ確認と、docs/README.md・docs/github-setup.md の記述も合わせる
if ((BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 3))); then
  echo "エラー: bash 5.3 以上で実行してください。実行中の bash は ${BASH_VERSION} です" >&2
  exit 1
fi
# jscpd:ignore-end

if [[ $# -eq 0 ]]; then
  echo "使い方: $0 <検査が読むファイルかディレクトリのパス>..." >&2
  exit 1
fi

# pull_request のワークフローが取得するのは、main を 1 つ目の親、PR を 2 つ目の親にしたマージコミットなので、1 つ目の親と比べると PR の変更だけが出る
# https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request
if ! git rev-parse --verify --quiet 'HEAD^2' >/dev/null; then
  echo "エラー: HEAD が PR のマージコミットではないか、親のコミットを取得していないため、PR の変更を調べられません" >&2
  exit 1
fi

# 移動や改名でなくなったパスは、どの変更にも一致せず、検査が飛ばされ続けるため
if ! git ls-files --error-unmatch -- "$@" >/dev/null; then
  echo "エラー: 上のパスがリポジトリにありません。移したか消したときは、ワークフローに並べたパスも合わせてください" >&2
  exit 1
fi

changed_files=$(git diff --name-only 'HEAD^1' HEAD -- "$@")
if [[ -n ${changed_files} ]]; then
  echo "検査が読むファイルが変わったため、検査を動かします"
  echo "${changed_files}"
  changed=true
else
  echo "検査が読むファイルは変わっていないため、検査を飛ばします"
  changed=false
fi
# GITHUB_OUTPUT は GitHub Actions が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定するため、:? で設定されている前提を示す
echo "changed=${changed}" >>"${GITHUB_OUTPUT:?}"
