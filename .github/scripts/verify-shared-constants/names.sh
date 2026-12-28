#!/usr/bin/env bash
# 検証用。アプリの設定から Worker の名前を読むことを、手元の state の plan で見る
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

docker compose build infra
chmod a+w infra/*/ infra/*/.terraform.lock.hcl
# 40 文字の形だけを合わせた、使えないトークン
CLOUDFLARE_API_TOKEN=$(printf '0%.0s' {1..40})
export CLOUDFLARE_API_TOKEN
tf() {
  local name=$1
  shift
  docker compose run --rm --env CLOUDFLARE_API_TOKEN infra terraform -chdir="${name}" "$@"
}
expect_name() {
  local name=$1 expected=$2 output
  output=$(tf "${name}" plan -input=false -refresh=false -no-color -var-file=terraform.tfvars.example -target="cloudflare_worker.${name}" 2>&1) || { echo "${output}"; fail "${name}: plan が失敗した"; }
  grep -E "^ +\+ name += \"${expected}\"$" <<<"${output}" || { echo "${output}"; fail "${name}: 名前が ${expected} ではない"; }
  pass "${name}: plan の名前は ${expected}"
}
expect_invalid() {
  local name=$1 reason=$2 output
  if output=$(tf "${name}" validate -no-color 2>&1); then fail "${reason}: validate が通った"; fi
  grep -A6 '^Error' <<<"${output}"
  pass "${reason}: validate が失敗する"
}
for name in portfolio weather; do
  printf 'terraform {\n  backend "local" {}\n}\n' >"infra/${name}/verify_override.tf"
  tf "${name}" init -input=false -no-color | tail -2
  expect_name "${name}" "${name}"
done

echo '{ "name": "renamed" }' >portfolio/worker.json
expect_name portfolio renamed
echo '{ "nam": "portfolio" }' >portfolio/worker.json
expect_invalid portfolio "worker.json に name がない"
echo '{ "name": ' >portfolio/worker.json
expect_invalid portfolio "worker.json が壊れている"
git checkout -- portfolio/worker.json

sed -i 's/"name": "weather"/"name": "renamed"/' weather/wrangler.jsonc
expect_name weather renamed
sed -i 's/"name": "renamed",//' weather/wrangler.jsonc
expect_invalid weather "wrangler.jsonc に name がない"
git checkout -- weather/wrangler.jsonc
