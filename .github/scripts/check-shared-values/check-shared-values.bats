#!/usr/bin/env bats

setup() {
  bats_require_minimum_version 1.5.0

  # shellcheck disable=SC2154 # BATS_TEST_DIRNAME は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  script="${BATS_TEST_DIRNAME}/check-shared-values.sh"

  # 動かす人の git の設定に左右されないようにする
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  # shellcheck disable=SC2154 # BATS_TEST_TMPDIR は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  git init --quiet "${BATS_TEST_TMPDIR}/repo"
  cd "${BATS_TEST_TMPDIR}/repo" || return 1

  mkdir -p .claude/rules .devcontainer .github/check-yaml .github/scripts/create-token .github/settings .github/workflows app docs infra/app infra/sky n8n/scripts n8n/workflows weather
  echo '  minimumReleaseAgePackageManager: "3 days",' >.github/renovate.json5
  echo 'minimumReleaseAge: 4320' >app/pnpm-workspace.yaml
  echo 'minimumReleaseAge: 4320' >weather/pnpm-workspace.yaml
  echo 'exclude-newer = "3 days"' >.github/check-yaml/pyproject.toml

  echo '[{ "name": "app-preview" }, { "name": "drift" }]' >.github/settings/environments.json
  cat >.github/workflows/app-preview.yml <<'YAML'
jobs:
  deploy:
    environment:
      name: &environment-name "app-preview"
      url: "https://example.com"
    name: "app-deploy"
  delete:
    environment:
      deployment: false
      # 名前の前のコメント
      name: *environment-name
    name: "app-delete"
YAML
  cat >.github/workflows/drift.yml <<'YAML'
jobs:
  drift:
    environment:
      deployment: false
      name: "drift"
    steps:
      - env:
          CLIENT_ID: "${{ vars.DRIFT_CLIENT_ID }}"
          GH_TOKEN: "${{ secrets.DRIFT_TOKEN }}"
YAML
  cat >.github/scripts/create-token/create-token.sh <<'BASH'
if ((BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 3))); then
  echo "エラー: bash 5.3 以上で実行してください" >&2
fi
client_id_variable=DRIFT_CLIENT_ID
secret=DRIFT_TOKEN
environment=drift
BASH
  cat >app/setup.sh <<'BASH'
if ((BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 3))); then
  echo "Run with bash 5.3 or later." >&2
fi
BASH

  echo '- [bash](https://example.com/bash) 5.3 以上。macOS 標準の bash は 3.2' >docs/README.md
  echo 'スクリプトは bash 5.3 以上で動かす。macOS 標準の bash は 3.2' >docs/github-setup.md
  echo '- bash 5.3 以上を前提に書く' >.claude/rules/shell-scripts.md
  printf 'x-build-args:\n  USER_NAME: "dev"\n' >compose.yaml
  printf 'volumes:\n  - source: "~/.aws"\n    target: "/home/dev/.aws"\n' >.devcontainer/compose.credentials.yaml
  echo '{ "hostname": "weather.example.com" }' >weather/domain.json
  echo '![天気の画像](https://weather.example.com/tokyo.svg)' >README.md
  printf 'terraform {\n  backend "s3" {\n    key    = "app/terraform.tfstate"\n    region = "auto"\n  }\n}\n' >infra/app/versions.tf
  printf 'terraform {\n  backend "s3" {\n    key = "sky/terraform.tfstate"\n  }\n}\n' >infra/sky/versions.tf
  # bash の版の確認の対象になるため、版の条件も書く
  cp app/setup.sh n8n/scripts/import-workflows.sh
  echo 'backup_branch=chore/backup' >>n8n/scripts/import-workflows.sh
  printf '{\n  "name": "branch",\n  "value": "chore/backup",\n  "type": "string"\n}\n' >n8n/workflows/ワークフローバックアップ.json
  git add --all
}

# 渡した文字列を、ファイルのなかで置き換える
replace() {
  local file=$1 from=$2 to=$3 content
  content=$(<"${file}")
  [[ ${content} == *"${from}"* ]]
  printf '%s\n' "${content//"${from}"/"${to}"}" >"${file}"
}

@test "すべて一致していれば、成功する" {
  run -0 --separate-stderr "${script}"

  [[ ${output} == "複数の場所に書く値は、すべて一致しています" ]]
}

@test "pnpm の待つ時間が Renovate の日数と違うと、そのファイルを示して失敗する" {
  replace app/pnpm-workspace.yaml 4320 1440

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"app/pnpm-workspace.yaml の値（1440）を、.github/renovate.json5 の 3 日を分にした値（4320）に合わせてください"* ]]
  [[ ${stderr} != *"weather/pnpm-workspace.yaml"* ]]
}

@test "pnpm の待つ時間が書かれていないと、失敗する" {
  replace weather/pnpm-workspace.yaml 'minimumReleaseAge: 4320' 'saveExact: true'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"weather/pnpm-workspace.yaml に、"*"と照合する値が見つかりません"* ]]
}

