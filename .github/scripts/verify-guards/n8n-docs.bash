#!/usr/bin/env bash
# 検証用。docs/n8n.md のコマンドをそのまま取り出し、仮の /srv/n8n で動かす。docker は記録だけする偽物に替える
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

# 見出しの節にある、最初の bash のコードブロックを出す
block() { awk -v heading="## $1" '$0 == heading { on = 1; next } on && /^## / { exit } on && /^```bash$/ { code = 1; next } code && /^```$/ { exit } code' docs/n8n.md; }
update=$(block "n8n の major 更新を反映する")
restore=$(block "n8n を元の版に戻す")
[[ ${update} == *data-backup* && ${restore} == *data-failed* ]] || fail "コマンドを取り出せない"

log="${RUNNER_TEMP}/docker.log"
printf '#!/usr/bin/env bash\necho "$*" >>%q\n' "${log}" | sudo tee /usr/local/bin/docker >/dev/null
sudo chmod 755 /usr/local/bin/docker
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.com GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.com
github="${RUNNER_TEMP}/github"
git init --quiet --initial-branch=main "${github}"
mkdir "${github}/n8n"
echo old >"${github}/n8n/compose.yml"
git -C "${github}" add --all
git -C "${github}" commit --quiet --message old
old=$(git -C "${github}" rev-parse HEAD)
git clone --quiet "${github}" "${RUNNER_TEMP}/server"
echo new >"${github}/n8n/compose.yml"
git -C "${github}" commit --quiet --all --message new
cd "${RUNNER_TEMP}/server/n8n"

sudo mkdir -p /srv/n8n/data/nodes
echo v1 | sudo tee /srv/n8n/data/database.sqlite >/dev/null
sudo chown -R 1000:1000 /srv/n8n/data
sudo chmod 700 /srv/n8n/data
attributes() { sudo stat --format '%u:%g %a' "$1"; }
run() { : >"${log}"; echo "--- $1"; status=0; bash -c "$2" || status=$?; calls=$(<"${log}"); echo "終了コード ${status}"; echo "${calls}"; }

run "更新" "${update}"
[[ ${status} == 0 && ${calls} == *"compose up -d"* && $(<compose.yml) == new ]] || fail "更新が最後まで通らない"
sudo diff -r /srv/n8n/data /srv/n8n/data-backup || fail "コピーが違う"
[[ $(attributes /srv/n8n/data) == $(attributes /srv/n8n/data-backup) ]] || fail "持ち主か権限が違う"
pass "更新: コピーを取ってから起動する。持ち主と権限も同じ（$(attributes /srv/n8n/data-backup)）"

echo v2 | sudo tee /srv/n8n/data/database.sqlite >/dev/null
run "前のコピーを残したまま、もう一度更新" "${update}"
[[ ${status} != 0 && ${calls} != *stop* && ${calls} != *"up -d"* ]] || fail "止まらない"
[[ $(sudo cat /srv/n8n/data-backup/database.sqlite) == v1 ]] || fail "前のコピーが変わった"
sudo test ! -e /srv/n8n/data-backup/data || fail "コピーがなかに入った"
pass "更新: 前のコピーがあると、n8n を止める前に止まる"

sudo cp -a /srv/n8n/data-backup "${RUNNER_TEMP}/data-backup-old"
sudo cp -a /srv/n8n/data "${RUNNER_TEMP}/data-backup-old"
sudo test -e "${RUNNER_TEMP}/data-backup-old/data/database.sqlite" || fail "前の書き方で再現しない"
[[ $(sudo cat "${RUNNER_TEMP}/data-backup-old/database.sqlite") == v1 ]] || fail "前の書き方で再現しない"
pass "更新: 前の書き方（cp -a だけ）では、エラーにならず、コピーがなかに入る"

echo leftover | sudo tee /srv/n8n/data/new-file >/dev/null
run "元の版に戻す" "${restore//<コミット>/${old}}"
[[ ${status} == 0 && ${calls} == *"compose up -d"* && $(<compose.yml) == old ]] || fail "戻す手順が最後まで通らない"
sudo diff -r /srv/n8n/data /srv/n8n/data-backup || fail "戻したデータが違う"
[[ $(attributes /srv/n8n/data) == "1000:1000 700" ]] || fail "戻したデータの持ち主か権限が違う"
[[ $(sudo cat /srv/n8n/data-failed/database.sqlite) == v2 ]] || fail "更新した後のデータが残っていない"
pass "戻す: データと compose.yml が更新の前に戻る"

run "data-failed を残したまま、もう一度戻す" "${restore//<コミット>/${old}}"
[[ ${status} != 0 && ${calls} != *"up -d"* && $(sudo cat /srv/n8n/data/database.sqlite) == v1 ]] || fail "止まらない"
pass "戻す: 前の data-failed があると、データを動かさずに止まる"
