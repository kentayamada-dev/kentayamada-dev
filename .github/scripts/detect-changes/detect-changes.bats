#!/usr/bin/env bats

setup() {
  bats_require_minimum_version 1.5.0

  # shellcheck disable=SC2154 # BATS_TEST_DIRNAME は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  script="${BATS_TEST_DIRNAME}/detect-changes.sh"
  # shellcheck disable=SC2154 # BATS_TEST_TMPDIR は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  tmp_dir="${BATS_TEST_TMPDIR}"
  export GITHUB_OUTPUT="${tmp_dir}/output"
  : >"${GITHUB_OUTPUT}"

  # 動かす人の git の設定（コミットの署名など）に左右されないようにする
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.com
  export GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.com

  git init --quiet --initial-branch=main "${tmp_dir}/repo"
  cd "${tmp_dir}/repo" || return 1
  mkdir app app-docs
  echo index >app/index.ts
  echo util >app/util.ts
  echo docs >app-docs/index.md
  echo editorconfig >.editorconfig
  echo readme >README.md
  commit base
  git switch --quiet --create pr
}

commit() {
  git add --all
  git commit --quiet --message "$1"
}

# GitHub が pull_request のワークフローに渡すのと同じく、main を 1 つ目の親にしたマージコミットを作る
merge_pr() {
  git switch --quiet main
  git merge --quiet --no-ff --message merge pr
}

@test "渡したディレクトリのファイルが変わっていれば、changed=true を出し、変わったファイルを示す" {
  echo changed >app/index.ts
  commit pr
  merge_pr

  run -0 "${script}" .editorconfig app

  [[ ${output} == *"app/index.ts"* ]]
  run -0 cat "${GITHUB_OUTPUT}"
  [[ ${output} == "changed=true" ]]
}

@test "渡したファイルが変わっていれば、ドットで始まるファイルでも changed=true を出す" {
  echo changed >.editorconfig
  commit pr
  merge_pr

  run -0 "${script}" .editorconfig app

  run -0 cat "${GITHUB_OUTPUT}"
  [[ ${output} == "changed=true" ]]
}

@test "渡していないファイルだけが変わっていれば、名前の始まりが同じディレクトリのファイルでも changed=false を出す" {
  echo changed >app-docs/index.md
  echo changed >README.md
  commit pr
  merge_pr

  run -0 "${script}" .editorconfig app

  run -0 cat "${GITHUB_OUTPUT}"
  [[ ${output} == "changed=false" ]]
}

@test "渡したディレクトリから外へファイルを移しただけでも、changed=true を出す" {
  git mv app/util.ts app-docs/util.ts
  commit pr
  merge_pr

  run -0 "${script}" .editorconfig app

  run -0 cat "${GITHUB_OUTPUT}"
  [[ ${output} == "changed=true" ]]
}

@test "PR を切ったあとに main の側だけで変わったファイルは、PR の変更に数えない" {
  echo changed >README.md
  commit pr
  git switch --quiet main
  echo changed >app/index.ts
  commit main
  merge_pr

  run -0 "${script}" .editorconfig app

  run -0 cat "${GITHUB_OUTPUT}"
  [[ ${output} == "changed=false" ]]
}

@test "渡したパスのどれかがリポジトリになければ、そのパスを示して失敗し、判定を出さない" {
  echo changed >app/index.ts
  commit pr
  merge_pr

  run -1 "${script}" app renamed

  [[ ${output} == *"renamed"* ]]
  [[ ! -s ${GITHUB_OUTPUT} ]]
}

@test "HEAD がマージコミットでなければ、失敗し、判定を出さない" {
  echo changed >README.md
  commit pr

  run -1 "${script}" app

  [[ ${output} == *"マージコミットではない"* ]]
  [[ ! -s ${GITHUB_OUTPUT} ]]
}

@test "パスを渡さなければ、使い方を示して失敗し、判定を出さない" {
  echo changed >README.md
  commit pr
  merge_pr

  run -1 "${script}"

  [[ ${output} == *"使い方"* ]]
  [[ ! -s ${GITHUB_OUTPUT} ]]
}
