#!/usr/bin/env bats

setup() {
  bats_require_minimum_version 1.5.0

  # 動かす人の git の設定に左右されないようにする
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.com GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.com

  # GitHub のリポジトリの代わり
  # shellcheck disable=SC2154 # BATS_TEST_TMPDIR は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  github="${BATS_TEST_TMPDIR}/github"
  git init --quiet --initial-branch=main "${github}"
  mkdir -p "${github}/n8n/scripts" "${github}/n8n/workflows"
  # shellcheck disable=SC2154 # BATS_TEST_DIRNAME は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  cp "${BATS_TEST_DIRNAME}/import-workflows.sh" "${github}/n8n/scripts/"
  echo '{ "id": "1", "name": "old" }' >"${github}/n8n/workflows/家計簿.json"
  echo '{ "name": "branch", "value": "chore/backup" }' >"${github}/n8n/workflows/ワークフローバックアップ.json"
  git -C "${github}" add --all
  git -C "${github}" commit --quiet --message "最初のワークフロー"

  server="${BATS_TEST_TMPDIR}/server"
  git clone --quiet "${github}" "${server}"
  script="${server}/n8n/scripts/import-workflows.sh"

  # 偽物は、呼ばれた引数を $STUB_DIR/calls に 1 行ずつ記録する
  export STUB_DIR="${BATS_TEST_TMPDIR}/stub"
  mkdir -p "${STUB_DIR}/bin"
  PATH="${STUB_DIR}/bin:${PATH}"
  cat >"${STUB_DIR}/bin/docker" <<'BASH'
#!/usr/bin/env bash
echo "docker $*" >>"${STUB_DIR}/calls"
BASH
  chmod +x "${STUB_DIR}/bin/docker"
}

calls() {
  cat "${STUB_DIR}/calls" 2>/dev/null || true
}

# n8n で変えたワークフローを、GitHub の今のブランチにコミットする
commit_new_workflow() {
  echo '{ "id": "1", "name": "new" }' >"${github}/n8n/workflows/家計簿.json"
  git -C "${github}" commit --quiet --all --message "新しいワークフロー"
}

@test "main に手元より新しいワークフローがあれば、その内容を取り込む" {
  commit_new_workflow

  run -0 "${script}" <<<"y"

  [[ $(<"${server}/n8n/workflows/家計簿.json") == *'"new"'* ]]
  run -0 calls
  [[ ${output} == *"n8n import:workflow"* ]]
}

@test "マージしていないバックアップの PR があれば、マージするよう示し、何もせずに失敗する" {
  git -C "${github}" switch --quiet --create chore/backup
  commit_new_workflow

  run -1 "${script}" <<<"y"

  [[ ${output} == *"chore/backup has workflow changes"* ]]
  run -0 calls
  [[ -z ${output} ]]
}

@test "バックアップの PR のブランチの名前を読み取れなければ、何もせずに失敗する" {
  git -C "${github}" rm --quiet n8n/workflows/ワークフローバックアップ.json
  git -C "${github}" commit --quiet --message "バックアップのワークフローを消す"

  run -1 "${script}" <<<"y"

  [[ ${output} == *"Cannot tell if a backup pull request is open"* ]]
  run -0 calls
  [[ -z ${output} ]]
}

@test "GitHub の最新の状態を調べられなければ、何もせずに失敗する" {
  mv "${github}" "${github}-unreachable"

  run ! "${script}" <<<"y"

  run -0 calls
  [[ -z ${output} ]]
}
