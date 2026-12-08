FROM node:26.13.1-trixie@sha256:f8e5d4bb28fa55c74f1345166a082a10b7c68f22304350c1ce0d18358ae94996

LABEL org.opencontainers.image.title="portfolio" \
  org.opencontainers.image.description="portfolio の Dev Container" \
  org.opencontainers.image.source="https://github.com/kentayamada-dev/kentayamada-dev" \
  org.opencontainers.image.licenses="MIT"

# Terraform の版を変えるときは、infra の Dockerfile と、infra と portfolio の versions.tf の required_version も合わせる。Renovate がタグとダイジェストを更新できるよう、公式イメージから取り出す
# https://github.com/renovatebot/renovate/blob/44.151.1/lib/modules/manager/dockerfile/readme.md
COPY --from=hashicorp/terraform:1.17.2@sha256:6e9c1e647c31a960dc9b59e13272f9111d90010c10b717f77ffb324767660475 /bin/terraform /usr/local/bin/terraform

# pnpm の版は、portfolio/package.json の devEngines.packageManager の version と同じ値にする。Renovate は 2 つを同じ PR で上げ、ロックファイルの更新にも devEngines の版を使う。
# 版を書く場所を変えるときは、portfolio-check.yml のキャッシュのキーに入れるファイルも合わせる
# https://github.com/renovatebot/renovate/blob/44.246.3/lib/workers/repository/updates/branchify.ts#L45-L50 https://github.com/renovatebot/renovate/blob/44.246.3/lib/modules/manager/npm/post-update/utils.ts#L15-L31
# Renovate の customManagers:dockerfileVersions は、renovate: のコメントのすぐ次の行の ARG しか読まないため、間に行を入れない
# renovate: datasource=npm depName=pnpm
ARG PNPM_VERSION=12.23.0
# Takumi Guard のレジストリから取得する。入れるときにパッケージのコードを動かさないため、install スクリプトを止める。止めても、bin が Node.js を通して同じネイティブのバイナリを起動する
# 端末で実行すると、Node.js を通して動いている旨の警告が出る https://github.com/pnpm/pnpm/blob/v12.21.0/pnpm/npm/pnpm/install.js#L1-L8 https://github.com/pnpm/pnpm/blob/v12.21.0/pnpm/npm/pnpm/pnpm#L23-L26
RUN npm install --global --ignore-scripts --registry=https://npm.flatt.tech/ "pnpm@${PNPM_VERSION}"

# 次の ARG を足すときは、compose.yaml の portfolio の build.args にも値を足す
ARG USER_NAME
ARG HISTORY_DIR
ARG NODE_MODULES_DIR

# compose.yaml でマウントする空のボリュームには、Docker がこのディレクトリを所有者ごとコピーするため、sudo なしでもこのユーザーが書き込める
# https://github.com/moby/moby/blob/3f38b15147b14ce0ce7b11558a1aa9e9f14db103/daemon/container/container_unix.go#L386-L400
# bash は exit や SIGHUP では履歴を書くが、端末を開いたままコンテナを止めると書かずに終わるため、コマンドごとに書き出す
RUN useradd --create-home --user-group --shell /bin/bash "$USER_NAME" \
  && mkdir -p "$HISTORY_DIR" "$NODE_MODULES_DIR" \
  && chown "$USER_NAME:$USER_NAME" "$HISTORY_DIR" "$NODE_MODULES_DIR" \
  && echo "export PROMPT_COMMAND='history -a' HISTFILE=$HISTORY_DIR/.bash_history" >>"/home/$USER_NAME/.bashrc"
USER $USER_NAME

# hadolint（DL3057）はヘルスチェックを求めるが、開発の作業に使うコンテナで、正常かを確かめるサービスがないため、しないことを明示する
HEALTHCHECK NONE
