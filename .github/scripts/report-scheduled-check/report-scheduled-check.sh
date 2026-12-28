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

usage="使い方: $0 {broken-links | settings-drift | osv-scanner | security-txt} {<検査の出力> | --resolved}"
if [[ $# -ne 2 ]]; then
  echo "${usage}" >&2
  exit 1
fi
check=$1

if [[ $2 == --resolved ]]; then
  resolved=true
  output=''
else
  resolved=false
  output=$(cat "$2")
fi

# GITHUB_* は GitHub Actions が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定するため、:? で設定されている前提を示す
repo_url="${GITHUB_SERVER_URL:?}/${GITHUB_REPOSITORY:?}"
run_url="${repo_url}/actions/runs/${GITHUB_RUN_ID:?}"

# labels に書くラベルは、.github/settings/labels.json にも定義する
case ${check} in
broken-links)
  title='docs: 外部リンクの定期検査で見つかったリンク切れを直す'
  labels=documentation
  resolved_comment="[外部リンクの定期検査](${run_url}) で、すべてのリンクが通りました。"
  body="[外部リンクの定期検査](${run_url}) で、次のリンクが通りませんでした。

${output}"
  ;;
settings-drift)
  title='chore: 定期検査で見つかった GitHub の設定と定義のずれを直す'
  labels=configuration
  resolved_comment="[GitHub の設定の定期検査](${run_url}) で、GitHub の設定が定義と一致しました。"
  sync_script=.github/scripts/sync-github-settings/sync-github-settings.sh
  body="[GitHub の設定の定期検査](${run_url}) が失敗しました。定義を直すか、[\`${sync_script}\`](${repo_url}/blob/${GITHUB_SHA:?}/${sync_script}) で GitHub を定義に揃えてください。

