#!/usr/bin/env bash
# 検証用。その場で作った使えない鍵と、ネットワークのないコンテナで、共通の設定を渡し忘れた init が止まることを見る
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

# 手順と同じ引数で init を実行し、失敗したときの出力を output に入れる
init() {
  local dir=$1
  shift
  echo "\$ (infra/${dir}) terraform init $*"
  if output=$(timeout 180 docker run --rm --interactive --network none --volume "${PWD}:/workspace" --volume "${oci_dir}:/home/dev/.oci:ro" \
    --workdir "/workspace/infra/${dir}" --env CHECKPOINT_DISABLE=1 "${image}" terraform init -no-color "$@" 2>&1 </dev/null); then
    echo "${output}"
    fail "ネットワークがないのに init が通った"
  fi
  echo "${output}"
}
message='configuration file did not contain profile: oci.json を terraform init -backend-config で渡してください'

cp infra/n8n/backend.tfbackend.example infra/n8n/backend.tfbackend
init n8n -backend-config=backend.tfbackend
flat=$(tr -s '\n│ ' ' ' <<<"${output}")
[[ ${flat} == *"${message}"* ]] || fail "1: 狙いのエラーではない"
[[ ${output} != *us-ashburn-1* && ${output} != *oraclecloud* ]] || fail "1: つなぎに行っている"
pass "1: oci.json を渡さないと、つなぎに行く前に止まる"

init n8n -backend-config=oci.json -backend-config=backend.tfbackend
[[ ${output} == *ca-toronto-1* ]] || fail "2: oci.json のリージョンにつなぎに行かない"
[[ ${output} != *"did not contain profile"* ]] || fail "2: プロファイルで止まった"
pass "2: oci.json を渡すと、そのリージョンにつなぎに行く"

sed -i '/config_file_profile = "oci.json/d' infra/n8n/versions.tf
git diff --stat -- infra/n8n/versions.tf
init n8n -backend-config=backend.tfbackend
[[ ${output} == *us-ashburn-1* ]] || fail "3: DEFAULT のリージョンにつなぎに行かない"
pass "3: 足した値を消すと、止まらずに DEFAULT のリージョンにつなぎに行く"
git checkout -- infra/n8n/versions.tf

for dir in portfolio weather zone; do
  cp "infra/${dir}/backend.tfbackend.example" "infra/${dir}/backend.tfbackend"
  init "${dir}" -input=false -backend-config=backend.tfbackend
  [[ ${output} == *bucket* ]] || fail "4: ${dir}: bucket がないことで止まっていない"
  [[ ${output} != *"dial tcp"* ]] || fail "4: ${dir}: つなぎに行っている"
  pass "4: ${dir}: r2.tfbackend を渡さないと、つなぎに行く前に止まる"
done
echo "=== 入力を求める既定の動き（結果を記録する）"
init portfolio -backend-config=backend.tfbackend
