#!/usr/bin/env bash
# 検証用。足した確認を 1 つずつ壊し、足したテストが落ちることを見る
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

check=.github/scripts/check-shared-values/check-shared-values
import=n8n/scripts/import-workflows
bats --errexit "${check}.bats" "${import}.bats"
pass "壊さなければ、すべて通る"

# スクリプトを壊し、落ちたテストの数と名前を確かめて戻す
mutate() {
  local reason=$1 target=$2 expression=$3 count=$4 name=$5 output failed
  sed -i "${expression}" "${target}.sh"
  if git diff --quiet -- "${target}.sh"; then fail "${reason}: 壊せていない"; fi
  output=$(bats --errexit --formatter tap "${target}.bats") || true
  failed=$(grep '^not ok' <<<"${output}" || true)
  git checkout --quiet -- "${target}.sh"
  echo "${failed}"
  [[ $(grep -c . <<<"${failed}") == "${count}" && ${failed} == *"${name}"* ]] || { echo "${output}"; fail "${reason}: 狙いのテストが落ちない"; }
  pass "${reason}: ${count} 件だけ落ちる"
}
mutate "state の key の照合を消す" "${check}" '/^check_state_keys$/d' 2 "state の key がほかのディレクトリと重なると"
mutate "git pull を消す" "${import}" '/^git pull --quiet --ff-only origin main$/d' 2 "main に手元より新しいワークフローがあれば"
mutate "バックアップの PR の確認を消す" "${import}" 's/^if \[\[ -n \${pending} \]\]; then$/if false; then/' 1 "マージしていないバックアップの PR があれば"
mutate "名前を読めないときの確認を消す" "${import}" 's/^if ! pending=\(.*\); then$/pending=\1 || true; if false; then/' 1 "ブランチの名前を読み取れなければ"