@test "Renovate の日数だけを変えると、pnpm と uv の両方を示して失敗する" {
  replace .github/renovate.json5 '3 days' '7 days'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"app/pnpm-workspace.yaml の値（4320）を、.github/renovate.json5 の 7 日を分にした値（10080）に合わせてください"* ]]
  [[ ${stderr} == *".github/check-yaml/pyproject.toml の値（3）を、.github/renovate.json5 の日数（7）に合わせてください"* ]]
  [[ ${stderr} == *"食い違いが 3 件あります"* ]]
}

@test "Renovate の日数を読めないと、失敗する" {
  replace .github/renovate.json5 '3 days' '72 hours'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *".github/renovate.json5 に、minimumReleaseAgePackageManager の日数が見つかりません"* ]]
}

@test "ワークフローの environment が定義にないと、失敗する" {
  replace .github/workflows/app-preview.yml '"app-preview"' '"app-staging"'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *".github/workflows/app-preview.yml の environment app-staging が、.github/settings/environments.json にありません"* ]]
  [[ ${stderr} == *".github/settings/environments.json の environment app-preview を使うワークフローがありません"* ]]
}

@test "1 行で書いた environment も、定義と照合する" {
  printf 'jobs:\n  release:\n    environment: "release"\n' >.github/workflows/release.yml
  git add --all

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *".github/workflows/release.yml の environment release が、.github/settings/environments.json にありません"* ]]
}

@test "スクリプトが登録するシークレットを、ワークフローが別の名前で読んでいると、失敗する" {
  replace .github/workflows/drift.yml secrets.DRIFT_TOKEN secrets.DRIFT_TOKEN_V2

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"create-token.sh が登録する DRIFT_TOKEN を、.github/workflows/drift.yml が secrets.DRIFT_TOKEN で読んでいません"* ]]
}

@test "スクリプトが登録する変数を、ワークフローが別の名前で読んでいると、失敗する" {
  replace .github/scripts/create-token/create-token.sh DRIFT_CLIENT_ID DRIFT_APP_ID

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"create-token.sh が登録する DRIFT_APP_ID を、.github/workflows/drift.yml が vars.DRIFT_APP_ID で読んでいません"* ]]
}

@test "スクリプトの environment を使うワークフローがないと、失敗する" {
  replace .github/scripts/create-token/create-token.sh environment=drift environment=drifts

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"create-token.sh の environment drifts を使うワークフローがありません"* ]]
}

@test "bash の版の条件だけが古いスクリプトがあると、失敗する" {
  replace app/setup.sh 'BASH_VERSINFO[1] < 3' 'BASH_VERSINFO[1] < 2'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"app/setup.sh に、bash 5.3 以上かを確かめる条件がありません"* ]]
}

@test "bash の版のメッセージだけが古いスクリプトがあると、失敗する" {
  replace app/setup.sh 'bash 5.3 or later' 'bash 5.2 or later'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"app/setup.sh の値（5.2）を、docs/github-setup.md の版（5.3）に合わせてください"* ]]
}

@test "bash の版が文書のあいだで違うと、失敗する" {
  replace docs/README.md '5.3 以上' '5.2 以上'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"docs/README.md の値（5.2）を、docs/github-setup.md の版（5.3）に合わせてください"* ]]
}

@test "認証情報のマウント先が、コンテナのユーザーのホームと違うと、失敗する" {
  replace compose.yaml dev node

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *".devcontainer/compose.credentials.yaml の値（dev）を、compose.yaml の USER_NAME（node）に合わせてください"* ]]
}

@test "README の画像のホスト名が weather のホスト名と違うと、失敗する" {
  replace weather/domain.json weather.example.com sky.example.com

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"README.md の値（weather.example.com）を、weather/domain.json の hostname（sky.example.com）に合わせてください"* ]]
}

@test "state の key がほかのディレクトリと重なると、失敗する" {
  replace infra/sky/versions.tf sky/terraform.tfstate app/terraform.tfstate

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"infra/sky/versions.tf の値（app/terraform.tfstate）を、ディレクトリの名前で決まる state の置き場所（sky/terraform.tfstate）に合わせてください"* ]]
  [[ ${stderr} != *"infra/app/versions.tf"* ]]
}

@test "state の key が書かれていないと、失敗する" {
  replace infra/app/versions.tf 'key    = "app/terraform.tfstate"' 'bucket = "state"'

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"infra/app/versions.tf に、"*"と照合する値が見つかりません"* ]]
}

@test "ワークフローの取り込みが確かめるブランチが、バックアップの作るブランチと違うと、失敗する" {
  replace n8n/workflows/ワークフローバックアップ.json chore/backup chore/n8n-backup

  run -1 --separate-stderr "${script}"

  [[ ${stderr} == *"ワークフローバックアップ.json の値（chore/n8n-backup）を、n8n/scripts/import-workflows.sh の backup_branch（chore/backup）に合わせてください"* ]]
}

@test "引数を渡すと、使い方を示して失敗する" {
  run -1 --separate-stderr "${script}" extra

  [[ ${stderr} == "使い方: "* ]]
}
