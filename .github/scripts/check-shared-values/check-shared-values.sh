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

if [[ $# -ne 0 ]]; then
  echo "使い方: $0" >&2
  exit 1
fi

root=$(git rev-parse --show-toplevel)
cd "${root}"

failures=0
report() {
  echo "エラー: $1" >&2
  failures=$((failures + 1))
}

# 正規表現の 1 つ目のかっこに合う部分を、重複を除いて 1 行に 1 つずつ出す
capture() {
  local pattern=$1 file=$2 line
  while IFS= read -r line; do
    if [[ ${line} =~ ${pattern} ]]; then
      echo "${BASH_REMATCH[1]}"
    fi
  done <"${file}" | sort --unique
}

# 値が見つからないときは、書き方が変わって照合できなくなったとみて、失敗させる
expect_value() {
  local file=$1 pattern=$2 expected=$3 origin=$4 actual
  actual=${ capture "${pattern}" "${file}";}
  if [[ -z ${actual} ]]; then
    report "${file} に、${origin}と照合する値が見つかりません"
  elif [[ ${actual} != "${expected}" ]]; then
    report "${file} の値（${actual//$'\n'/・}）を、${origin}（${expected}）に合わせてください"
  fi
}

# 渡したグロブに合う、git で管理しているファイルをすべて照合する
expect_values() {
  local glob=$1 pattern=$2 expected=$3 origin=$4 files file
  files=$(git ls-files -- ":(glob)${glob}")
  if [[ -z ${files} ]]; then
    report "${glob} に合うファイルがありません"
    return
  fi
  while IFS= read -r file; do
    expect_value "${file}" "${pattern}" "${expected}" "${origin}"
  done <<<"${files}"
}

check_release_age() {
  local config=.github/renovate.json5 days
  days=${ capture '^ *minimumReleaseAgePackageManager: "([0-9]+) days",$' "${config}";}
  if [[ ! ${days} =~ ^[0-9]+$ ]]; then
    report "${config} に、minimumReleaseAgePackageManager の日数が見つかりません"
    return
  fi
  expect_values '**/pnpm-workspace.yaml' '^minimumReleaseAge: ([0-9]+)$' "$((days * 24 * 60))" "${config} の ${days} 日を分にした値"
  expect_values '**/pyproject.toml' '^exclude-newer = "([0-9]+) days"$' "${days}" "${config} の日数"
}

# ジョブの environment の名前を出す。*environment-name のような別名は、同じファイルに元の名前があるため飛ばす
environment_names() {
  local file=$1 line indent=''
  while IFS= read -r line; do
    if [[ ${line} =~ ^(\ +)environment:$ ]]; then
      indent=${#BASH_REMATCH[1]}
    elif [[ ${line} =~ ^\ +environment:\ \"([^\"]+)\"$ ]]; then
      echo "${BASH_REMATCH[1]}"
    elif [[ -n ${indent} && ${line} =~ ^(\ *)[^\ #] ]]; then
      if ((${#BASH_REMATCH[1]} <= indent)); then
        indent=''
      elif [[ ${line} =~ ^\ +name:\ (&[a-z-]+\ )?\"([^\"]+)\"$ ]]; then
        echo "${BASH_REMATCH[2]}"
      fi
    fi
  done <"${file}"
}

check_environments() {
  local definition=.github/settings/environments.json files file names name defined
  local -A workflows=()
  files=$(git ls-files -- ':(glob).github/workflows/*.yml')
  while IFS= read -r file; do
    names=${ environment_names "${file}";}
    while IFS= read -r name; do
      if [[ -n ${name} ]]; then
        workflows[${name}]=${file}
      fi
    done <<<"${names}"
  done <<<"${files}"

  defined=$(jq --raw-output '.[].name' "${definition}")
  for name in "${!workflows[@]}"; do
    if ! grep --quiet --fixed-strings --line-regexp -- "${name}" <<<"${defined}"; then
      report "${workflows[${name}]} の environment ${name} が、${definition} にありません"
    fi
  done
  while IFS= read -r name; do
    if [[ -n ${name} && -z ${workflows[${name}]:-} ]]; then
      report "${definition} の environment ${name} を使うワークフローがありません"
    fi
  done <<<"${defined}"

  # シークレットと変数を登録するスクリプトが、ワークフローの読む名前で登録するかを確かめる
  local environment line context
  files=$(git ls-files -- ':(glob).github/scripts/create-*/create-*.sh')
  while IFS= read -r file; do
    environment=${ capture '^environment=([a-z-]+)$' "${file}";}
    if [[ -z ${environment} || -z ${workflows[${environment}]:-} ]]; then
      report "${file} の environment ${environment} を使うワークフローがありません"
      continue
    fi
    while IFS= read -r line; do
      if [[ ! ${line} =~ ^[a-z_]*(secret|variable)=([A-Z_]+)$ ]]; then
        continue
      fi
      name=${BASH_REMATCH[2]}
      context=secrets
      if [[ ${BASH_REMATCH[1]} == variable ]]; then
        context=vars
      fi
      if ! grep --quiet --fixed-strings --word-regexp -- "${context}.${name}" "${workflows[${environment}]}"; then
        report "${file} が登録する ${name} を、${workflows[${environment}]} が ${context}.${name} で読んでいません"
      fi
    done <"${file}"
  done <<<"${files}"
}

check_bash_version() {
  local document=docs/github-setup.md required major minor files file condition
  required=${ capture 'bash ([0-9]+\.[0-9]+) 以上' "${document}";}
  if [[ ! ${required} =~ ^([0-9]+)\.([0-9]+)$ ]]; then
    report "${document} に、必要な bash の版が見つかりません"
    return
  fi
  major=${BASH_REMATCH[1]}
  minor=${BASH_REMATCH[2]}
  expect_value docs/README.md '\[bash\]\([^)]+\) ([0-9]+\.[0-9]+) 以上' "${required}" "${document} の版"
  expect_value .claude/rules/shell-scripts.md 'bash ([0-9]+\.[0-9]+) 以上' "${required}" "${document} の版"
  expect_values '**/*.sh' 'bash ([0-9]+\.[0-9]+) (以上|or later)' "${required}" "${document} の版"

  condition="if ((BASH_VERSINFO[0] < ${major} || (BASH_VERSINFO[0] == ${major} && BASH_VERSINFO[1] < ${minor}))); then"
  files=$(git ls-files -- ':(glob)**/*.sh')
  while IFS= read -r file; do
    if ! grep --quiet --fixed-strings --line-regexp -- "${condition}" "${file}"; then
      report "${file} に、bash ${required} 以上かを確かめる条件がありません"
    fi
  done <<<"${files}"
}

check_container_user() {
  local compose=compose.yaml user
  user=${ capture '^  USER_NAME: "([^"]+)"$' "${compose}";}
  expect_value .devcontainer/compose.credentials.yaml '^ *target: "/home/([^/"]+)/' "${user}" "${compose} の USER_NAME"
}

check_image_url() {
  local config=weather/domain.json hostname
  hostname=$(jq --raw-output .hostname "${config}")
  expect_value README.md '^!\[.*\]\(https://([^/]+)/' "${hostname}" "${config} の hostname"
}

# key が重なると互いの state を上書きするため、ディレクトリごとに違う値になる形だけを認める
check_state_keys() {
  local files file directory
  files=$(git ls-files -- ':(glob)infra/*/versions.tf')
  if [[ -z ${files} ]]; then
    report "infra/*/versions.tf に合うファイルがありません"
    return
  fi
  while IFS= read -r file; do
    directory=${file#infra/}
    directory=${directory%/*}
    expect_value "${file}" '^ +key += "([^"]+)"$' "${directory}/terraform.tfstate" "ディレクトリの名前で決まる state の置き場所"
  done <<<"${files}"
}

check_backup_branch() {
  local script=n8n/scripts/import-workflows.sh branch
  branch=${ capture '^backup_branch=(.+)$' "${script}";}
  expect_value n8n/workflows/ワークフローバックアップ.json '^ *"value": "(chore/[^"]+)",?$' "${branch}" "${script} の backup_branch"
}

check_release_age
check_environments
check_bash_version
check_container_user
check_image_url
check_state_keys
check_backup_branch

if ((failures > 0)); then
  echo "複数の場所に書く値の食い違いが ${failures} 件あります" >&2
  exit 1
fi
echo "複数の場所に書く値は、すべて一致しています"
