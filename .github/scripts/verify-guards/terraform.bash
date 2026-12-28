#!/usr/bin/env bash
# 検証用。使えないトークンと仮の state で plan し、Cloudflare と OCI にはつながない
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

echo "=== 1. state の key の重なり"
sed -i 's|"zone/terraform.tfstate"|"portfolio/terraform.tfstate"|' infra/zone/versions.tf
if output=$(.github/scripts/check-shared-values/check-shared-values.sh 2>&1); then fail "1: 重なっても通った"; fi
echo "${output}"
[[ ${output} == *"infra/zone/versions.tf の値（portfolio/terraform.tfstate）"* ]] || fail "1: 別の理由で落ちた"
git checkout -- infra/zone/versions.tf
.github/scripts/check-shared-values/check-shared-values.sh
pass "1: zone の key を portfolio と同じにすると、照合が落ちる"

docker compose build --quiet infra
CLOUDFLARE_API_TOKEN=$(printf '0%.0s' {1..40})
account=$(printf 'a%.0s' {1..32})
other=$(printf 'b%.0s' {1..32})
export CLOUDFLARE_API_TOKEN TF_VAR_cloudflare_account_id="${account}" TF_VAR_cloudflare_zone_id="${account}"
export TF_VAR_tenancy_ocid=ocid1.tenancy.oc1..dummy TF_VAR_console_password_hash='$6$dummy' TF_VAR_n8n_hostname=n8n.example.com
export TF_VAR_access_allowed_emails='["owner@example.com"]'
tf() {
  docker compose run --rm --env CLOUDFLARE_API_TOKEN --env TF_VAR_cloudflare_account_id --env TF_VAR_cloudflare_zone_id \
    --env TF_VAR_tenancy_ocid --env TF_VAR_console_password_hash --env TF_VAR_n8n_hostname --env TF_VAR_access_allowed_emails \
    infra terraform -chdir=n8n "$@" 2>&1 </dev/null
}
printf 'terraform {\n  backend "local" {}\n}\n' >infra/n8n/verify_override.tf
chmod a+w infra/n8n infra/n8n/.terraform.lock.hcl
tf init -input=false -no-color | tail -3
workflow=n8n/workflows/支出記録.json

echo "=== 2. Webhook のパス"
webhook_plan() { tf plan -input=false -refresh=false -no-color -target=cloudflare_zero_trust_access_application.n8n_webhook; }
output=$(webhook_plan) || { echo "${output}"; fail "2: plan が失敗した"; }
grep -E 'domain|uri' <<<"${output}"
[[ ${output} == *'"n8n.example.com/webhook/a283f8b9-ae5a-48c8-93b3-1b30806e073a/webhook"'* ]] || fail "2: パスが前と違う"
pass "2: パスは、手で書いていたときと同じ"
sed -i 's/a283f8b9-ae5a-48c8-93b3-1b30806e073a/00000000-0000-4000-8000-000000000000/' "${workflow}"
output=$(webhook_plan) || { echo "${output}"; fail "2: plan が失敗した"; }
grep -E 'domain|uri' <<<"${output}"
[[ ${output} == *'"n8n.example.com/webhook/00000000-0000-4000-8000-000000000000/webhook"'* ]] || fail "2: パスが変わらない"
pass "2: JSON の webhookId を変えると、パスも変わる"
git checkout -- "${workflow}"
sed -i 's/n8n-nodes-base\.slackTrigger/n8n-nodes-base.webhook/' "${workflow}"
if output=$(tf validate -no-color); then echo "${output}"; fail "2: Slack トリガーがなくても通った"; fi
echo "${output}"
[[ ${output} == *null* ]] || fail "2: 別の理由で落ちた"
git checkout -- "${workflow}"
output=$(tf validate -no-color) || { echo "${output}"; fail "2: 戻しても validate が落ちる"; }
pass "2: Slack トリガーを消すと、validate が落ちる"

echo "=== 3. トンネルの作り直し"
address=cloudflare_zero_trust_tunnel_cloudflared
version=$(tf providers schema -json | grep '^{' | jq ".provider_schemas[\"registry.terraform.io/cloudflare/cloudflare\"].resource_schemas.${address}.version // 0")
jq --null-input --arg account "${account}" --argjson version "${version}" --arg type "${address}" '{
  version: 4, terraform_version: "1.17.3", serial: 1, lineage: "11111111-1111-4111-8111-111111111111", outputs: {},
  resources: [{ mode: "managed", type: $type, name: "n8n", provider: "provider[\"registry.terraform.io/cloudflare/cloudflare\"]",
    instances: [{ schema_version: $version, sensitive_attributes: [], attributes: {
      id: "22222222-2222-4222-8222-222222222222", account_id: $account, name: "n8n", config_src: "cloudflare" } }] }]
}' >infra/n8n/terraform.tfstate
chmod a+rw infra/n8n/terraform.tfstate
tunnel_plan() { tf plan -input=false -refresh=false -no-color -target="${address}.n8n"; }
output=$(tunnel_plan) || { echo "${output}"; fail "3: 変えていないのに plan が失敗した"; }
[[ ${output} != *"must be replaced"* ]] || fail "3: 変えていないのに作り直しになる"
pass "3: アカウント ID が同じなら、plan は通る"
export TF_VAR_cloudflare_account_id="${other}"
if output=$(tunnel_plan); then echo "${output}"; fail "3: 作り直しの plan が通った"; fi
echo "${output}"
[[ ${output} == *"Instance cannot be destroyed"* ]] || fail "3: 別の理由で止まった"
pass "3: アカウント ID が変わると、plan が止まる"
sed -i '/prevent_destroy = true/d' infra/n8n/cloudflare.tf
output=$(tunnel_plan) || { echo "${output}"; fail "3: prevent_destroy を消しても plan が失敗した"; }
grep -E 'must be replaced|forces replacement|^Plan' <<<"${output}" || fail "3: 作り直しにならない"
pass "3: prevent_destroy を消すと、止まらずに作り直す plan になる"
