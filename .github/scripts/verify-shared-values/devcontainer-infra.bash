#!/usr/bin/env bash
# 検証用。Dev Container の CLI で開き、remoteUser を書かなくても dev で動くことを、書いた場合と比べて見る
set -euo pipefail
fail() { echo "::error::FAIL: $*"; exit 1; }
pass() { echo "PASS: $*"; }

devcontainer() { npx --yes --registry=https://npm.flatt.tech/ @devcontainers/cli@0.93.0 "$@"; }
# 開いて、なかのユーザーを 1 行で出す
inspect() {
  local name=$1
  local options=(--workspace-folder . --config ".devcontainer/${name}/devcontainer.json")
  devcontainer up "${options[@]}" --skip-post-create --remove-existing-container >"${RUNNER_TEMP}/up.log" 2>&1 || { cat "${RUNNER_TEMP}/up.log" >&2; return 1; }
  grep -E '"outcome"' "${RUNNER_TEMP}/up.log" >&2
  # shellcheck disable=SC2016 # コンテナのなかで展開する
  devcontainer exec "${options[@]}" sh -c 'echo "user=$(id -un) uid=$(id -u) home=${HOME} pwd=$(pwd)"' | tail -1
}
# 照合の検査のためにずらしたマウント先を戻す
sed -i "s#/home/old/#/home/dev/#" .devcontainer/compose.credentials.yaml
# Docker のビルドは、作業ディレクトリの外にある Dockerfile を読むことを拒むため、CLI の一時ファイルをなかに置く
TMPDIR=$(mktemp -d "${PWD}/verify-tmp.XXXXXX")
export TMPDIR
echo "ランナーの uid: $(id -u)"
# 並行で動かすため、開く設定をファイルの名前から決める
target=${0##*/devcontainer-}
for name in "${target%.bash}"; do
  config=".devcontainer/${name}/devcontainer.json"
  if grep -q remoteUser "${config}"; then fail "${config} に remoteUser がある"; fi
  without=$(inspect "${name}") || fail "${name}: 開けない"
  sed -i 's/^  "service": /  "remoteUser": "dev",\n&/' "${config}"
  grep -n remoteUser "${config}"
  with=$(inspect "${name}") || fail "${name}: remoteUser を書くと開けない"
  git checkout -- "${config}"
  echo "書かない: ${without}"
  echo "書く:     ${with}"
  [[ ${without} == "user=dev "* ]] || fail "${name}: dev ではない"
  [[ ${without} == "${with}" ]] || fail "${name}: 書いた場合と違う"
  pass "${name}: remoteUser を書いても書かなくても同じ"
done
