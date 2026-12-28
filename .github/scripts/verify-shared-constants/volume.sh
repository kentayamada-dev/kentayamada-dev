#!/usr/bin/env bash
# 検証用。仮のディスクで setup-data-volume.sh を動かす
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

image="${RUNNER_TEMP}/n8n-data.img"
truncate -s 1G "${image}"
mkfs.ext4 -q -L n8n-data "${image}"
sudo losetup --find --show "${image}"
sudo udevadm settle

echo "=== 1 回目"
sudo n8n/scripts/setup-data-volume.sh
findmnt /srv/n8n
owner=$(sudo stat -c '%u:%g %a' /srv/n8n/data)
[[ ${owner} == '1000:1000 700' ]] || fail "data の持ち主と権限: ${owner}"
pass "/srv/n8n にマウントし、data は ${owner}"

echo "=== 2 回目"
sudo n8n/scripts/setup-data-volume.sh
[[ $(grep -c '^LABEL=n8n-data' /etc/fstab) == 1 ]] || fail "fstab の行が増えた"
pass "2 回目も通り、fstab の行は 1 つ"

echo "=== compose.yml のまま、n8n のユーザーで書き込める"
SUBDOMAIN=n8n DOMAIN_NAME=example.com CF_TUNNEL_TOKEN=dummy BINANCE_API_KEY=dummy BINANCE_API_SECRET=dummy \
  docker compose --file n8n/compose.yml run --rm --no-deps --entrypoint sh n8n -c 'touch /home/node/.n8n/written'
sudo test -f /srv/n8n/data/written || fail "コンテナから書いたファイルがない"
pass "コンテナから /srv/n8n/data に書けた"

reset() {
  for dir in /srv/n8n /srv/other; do
    if findmnt "${dir}" >/dev/null; then sudo umount "${dir}"; fi
  done
  sudo sed -i '/^LABEL=n8n-data/d' /etc/fstab
  sudo systemctl daemon-reload
}
copy="${RUNNER_TEMP}/copy/n8n"
with_source() {
  rm -rf "${RUNNER_TEMP}/copy"
  mkdir "${RUNNER_TEMP}/copy"
  cp -R n8n "${copy}"
  sed -i "s|source: \"/srv/n8n/data\"|source: \"$1\"|" "${copy}/compose.yml"
}

echo "=== compose.yml の source だけを変える"
reset
with_source /srv/other/store
sudo "${copy}/scripts/setup-data-volume.sh"
findmnt /srv/other
[[ -d /srv/other/store ]] || sudo test -d /srv/other/store || fail "store がない"
grep '^LABEL=n8n-data /srv/other ' /etc/fstab || fail "fstab のマウント先が変わっていない"
pass "source を変えると、マウント先も変わる"

expect_stop() {
  local name=$1 output
  if output=$(sudo "${copy}/scripts/setup-data-volume.sh" 2>&1); then fail "${name}: 止まらなかった"; fi
  echo "${output}" | tail -4
  [[ ${output} == *'Expected one bind mount'* ]] || fail "${name}: ほかの理由で止まった"
  if grep '^LABEL=n8n-data' /etc/fstab; then fail "${name}: fstab を書き換えた"; fi
  pass "${name}: 何も変えずに止まる"
}
reset
with_source /data
expect_stop "/data"
with_source /srv/n8n/data
sed -i 's|^        source: "/srv/n8n/data"|        source: "/srv/n8n/data"\n        target: "/a"\n      - type: "bind"\n        source: "/srv/n8n/more"|' "${copy}/compose.yml"
expect_stop "bind が 2 つ"
with_source /srv/n8n/data
sed -i 's|^      - type: "bind"|      - type: "volume"|; s|source: "/srv/n8n/data"|source: "n8n-data"|; /bind:/d; /create_host_path/d' "${copy}/compose.yml"
printf 'volumes:\n  n8n-data: {}\n' >>"${copy}/compose.yml"
expect_stop "bind がない"
