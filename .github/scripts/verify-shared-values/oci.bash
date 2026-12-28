#!/usr/bin/env bash
# 検証用。その場で作った使えない鍵と、ネットワークのないコンテナで、oci.json が backend と provider に渡ることを見る
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

docker compose build infra
image=$(docker compose config --images infra)
chmod a+w infra/*/ infra/*/.terraform.lock.hcl
oci_dir="${RUNNER_TEMP}/oci"
mkdir "${oci_dir}"
openssl genrsa -out "${oci_dir}/dummy" 2048 2>/dev/null
chmod a+r "${oci_dir}/dummy"
printf '[DEFAULT]\nuser=ocid1.user.oc1..dummy\nfingerprint=00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00\ntenancy=ocid1.tenancy.oc1..dummy\nregion=us-ashburn-1\nkey_file=~/.oci/dummy\n' >"${oci_dir}/config"
cp infra/n8n/backend.tfbackend.example infra/n8n/backend.tfbackend
offline() {
  timeout 180 docker run --rm --network none --volume "${PWD}:/workspace" --volume "${oci_dir}:/home/dev/.oci:ro" \
    --workdir /workspace/infra/n8n --env CHECKPOINT_DISABLE=1 "${image}" terraform init -input=false -no-color "$@" 2>&1
}
expect_output() {
  local pattern=$1 reason=$2 output
  shift 2
  if output=$(offline "$@"); then echo "${output}"; fail "${reason}: 通るはずがない"; fi
  echo "${output}"
  grep -qE "${pattern}" <<<"${output}" || fail "${reason}: ${pattern} がない"
  pass "${reason}"
}
both=(-backend-config=oci.json -backend-config=backend.tfbackend)
expect_output 'ca-toronto-1' "backend が、config の us-ashburn-1 ではなく oci.json のリージョンにつなぎに行く" "${both[@]}"

echo '{ "config_file_profile": "DEFAULT", "region": "ca-montreal-1" }' >infra/n8n/oci.json
expect_output 'ca-montreal-1' "oci.json のリージョンを変えると、つなぐ先も変わる" "${both[@]}"
echo '{ "config_file_profile": "MISSING", "region": "ca-toronto-1" }' >infra/n8n/oci.json
expect_output 'MISSING|profile' "oci.json のプロファイルを使う" "${both[@]}"
git checkout -- infra/n8n/oci.json

echo "=== oci.json を渡し忘れる（結果を記録する）"
offline -backend-config=backend.tfbackend || true

echo "=== provider が読む値"
printf 'terraform {\n  backend "local" {}\n}\n' >infra/n8n/verify_override.tf
cp infra/n8n/terraform.tfvars.example infra/n8n/terraform.tfvars
docker compose run --rm infra terraform -chdir=n8n init -input=false -no-color | tail -2
value=$(echo 'jsonencode(local.oci)' | docker compose run --rm -T infra terraform -chdir=n8n console)
echo "${value}"
[[ ${value} == *DEFAULT* && ${value} == *ca-toronto-1* ]] || fail "local.oci の値が違う"
pass "provider に渡す値は、oci.json と同じ"
