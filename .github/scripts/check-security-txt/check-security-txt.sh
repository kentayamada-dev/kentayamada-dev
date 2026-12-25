#!/usr/bin/env bash
# GNU の date（--date）を使うため、macOS では動かない
set -euo pipefail

# jscpd:ignore-start 版の確認は、各スクリプトだけで読めるよう、意図して同じものを書く
# このリポジトリのシェルスクリプトは bash 5.3 以上を前提にする。5.3 の書き方を足したときに、古い bash で途中まで動いてから止まらないよう、先に版を確かめる
# 必要な版を変えるときは、ほかのスクリプトの同じ確認と、docs/README.md・docs/github-setup.md の記述も合わせる
if ((BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 3))); then
  echo "エラー: bash 5.3 以上で実行してください。実行中の bash は ${BASH_VERSION} です" >&2
  exit 1
fi
# jscpd:ignore-end

usage="使い方: $0 <security.txt の URL> <知らせ始める、期限までの残りの日数>"
if [[ $# -ne 2 || ! $2 =~ ^[0-9]+$ ]]; then
  echo "${usage}" >&2
  exit 1
fi
url=$1
notice_days=$2

if ! content=$(curl --fail --silent --show-error --max-time 30 "${url}"); then
  echo "エラー: ${url} を取得できません" >&2
  exit 1
fi

# 項目名は大文字と小文字を区別せず、行末は CRLF のこともある https://www.rfc-editor.org/rfc/rfc9116#section-2 https://www.rfc-editor.org/rfc/rfc9116#section-2.2
shopt -s nocasematch
mapfile -t lines <<<"${content}"
found=()
for line in "${lines[@]}"; do
  if [[ ${line%$'\r'} =~ ^expires:[[:space:]]*(.*)$ ]]; then
    found+=("${BASH_REMATCH[1]}")
  fi
done
# Expires は必ず 1 つだけ書く項目のため、ないときも複数あるときも誤りとする https://www.rfc-editor.org/rfc/rfc9116#section-2.5.5
if ((${#found[@]} != 1)); then
  echo "エラー: ${url} の Expires が ${#found[@]} 個あります。1 個だけにしてください" >&2
  exit 1
fi
expires=${found[0]}

# Expires は RFC 3339 の日時で、GNU date は小数の秒と時差も読める。date は空の文字列を今日の 0 時と読むため、空は先に除く
# https://www.gnu.org/software/coreutils/manual/html_node/Combined-date-and-time-of-day-items.html https://www.gnu.org/software/coreutils/manual/html_node/General-date-syntax.html
if [[ -z ${expires} ]] || ! expires_at=$(date --date="${expires}" +%s 2>/dev/null); then
  echo "エラー: Expires の日時（${expires}）を読めません" >&2
  exit 1
fi
now=$(date +%s)
if ((expires_at <= now)); then
  echo "エラー: 期限（Expires: ${expires}）を過ぎています" >&2
  exit 1
fi
remaining_days=$(((expires_at - now) / 86400))
if ((remaining_days < notice_days)); then
  echo "エラー: 期限（Expires: ${expires}）まで ${remaining_days} 日です。${notice_days} 日を切ったため、延ばしてください" >&2
  exit 1
fi
echo "期限（Expires: ${expires}）まで ${remaining_days} 日あります"
