#!/usr/bin/env bash
# 検証用。cloud-init.yaml を Terraform で描き出し、cloud-init のコードで書き込んで、runcmd を動かす
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

docker compose build infra
user_data="${RUNNER_TEMP}/user-data"
docker compose run --rm -T infra terraform console >"${RUNNER_TEMP}/console" <<'HCL'
base64encode(templatefile("/workspace/infra/n8n/cloud-init.yaml", { password_hash = "dummy", setup_instance_script = base64encode(file("/workspace/infra/n8n/setup-instance.sh")) }))
HCL
tr -d '"\r' <"${RUNNER_TEMP}/console" | base64 -d >"${user_data}"
grep -v 'content: "' "${user_data}"

if ! /usr/bin/python3 -c 'import cloudinit' 2>/dev/null; then
  sudo apt-get update -qq
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends cloud-init
fi
cloud-init --version
cloud-init schema --config-file "${user_data}"
pass "cloud-init のスキーマに合う"

sudo /usr/bin/python3 - "${user_data}" <<'PY'
import inspect, sys, yaml
from cloudinit import util
from cloudinit.config import cc_write_files

cfg = yaml.safe_load(open(sys.argv[1], encoding="utf-8"))
args = ["verify", cfg["write_files"]]
if "owner" in inspect.signature(cc_write_files.write_files).parameters:
    args.append("root:root")
cc_write_files.write_files(*args)
with open("/root/runcmd.sh", "w", encoding="utf-8") as f:
    f.write(util.shellify(cfg["runcmd"]))
PY
echo "=== runcmd"
sudo cat /root/runcmd.sh

echo "=== 引数なしでは、何も入れる前に止まる"
if output=$(sudo /usr/local/sbin/setup-instance 2>&1); then fail "引数なしで通った"; fi
echo "${output}"
[[ ${output} == *'unbound variable'* ]] || fail "ほかの理由で止まった"
pass "引数なしで止まる"

id ubuntu 2>/dev/null || sudo useradd --create-home ubuntu
sudo sysctl -w net.core.rmem_max=212992 net.core.wmem_max=212992
echo "=== runcmd を動かす"
sudo sh /root/runcmd.sh
sysctl net.core.rmem_max net.core.wmem_max
[[ $(sysctl -n net.core.rmem_max) == 7500000 && $(sysctl -n net.core.wmem_max) == 7500000 ]] || fail "sysctl が効いていない"
pass "初期設定が最後まで通り、sysctl が効いた"

count() { sudo iptables -S DOCKER-USER | grep -c -- '-d 169.254.169.254/32 -p tcp -m tcp --dport 80 -j REJECT --reject-with tcp-reset' || true; }
systemctl show block-container-imds.service -p ActiveState -p Result -p ExecStart -p ExecStartPost
sudo iptables -S DOCKER-USER
[[ $(count) == 1 ]] || fail "ルールの数: $(count)"
pass "ルールが 1 つ入った"
sudo systemctl restart block-container-imds.service
[[ $(count) == 1 ]] || fail "動かし直したあとのルールの数: $(count)"
pass "動かし直しても重ならない"
rule=(DOCKER-USER -d 169.254.169.254/32 -p tcp --dport 80 -j REJECT --reject-with tcp-reset)
sudo iptables -D "${rule[@]}"
sudo systemctl restart block-container-imds.service
[[ $(count) == 1 ]] || fail "消したあとのルールの数: $(count)"
pass "ルールが消えていれば入れ直す"

echo "=== ルールが入らないとき"
sudo iptables -D "${rule[@]}"
sudo mkdir -p /etc/systemd/system/block-container-imds.service.d
printf '[Service]\nExecStart=\nExecStart=/bin/true\n' | sudo tee /etc/systemd/system/block-container-imds.service.d/break.conf
sudo systemctl daemon-reload
if sudo systemctl restart block-container-imds.service; then fail "ルールがないのに成功した"; fi
systemctl show block-container-imds.service -p ActiveState -p Result
pass "ルールが入っていなければサービスが失敗する"
