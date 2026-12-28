#!/usr/bin/env bash
# 検証用。playwright.projects.json の端末の名前を間違えたときに、設定の読み込みで止まることを見る
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

docker compose build portfolio
docker compose run --rm portfolio pnpm install --frozen-lockfile | tail -3
list() { docker compose run --rm --no-deps portfolio pnpm exec playwright test --list 2>&1; }
output=$(list) || { echo "${output}"; fail "一覧を出せない"; }
grep -oE '^ *\[[^]]+\]' <<<"${output}" | sort | uniq -c
tail -1 <<<"${output}"
pass "一覧のとおりにプロジェクトができる"
sed -i 's/Pixel 10/Pixel 0/' portfolio/playwright.projects.json
if output=$(list); then fail "ない端末でも通った"; fi
echo "${output}" | head -8
[[ ${output} == *'Pixel 0 という端末の定義がありません'* ]] || fail "ほかの理由で止まった"
pass "ない端末を書くと止まる"
