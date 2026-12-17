#!/usr/bin/env bats

setup() {
  bats_require_minimum_version 1.5.0

  # サーバーの n8n/ の代わり。.env はスクリプトの 1 つ上に作られる
  # shellcheck disable=SC2154 # BATS_TEST_TMPDIR は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  n8n_dir="${BATS_TEST_TMPDIR}/n8n"
  mkdir -p "${n8n_dir}/scripts"
  script="${n8n_dir}/scripts/create-env.sh"
  # shellcheck disable=SC2154 # BATS_TEST_DIRNAME は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  cp "${BATS_TEST_DIRNAME}/create-env.sh" "${script}"
  env_file="${n8n_dir}/.env"

  # サーバーでは、n8n/ の外からパスを指定して実行する
  cd "${BATS_TEST_TMPDIR}" || return 1
}

@test "5 つの値を読み、ほかのユーザーが読めない .env に書き、値を出さずに名前と長さだけを出す" {
  run -0 "${script}" <<<$'K-111\nS-222\nT-333\nn8n\nexample.com'

  [[ ${output} == *"  BINANCE_API_KEY 5"* ]]
  [[ ${output} == *"  BINANCE_API_SECRET 5"* ]]
  [[ ${output} == *"  SUBDOMAIN 3"* ]]
  [[ ${output} == *"  DOMAIN_NAME 11"* ]]
  [[ ${output} == *"  CF_TUNNEL_TOKEN 5"* ]]
  [[ ${output} != *K-111* ]]
  [[ ${output} != *S-222* ]]
  [[ ${output} != *T-333* ]]
  run -0 cat "${env_file}"
  [[ ${output} == "BINANCE_API_KEY=K-111
BINANCE_API_SECRET=S-222
SUBDOMAIN=n8n
DOMAIN_NAME=example.com
CF_TUNNEL_TOKEN=T-333" ]]
  run -0 find "${env_file}" -perm 600
  [[ ${output} == "${env_file}" ]]
}

@test "貼り付けで紛れ込んだ CR を除いて書く" {
  run -0 "${script}" <<<$'K-111\r\nS-222\nT-333\nn8n\nexample.com'

  run -0 grep -x 'BINANCE_API_KEY=K-111' "${env_file}"
}

@test "前後の空白を除いて書く" {
  run -0 "${script}" <<<$'  K-111  \nS-222\nT-333\nn8n\nexample.com'

  run -0 grep -x 'BINANCE_API_KEY=K-111' "${env_file}"
}

@test "値に = があっても、最初の = で名前と分けて長さを出す" {
  run -0 "${script}" <<<$'K-111\nS-222\na=b=c\nn8n\nexample.com'

  [[ ${output} == *"  CF_TUNNEL_TOKEN 5"* ]]
  run -0 grep -x 'CF_TUNNEL_TOKEN=a=b=c' "${env_file}"
}

@test "途中の値が空なら、.env を作らずに失敗する" {
  run -1 "${script}" <<<$'K-111\n\nT-333\nn8n\nexample.com'

  [[ ${output} == *"BINANCE_API_SECRET is empty"* ]]
  [[ ! -e ${env_file} ]]
}

@test ".env があり、上書きするかに Enter だけで答えれば、変えずに失敗する" {
  echo 'OLD=1' >"${env_file}"

  run -1 "${script}" <<<''

  [[ ${output} == *"Aborted"* ]]
  run -0 cat "${env_file}"
  [[ ${output} == 'OLD=1' ]]
}

@test ".env があり、上書きすると答えれば、作り直す" {
  echo 'OLD=1' >"${env_file}"

  run -0 "${script}" <<<$'y\nK-111\nS-222\nT-333\nn8n\nexample.com'

  run -0 cat "${env_file}"
  [[ ${output} != *OLD* ]]
  [[ ${output} == *"CF_TUNNEL_TOKEN=T-333"* ]]
}

@test ".env をほかのユーザーが読めても、上書きしたあとは読めなくする" {
  echo 'OLD=1' >"${env_file}"
  chmod 644 "${env_file}"

  run -0 "${script}" <<<$'y\nK-111\nS-222\nT-333\nn8n\nexample.com'

  run -0 find "${env_file}" -perm 600
  [[ ${output} == "${env_file}" ]]
}
