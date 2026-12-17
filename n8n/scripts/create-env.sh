#!/usr/bin/env bash
set -euo pipefail

# シリアル・コンソールは出力のバイトを取りこぼすことがあり、UTF-8 の日本語は化けやすいため、画面に出す文字は ASCII にする
# 秘密の値は、コンソールの履歴に残らないよう、入力を表示せずに読む

# jscpd:ignore-start 版の確認は、各スクリプトだけで読めるよう、意図して同じものを書く
# このリポジトリのシェルスクリプトは bash 5.3 以上を前提にする。5.3 の書き方を足したときに、古い bash で途中まで動いてから止まらないよう、先に版を確かめる
# 必要な版を変えるときは、ほかのスクリプトの同じ確認と、docs/README.md・docs/github-setup.md の記述も合わせる
if ((BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 3))); then
  echo "Run with bash 5.3 or later. This bash is ${BASH_VERSION}." >&2
  exit 1
fi
# jscpd:ignore-end

script_dir=$(dirname "${BASH_SOURCE[0]}")
# docker compose は compose.yml の隣の .env を読むため、1 つ上の n8n/ に作る
# https://github.com/docker/docs/blob/670073947d7b7046bc419b40a27c5a448d9b6c9b/content/manuals/compose/how-tos/environment-variables/variable-interpolation.md#L80
env_file="${script_dir}/../.env"

if [[ -e ${env_file} ]]; then
  read -rp '.env already exists. Overwrite? [y/N] ' answer
  if [[ ${answer} != [yY] ]]; then
    echo 'Aborted. .env was not changed.'
    exit 1
  fi
fi

# 値は REPLY に入れて返し、出力を取り込まない ${|ask ...;} で受け取る。$( ) で受け取ると、隠した入力のあとに出す改行まで値に入るため
# https://www.gnu.org/software/bash/manual/html_node/Command-Substitution.html
ask() {
  local label=$1 hint=$2 secret=$3
  # read は名前を渡さないと前後の空白を除かずに REPLY に入れるため、REPLY を名前で渡す https://www.gnu.org/software/bash/manual/html_node/Bash-Builtins.html
  if [[ ${secret} == secret ]]; then
    read -rsp "${label}${hint}: " REPLY
    echo
  else
    read -rp "${label}${hint}: " REPLY
  fi
  # 貼り付けで紛れ込む CR を除く
  REPLY=${REPLY//$'\r'/}
  if [[ -z ${REPLY} ]]; then
    echo "${label} is empty. Run the script again. .env was not changed." >&2
    exit 1
  fi
}

binance_api_key=${|ask BINANCE_API_KEY '' secret;}
binance_api_secret=${|ask BINANCE_API_SECRET '' secret;}
cf_tunnel_token=${|ask CF_TUNNEL_TOKEN '' secret;}
subdomain=${|ask SUBDOMAIN ' (e.g. n8n)' plain;}
domain_name=${|ask DOMAIN_NAME ' (e.g. example.com)' plain;}

# 秘密の値が入るため、ほかのユーザーには読ませない
# umask はファイルを作るときにしか効かず、ある .env を上書きすると元の権限が残るため、書く前に絞る
# https://pubs.opengroup.org/onlinepubs/9799919799/functions/open.html
if [[ -e ${env_file} ]]; then
  chmod 600 "${env_file}"
fi
(
  umask 077
  printf '%s=%s\n' \
    BINANCE_API_KEY "${binance_api_key}" \
    BINANCE_API_SECRET "${binance_api_secret}" \
    SUBDOMAIN "${subdomain}" \
    DOMAIN_NAME "${domain_name}" \
    CF_TUNNEL_TOKEN "${cf_tunnel_token}" \
    >"${env_file}"
)
unset binance_api_key binance_api_secret cf_tunnel_token

# 貼り付けで欠けていないか確認できるよう、値は出さずに名前と長さだけを出す。値に = が入っていても数えられるよう、最初の = で分ける
echo 'Created .env (name and value length):'
awk '{ i = index($0, "="); printf "  %s %d\n", substr($0, 1, i - 1), length($0) - i }' "${env_file}"
echo 'Compare the CF_TUNNEL_TOKEN length with this in infra/n8n of the infra Dev Container:'
echo '  terraform output -raw cloudflare_tunnel_token | wc -c'
