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

top=$(git rev-parse --show-toplevel)
cd "${top}"

# Markdown の # は見出しで、JSON の多くはコメントを書けず、ロックファイルはツールが書き出すため、数えない
git grep -I -h -n -e '' -- ':!*.md' ':!*.json' ':!*.lock' ':!*pnpm-lock.yaml' |
  awk -F: '
    function end_block() {
      if (block >= 4) blocks++
      if (block > longest) longest = block
      block = 0
    }
    # -h でファイル名を出さないため、行番号が 1 に戻った行をファイルの変わり目とみなす
    $1 == 1 { end_block() }
    {
      total++
      line = substr($0, length($1) + 2)
    }
    line ~ /^[ \t]*(#|\/\/)/ && !($1 == 1 && line ~ /^#!/) {
      comments++
      block++
      next
    }
    { end_block() }
    END {
      end_block()
      if (total == 0) {
        print "エラー: 数える対象のファイルがありません" >"/dev/stderr"
        exit 1
      }
      printf "コメント行の割合: %.1f%%（%d 行のうち %d 行）\n", 100 * comments / total, total, comments
      printf "4 行以上続くかたまり: %d 個\n", blocks
      printf "いちばん長いかたまり: %d 行\n", longest
    }
  '