\`\`\`diff
${output}
\`\`\`"
  ;;
osv-scanner)
  title='fix: main の依存関係の検査で見つかった脆弱性と非推奨の依存を直す'
  labels=dependencies,security
  resolved_comment="[main の依存関係の検査](${run_url}) が通りました。"
  # 検査の出力は、Code scanning のアラートの JSON を 1 件ずつ並べたもの。
  # パッケージは OSV-Scanner のメッセージから取り出し、メッセージの形が違えばそのまま載せる。概要は rule.description から先頭の ID を除く
  # https://github.com/google/osv-scanner/blob/v2.7.0/internal/output/sarif.go#L279-L298 https://github.com/google/osv-scanner/blob/v2.7.0/internal/output/sarif.go#L356-L363
  # shellcheck disable=SC2016 # jq のプログラムの $ は jq の変数で、シェルに展開させない
  alerts=$(jq -rs --arg package_pattern "^Package '(?<package>[^']+)'" --arg repo_url "${repo_url}" --arg run_url "${run_url}" '
    # セルの中の | で列が分かれないようにする
    def cell: gsub("\\|"; "\\|");
    if length == 0 then
      # SARIF は脆弱性ごとにしか結果を作らず、非推奨で除外した依存の検査は SARIF を上げないため、どちらかだけで失敗したときはアラートがない。OSV-Scanner がログに出す表を案内する
      # https://github.com/google/osv-scanner/blob/v2.7.1/internal/output/sarif.go#L253-L268 https://github.com/google/osv-scanner/blob/v2.7.1/internal/output/table.go#L449
      "なし。非推奨（deprecated）の依存と、非推奨で除外した依存の脆弱性は Code scanning のアラートにならないため、[実行のログ](\($run_url)) にある脆弱性の表と「Deprecated packages」の表を確認してください。どちらの表もなければ、検査そのものが失敗していないかを確認してください。"
    else
      "| アラート | 重大度 | パッケージ | 概要 | ファイル |",
      "| --- | --- | --- | --- | --- |",
      (.[] | . as $alert | [
        "[\(.rule.id)](\(.html_url))",
        (.rule.security_severity_level // ""),
        (.most_recent_instance.message.text | capture($package_pattern).package // .),
        "[\(.rule.description | ltrimstr("\($alert.rule.id): "))](https://osv.dev/\(.rule.id))",
        # 直したあとに開いても表と食い違わないよう、検査したコミットの版にリンクする。OSV-Scanner の SARIF は行を持たず、Code scanning では 1 行目になるため、行へのリンクは付けない
        # https://github.com/google/osv-scanner/blob/v2.7.0/internal/output/sarif.go#L365-L369
        (.most_recent_instance
          | if .commit_sha then "[\(.location.path)](\($repo_url)/blob/\(.commit_sha)/\(.location.path))" else .location.path end)
      ] | map(cell) | "| \(join(" | ")) |")
    end' <<<"${output}")
  # アラートの一覧の URL の絞り込みは、GitHub のドキュメントに書き方がないため、OSV-Scanner の再利用ワークフローが出す URL に合わせる
  # https://github.com/google/osv-scanner-action/blob/v2.7.0/.github/workflows/osv-scanner-reusable.yml#L164
  body="[main の依存関係の検査](${run_url}) が失敗しました。脆弱性のある依存や、非推奨（deprecated）になった版の依存は、パッケージを上げてください。すぐに上げられなければ、ロックファイルと同じディレクトリの \`osv-scanner.toml\` で、理由と期限を付けて除外してください。脆弱性は [\`IgnoredVulns\`](https://google.github.io/osv-scanner/configuration/#ignore-vulnerabilities-by-id)、非推奨の依存は [\`PackageOverrides\`](https://google.github.io/osv-scanner/configuration/#override-packages) で除外します。

[Code scanning で開いているアラート](${repo_url}/security/code-scanning?query=is%3Aopen+branch%3Amain+tool%3Aosv-scanner):

${alerts}"
  ;;
security-txt)
  title='chore: security.txt の期限（Expires）を延ばす'
  labels=security
  resolved_comment="[security.txt の定期検査](${run_url}) が通りました。"
  security_txt_file=infra/zone/security_txt.tf
  body="[security.txt の定期検査](${run_url}) が失敗しました。期限が近いか過ぎているときは、[\`${security_txt_file}\`](${repo_url}/blob/${GITHUB_SHA:?}/${security_txt_file}) の \`expires\` を 1 年以内の先の日時に変え、\`terraform apply\` で反映してください。

\`\`\`text
${output}
\`\`\`"
  ;;
*)
  echo "${usage}" >&2
  exit 1
  ;;
esac

if ${resolved}; then
  # 開いている issue が複数あっても、どれも同じ検査の失敗のため、最も新しいものだけでなくすべて閉じる
  numbers=$(TITLE=${title} gh issue list --state open --limit 1000 --json number,title --jq '.[] | select(.title == env.TITLE) | .number')
  for number in ${numbers}; do
    gh issue close "${number}" --reason completed --comment "${resolved_comment}"
  done
  exit 0
fi

# 失敗のたびに issue を増やさず、開いている issue があれば本文を最新の結果に書き換える
number=$(TITLE=${title} gh issue list --state open --limit 1000 --json number,title --jq '[.[] | select(.title == env.TITLE) | .number] | max // empty')
if [[ -n ${number} ]]; then
  gh issue edit "${number}" --body-file - <<<"${body}"
else
  url=$(gh issue create --title "${title}" --body-file - <<<"${body}")
  number=${url##*/}
fi
# --label を付けて作ると、ラベルが GitHub にないときに issue ごと作られず知らせが届かないため、作ったあとで付ける
# https://github.com/cli/cli/blob/v2.102.0/pkg/cmd/issue/create/create.go#L460-L482 https://github.com/cli/cli/blob/v2.102.0/api/queries_repo.go#L809-L825
gh issue edit "${number}" --add-label "${labels}"
