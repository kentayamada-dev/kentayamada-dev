#!/usr/bin/env bash
set -euo pipefail

# jscpd:ignore-start 版の確認は、各スクリプトだけで読めるよう、意図して同じものを書く
# このリポジトリのシェルスクリプトは bash 5.3 以上を前提にする。5.3 の書き方を足したときに、古い bash で途中まで動いてから止まらないよう、先に版を確かめる
# 必要な版を変えるときは、ほかのスクリプトの同じ確認と、docs/README.md・docs/github-setup.md の記述も合わせる
if ((BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 3))); then
  echo "エラー: bash 5.3 以上で実行してください。実行中の bash は ${BASH_VERSION} です" >&2
  exit 1
fi
# jscpd:ignore-end

# settings-drift.yml が読む名前のため、変えるときは settings-drift.yml も合わせる。environment の名前は environments.json も合わせる
secret=SETTINGS_READ_TOKEN
environment=settings-drift

if [[ $# -ne 0 ]]; then
  echo "使い方: $0" >&2
  exit 1
fi

# gh は GH_REPO があればそれを対象にするため外し、このリポジトリの remote から決めさせる
# https://github.com/cli/cli/blob/v2.102.0/pkg/cmdutil/repo_override.go
unset GH_REPO
cd "$(dirname "$0")"

tokens_url=https://github.com/settings/personal-access-tokens

repository=$(gh api 'repos/{owner}/{repo}')
repository_name=$(jq -r .full_name <<<"${repository}")

# gh secret set --env は environment の公開鍵で暗号化し、environment がないと公開鍵を取得できずに失敗する。PAT を作る前に確かめる
# https://github.com/cli/cli/blob/v2.102.0/pkg/cmd/secret/set/http.go#L67-L73
if ! gh api "repos/{owner}/{repo}/environments/${environment}" --silent; then
  echo "エラー: environment ${environment} を取得できませんでした。sync-github-settings.sh で GitHub に定義を反映してから、もう一度実行してください" >&2
  exit 1
fi

# 作成画面に事前入力する値。対象のリポジトリを選ぶパラメーターはドキュメントにないため、リポジトリは画面で選ばせる
# https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#pre-filling-fine-grained-personal-access-token-details-using-url-parameters
# sync-github-settings.sh が読む設定を増やすときは、要る権限もここに足す
params=(
  # 期限が切れると毎日の検査が失敗するため、無期限にする
  expires_in=none
  # environment とデプロイできるブランチを読む
  # https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens#repository-permissions-for-actions
  actions=read
  # セキュリティの機能・Actions の権限・Actions のポリシーを読む。Actions のポリシーは、読むだけでも write が要る
  # https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens#repository-permissions-for-administration
  administration=write
  # マージの設定は、読むだけでも write が要る https://docs.github.com/en/rest/repos/repos?apiVersion=2022-11-28
  contents=write
  # ラベルを読む
  issues=read
  # ルールセット・リポジトリの設定・非公開の脆弱性報告を読む
  metadata=read
)
url=$(jq -r --arg secret "${secret}" --arg tokens_url "${tokens_url}" '
  {
    name: "\($secret)(\(.name))",
    target_name: .owner.login
  }
  | [to_entries[] | "\(.key)=\(.value | @uri)"] + $ARGS.positional
  | "\($tokens_url)/new?" + join("&")
' --args "${params[@]}" <<<"${repository}")

echo "fine-grained PAT の作成画面を開きます。開かなければ、次の URL をブラウザで開いてください:"
echo "${url}"
# open は macOS のコマンドのため、ない環境では URL を示すだけにする
if command -v open >/dev/null; then
  open "${url}"
fi
echo "Repository access は、All repositories が選ばれていることがあります。そのまま作ると、すべてのリポジトリの設定を変えられるトークンになります"
echo "Only select repositories を選び、${repository_name} だけを選んでから「Generate token」を押してください"
printf '表示されたトークンをコピーして貼り付けてください（入力は表示されません）: '
IFS= read -rs token || true
echo

if [[ -z ${token} ]]; then
  echo "エラー: トークンが貼り付けられていません。作ったトークンがあれば ${tokens_url} で削除し、もう一度実行してください" >&2
  exit 1
fi

# 対象のリポジトリは作成画面で選ぶため、選び忘れたトークンを登録すると、次の検査まで気づけない。Administration の write が要る Actions のポリシーを読めるかで確認する
# https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens#repository-permissions-for-administration
if ! GH_TOKEN=${token} gh api 'repos/{owner}/{repo}/actions/policies' --silent; then
  echo "エラー: 貼り付けたトークンで ${repository_name} の Actions のポリシーを読めませんでした" >&2
  echo "${tokens_url} でそのトークンを削除し、もう一度実行してください" >&2
  exit 1
fi

if ! printf '%s' "${token}" | gh secret set "${secret}" --env "${environment}"; then
  echo "エラー: environment ${environment} のシークレット ${secret} を登録できませんでした。gh secret set ${secret} --env ${environment} を実行し、同じトークンを貼り付けて登録してください" >&2
  exit 1
fi
echo "environment ${environment} のシークレット ${secret} を登録しました"
