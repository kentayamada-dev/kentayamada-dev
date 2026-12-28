#!/usr/bin/env bash
# 検証用。空の S3 のふりをするサーバーに、r2.tfbackend を渡して初期化する
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

docker compose build infra
image=$(docker compose config --images infra)
chmod a+w infra/*/ infra/*/.terraform.lock.hcl
aws_dir="${RUNNER_TEMP}/aws"
mkdir "${aws_dir}"
printf '[default]\naws_access_key_id = profiledefault\naws_secret_access_key = dummy\n[r2]\naws_access_key_id = profiler2\naws_secret_access_key = dummy\n' >"${aws_dir}/credentials"
log="${RUNNER_TEMP}/s3.log"
python3 .github/scripts/verify-shared-constants/fake_s3.py >>"${log}" &
trap 'kill %1' EXIT
for name in portfolio weather zone; do
  echo 'endpoints = { s3 = "http://127.0.0.1:9000" }' >"infra/${name}/backend.tfbackend"
done
tf() {
  local name=$1
  shift
  docker run --rm --network host --volume "${PWD}:/workspace" --volume "${aws_dir}:/home/dev/.aws:ro" \
    --workdir "/workspace/infra/${name}" --env CHECKPOINT_DISABLE=1 "${image}" terraform "$@"
}
both=(-backend-config=../r2.tfbackend -backend-config=backend.tfbackend)

echo "=== main の設定で初期化してから、新しい設定に変える"
cp infra/zone/versions.tf "${RUNNER_TEMP}/versions.tf"
git fetch --depth 1 origin main
git show FETCH_HEAD:infra/zone/versions.tf >infra/zone/versions.tf
grep -n 'bucket  ' infra/zone/versions.tf || fail "main の設定に bucket がない"
tf zone init -input=false -no-color -backend-config=backend.tfbackend
cp "${RUNNER_TEMP}/versions.tf" infra/zone/versions.tf
if output=$(tf zone state list -no-color 2>&1); then echo "初期化し直さなくても動いた"; else echo "${output}"; fi
tf zone init -input=false -no-color "${both[@]}"
pass "初期化し直すのに、-reconfigure は要らない"

echo "=== r2.tfbackend を渡し忘れる"
sudo rm -rf infra/zone/.terraform
if output=$(tf zone init -input=false -no-color -backend-config=backend.tfbackend 2>&1); then fail "渡し忘れても通った"; fi
echo "${output}"
[[ ${output} == *bucket* ]] || fail "bucket のエラーではない"
pass "渡し忘れると、bucket がないと言って止まる"

for name in portfolio weather zone; do
  echo "=== ${name}"
  sudo rm -rf "infra/${name}/.terraform"
  : >"${log}"
  tf "${name}" init -input=false -no-color "${both[@]}" | tail -3
  tf "${name}" state pull -no-color
  sort -u "${log}"
  grep -q "/terraform-state/${name}/terraform.tfstate" "${log}" || fail "${name}: state の場所が違う"
  if grep -v ' profiler2$' "${log}"; then fail "${name}: r2 のプロファイルではない"; fi
  pass "${name}: terraform-state の ${name}/terraform.tfstate を、r2 のプロファイルで読む"
done
