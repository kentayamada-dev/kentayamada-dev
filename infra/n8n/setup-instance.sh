#!/usr/bin/env bash
set -euo pipefail

# cloud-init が初回起動のときに root で実行する。user_data に埋め込むため、書き換えてもインスタンスを作り直すまで効かない
# 出力はシリアル・コンソールにも出るため、取りこぼしで化けやすい日本語を避け、ASCII にする

# jscpd:ignore-start 版の確認は、各スクリプトだけで読めるよう、意図して同じものを書く
# このリポジトリのシェルスクリプトは bash 5.3 以上を前提にする。5.3 の書き方を足したときに、古い bash で途中まで動いてから止まらないよう、先に版を確かめる
# 必要な版を変えるときは、ほかのスクリプトの同じ確認と、docs/README.md・docs/github-setup.md の記述も合わせる
if ((BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 3))); then
  echo "Run with bash 5.3 or later. This bash is ${BASH_VERSION}." >&2
  exit 1
fi
# jscpd:ignore-end

# cloud-init.yaml の runcmd が、同じファイルで書いた sysctl の設定のパスを渡す
sysctl_conf=$1

# Ubuntu の docker.io などは非公式で、公式のものと衝突するため、Docker の apt のリポジトリから入れる
# https://github.com/docker/docs/blob/670073947d7b7046bc419b40a27c5a448d9b6c9b/content/manuals/engine/install/ubuntu.md#L67-L92
# Docker の手順と同じく、ASCII 形式の鍵を .asc のまま apt に読ませる
# https://github.com/docker/docs/blob/670073947d7b7046bc419b40a27c5a448d9b6c9b/content/manuals/engine/install/ubuntu.md#L132-L143
docker_key=/etc/apt/keyrings/docker.asc
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o "${docker_key}"
chmod 644 "${docker_key}"
codename=$(sed -n 's/^VERSION_CODENAME=//p' /etc/os-release)
echo "deb [signed-by=${docker_key}] https://download.docker.com/linux/ubuntu ${codename} stable" >/etc/apt/sources.list.d/docker.list
apt-get update
# docker-ce-cli と containerd.io は docker-ce の依存として入る。docker-buildx-plugin は、イメージを作らないため書かない
# https://github.com/docker/docker-ce-packaging/blob/7dd5329e5e96151d24495dd52472142c976a825d/deb/common/control#L24-L31
DEBIAN_FRONTEND=noninteractive apt-get install -y docker-ce docker-compose-plugin

systemctl daemon-reload
systemctl enable --now block-container-imds.service

# 自動で pull すると確認なしに本番へ出るため、作成時点の main だけを取得し、その後は手で pull する
# .env は秘密の値が入り、user_data に書くと OCI のメタデータに残るため、サーバーで手で作る
repo_dir=/home/ubuntu/kentayamada-dev
git clone https://github.com/kentayamada-dev/kentayamada-dev.git "${repo_dir}"
chown -R ubuntu:ubuntu "${repo_dir}"

# 失敗しても n8n は動くため、clone のあとに反映し、反映した値を読み直して確認する
sysctl -p "${sysctl_conf}"
while IFS='=' read -r key expected; do
  value=$(sysctl -n "${key}")
  if ((value < expected)); then
    echo "${key} is ${value}, expected at least ${expected}" >&2
    exit 1
  fi
done <"${sysctl_conf}"
