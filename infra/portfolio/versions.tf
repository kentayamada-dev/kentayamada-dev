terraform {
  # CI と Dev Container で使っている版のほかの Terraform で、plan・apply して state を書き換えさせないため、同じ版に固定する。
  # 版を変えるときは、infra の Dockerfile の terraform のイメージと、infra/ にあるほかの versions.tf の required_version も合わせる
  required_version = "1.17.2"

  # state は、R2 に置くほかの backend と同じバケットに置く。bucket と profile を変えるときは、ほかの backend と docs/infra.md も合わせ、
  # key はほかの key と重ねない。重ねると、互いの state を上書きする
  # R2 の S3 互換 API に合わせた設定は、Cloudflare の手順にあるもの https://developers.cloudflare.com/terraform/advanced-topics/remote-backend/
  # エンドポイントの URL はアカウントを特定できる値のため、ここには書かずに terraform init -backend-config で渡す
  backend "s3" {
    bucket                      = "terraform-state"
    key                         = "portfolio/terraform.tfstate"
    region                      = "auto"
    profile                     = "r2"
    use_path_style              = true
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    # ロックファイルは If-None-Match で書き、R2 はその条件を不可分に評価するため、同時の apply を防げる
    # https://github.com/hashicorp/terraform/blob/v1.17.2/internal/backend/remote-state/s3/client.go#L352-L364 https://developers.cloudflare.com/r2/api/s3/api/
    use_lockfile = true
  }

  # プロバイダの版を固定する理由と、版を手で変えるときにすることは、infra/n8n/versions.tf のコメントにある
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.30.0"
    }
  }
}

# API トークンは秘密の値のため、コードや tfvars に書かず、環境変数 CLOUDFLARE_API_TOKEN で渡す
# https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.28.1/docs/index.md
provider "cloudflare" {}
