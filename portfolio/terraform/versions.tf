terraform {
  # CI と Dev Container で使っている版のほかの Terraform で、plan・apply して state を書き換えさせないため、同じ版に固定する。
  # 版を変えるときは、infra と portfolio の Dockerfile の terraform のイメージと、infra/terraform/versions.tf の required_version も合わせる
  required_version = "1.17.2"

  # state は infra/terraform/versions.tf と同じバケットに置く。bucket と region を変えるときは infra の backend も合わせ、
  # key は infra の key と重ねない。重ねると、互いの state を上書きする
  # namespace はテナンシを特定できる値のため、ここには書かずに terraform init -backend-config で渡す
  backend "oci" {
    bucket              = "terraform-state"
    key                 = "portfolio/terraform.tfstate"
    region              = "ca-toronto-1"
    auth                = "APIKey"
    config_file_profile = "DEFAULT"
  }

  # プロバイダの版を固定する理由と、版を手で変えるときにすることは、infra/terraform/versions.tf のコメントにある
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
