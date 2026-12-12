#!/usr/bin/env bats

setup() {
  bats_require_minimum_version 1.5.0

  # shellcheck disable=SC2154 # BATS_TEST_DIRNAME は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  script="${BATS_TEST_DIRNAME}/check-security-txt.sh"
  # lychee の外部リンクの定期検査はこのファイルも読むため、lychee が検査しない example.com をダミーの URL に使う
  # https://github.com/lycheeverse/lychee/blob/lychee-v0.24.2/README.md?plain=1#L175
  url=https://example.com/.well-known/security.txt

  # curl と date の偽物。curl は $STUB_DIR/security.txt を上の URL の中身として返し、ファイルがなければ 404 で失敗する。
  # date は今の時刻だけを 2026-12-13T00:00:00Z に固定し、日時を読むのは本物に任せる
  # shellcheck disable=SC2154 # BATS_TEST_TMPDIR は bats が設定する。ShellCheck の check-unassigned-uppercase は未代入と判定する
  export STUB_DIR="${BATS_TEST_TMPDIR}/stub" REAL_DATE
  REAL_DATE=$(command -v date)
  mkdir -p "${STUB_DIR}/bin"
  PATH="${STUB_DIR}/bin:${PATH}"
  cat >"${STUB_DIR}/bin/curl" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
case " $* " in
  *" https://example.com/.well-known/security.txt "*)
    if [ -f "$STUB_DIR/security.txt" ]; then
      cat "$STUB_DIR/security.txt"
      exit 0
    fi
    ;;
esac
echo "curl: (22) The requested URL returned error: 404" >&2
exit 22
EOF
  cat >"${STUB_DIR}/bin/date" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
if [ "$*" = +%s ]; then
  echo 1797120000
else
  exec "$REAL_DATE" "$@"
fi
EOF
  chmod +x "${STUB_DIR}/bin/curl" "${STUB_DIR}/bin/date"
}

given_security_txt() {
  printf '%s\n' "$@" >"${STUB_DIR}/security.txt"
}

@test "期限まで知らせる日数より多く残っていれば、残りの日数を示して成功する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2027-12-01T00:00:00.000Z' 'Preferred-Languages: ja, en'

  run -0 --separate-stderr "${script}" "${url}" 30

  [[ ${output} == '期限（Expires: 2027-12-01T00:00:00.000Z）まで 353 日あります' ]]
}

@test "残りがちょうど知らせる日数なら、成功する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2027-01-12T00:00:00Z'

  run -0 --separate-stderr "${script}" "${url}" 30

  [[ ${output} == '期限（Expires: 2027-01-12T00:00:00Z）まで 30 日あります' ]]
}

@test "残りが知らせる日数を 1 秒でも切れば、残りの日数を示して失敗する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2027-01-11T23:59:59Z'

  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'エラー: 期限（Expires: 2027-01-11T23:59:59Z）まで 29 日です。30 日を切ったため、延ばしてください' ]]
}

@test "時差の付いた日時は、時差を含めて残りの日数を数える" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2027-01-12T08:59:59+09:00'

  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'エラー: 期限（Expires: 2027-01-12T08:59:59+09:00）まで 29 日です。30 日を切ったため、延ばしてください' ]]
}

@test "期限ちょうどなら、過ぎたものとして失敗する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2026-12-13T00:00:00Z'

  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'エラー: 期限（Expires: 2026-12-13T00:00:00Z）を過ぎています' ]]
}

@test "項目名が小文字で、行末が CRLF でも、Expires を読む" {
  printf 'Contact: https://example.com/security\r\nexpires: 2027-12-01T00:00:00Z\r\n' >"${STUB_DIR}/security.txt"

  run -0 --separate-stderr "${script}" "${url}" 30

  [[ ${output} == '期限（Expires: 2027-12-01T00:00:00Z）まで 353 日あります' ]]
}

@test "Expires がコメントにしかなければ、ないものとして失敗する" {
  given_security_txt '# Expires: 2027-12-01T00:00:00Z' 'Contact: https://example.com/security'

  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'エラー: https://example.com/.well-known/security.txt の Expires が 0 個あります。1 個だけにしてください' ]]
}

@test "Expires が 2 つあれば、失敗する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2027-12-01T00:00:00Z' 'Expires: 2027-06-01T00:00:00Z'

  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'エラー: https://example.com/.well-known/security.txt の Expires が 2 個あります。1 個だけにしてください' ]]
}

@test "Expires の日時を読めなければ、失敗する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 来年の 12 月'

  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'エラー: Expires の日時（来年の 12 月）を読めません' ]]
}

@test "Expires が空なら、今日の日時と読まずに失敗する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires:'

  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'エラー: Expires の日時（）を読めません' ]]
}

@test "security.txt を取得できなければ、curl のエラーと URL を示して失敗する" {
  run -1 --separate-stderr "${script}" "${url}" 30

  [[ ${stderr} == 'curl: (22) The requested URL returned error: 404
エラー: https://example.com/.well-known/security.txt を取得できません' ]]
}

@test "日数が 0 以上の整数でなければ、使い方を出して失敗する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2027-12-01T00:00:00Z'

  run -1 --separate-stderr "${script}" "${url}" -1

  [[ ${stderr} == "使い方: ${script} <security.txt の URL> <知らせ始める、期限までの残りの日数>" ]]
}

@test "日数を渡さなければ、使い方を出して失敗する" {
  given_security_txt 'Contact: https://example.com/security' 'Expires: 2027-12-01T00:00:00Z'

  run -1 --separate-stderr "${script}" "${url}"

  [[ ${stderr} == "使い方: ${script} <security.txt の URL> <知らせ始める、期限までの残りの日数>" ]]
}
