#!/usr/bin/env bash
# 検証用。ワークフローに書いたステップをそのまま取り出して動かし、JSON から URL を作れることを見る
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

# id が一致するステップの run: | の中身を出す
step() {
  awk -v id="- id: \"$2\"" '
    index($0, id) { found = 1; next }
    found && /^        run: \|$/ { body = 1; next }
    body && /^          / { print substr($0, 11); next }
    body { exit }
  ' "$1"
}
run_site() {
  local script
  script=$(step "$1" site)
  [[ -n ${script} ]] || fail "$1: ステップを取り出せない"
  : >"${RUNNER_TEMP}/output"
  GITHUB_OUTPUT="${RUNNER_TEMP}/output" bash -e -c "${script}"
}
expect_site() {
  run_site "$1"
  cat "${RUNNER_TEMP}/output"
  [[ $(<"${RUNNER_TEMP}/output") == "$2" ]] || fail "$1: $2 ではない"
  pass "$1: $2"
}
expect_site .github/workflows/portfolio-deploy.yml "url=https://kentayamada.dev"
expect_site .github/workflows/weather-deploy.yml "url=https://weather.kentayamada.dev"

echo '{ "name": "portfolio" }' >portfolio/worker.json
if (run_site .github/workflows/portfolio-deploy.yml); then fail "hostname がなくても通った"; fi
[[ ! -s ${RUNNER_TEMP}/output ]] || fail "hostname がないのに URL を書いた"
pass "worker.json に hostname がなければ、ステップが失敗する"
git checkout -- portfolio/worker.json

script=$(step .github/workflows/security-txt.yml check)
echo "${script}"
report_name=security-txt.txt bash --noprofile --norc -eo pipefail -c "${script}"
pass "security.txt の検査が、JSON のホスト名で動く"
