#!/usr/bin/env bash
# 検証用。ホスト名をアプリの JSON から読むことを、手元の state の plan で見る。使えないトークンで動かし、Cloudflare は変えない
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

docker compose build infra
chmod a+w infra/*/ infra/*/.terraform.lock.hcl
CLOUDFLARE_API_TOKEN=$(printf '0%.0s' {1..40})
export CLOUDFLARE_API_TOKEN
tf() {
  local name=$1
  shift
  docker compose run --rm --env CLOUDFLARE_API_TOKEN infra terraform -chdir="${name}" "$@"
}
plan() { tf "$1" plan -input=false -refresh=false -no-color 2>&1; }
expect_line() {
  local name=$1 pattern=$2 output
  output=$(plan "${name}") || { echo "${output}"; fail "${name}: plan が失敗した"; }
  grep -E "${pattern}" <<<"${output}" || { echo "${output}"; fail "${name}: ${pattern} がない"; }
  pass "${name}: ${pattern}"
}
expect_rejected() {
  local name=$1 reason=$2 output
  if output=$(plan "${name}"); then echo "${output}"; fail "${reason}: plan が通った"; fi
  grep -A12 '^Error' <<<"${output}" || echo "${output}"
  grep -q 'Error: Resource precondition failed' <<<"${output}" || fail "${reason}: 別の理由で失敗した"
  pass "${reason}: plan が止まる"
}
for name in portfolio weather; do
  printf 'terraform {\n  backend "local" {}\n}\n' >"infra/${name}/verify_override.tf"
  cp "infra/${name}/terraform.tfvars.example" "infra/${name}/terraform.tfvars"
  tf "${name}" init -input=false -no-color | tail -2
done
expect_line portfolio '\+ hostname += "kentayamada\.dev"'
expect_line portfolio '\+ name += "www\.kentayamada\.dev"'
expect_line portfolio 'https://kentayamada\.dev'
expect_line weather '\+ hostname += "weather\.kentayamada\.dev"'

echo "=== 前の terraform.tfvars に hostname の行が残っているとき"
echo 'hostname = "old.example.com"' >>infra/portfolio/terraform.tfvars
expect_line portfolio '\+ hostname += "kentayamada\.dev"'
expect_line portfolio 'undeclared variable'

for bad in "www.kentayamada.dev" "https://kentayamada.dev" "kentayamada.dev/"; do
  printf '{ "hostname": "%s", "name": "portfolio" }\n' "${bad}" >portfolio/worker.json
  expect_rejected portfolio "${bad}"
done
git checkout -- portfolio/worker.json
echo '{ "hostname": "https://weather.kentayamada.dev" }' >weather/domain.json
expect_rejected weather "https:// を付けた weather のホスト名"
git checkout -- weather/domain.json
