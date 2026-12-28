terraform {
  # CI と Dev Container で使っている版のほかの Terraform で、plan・apply して state を書き換えさせないため、同じ版に固定する。
  # 版を変えるときは、infra の Dockerfile の terraform のイメージと、infra/ にあるほかの versions.tf の required_version も合わせる
  required_version = "1.17.3"

  # backend では変数を使えないため、provider と共通の region と config_file_profile は、oci.json を terraform init -backend-config で渡す
  # https://developer.hashicorp.com/terraform/language/backend#define-a-backend-block
  # namespace はテナンシを特定できる値のため、ここには書かずに terraform init -backend-config で渡す
  backend "oci" {
    bucket = "terraform-state"
    key    = "n8n/terraform.tfstate"
    auth   = "APIKey"
    # oci.json を渡し忘れたときに、~/.oci/config の DEFAULT でつながず、この名前のプロファイルがないというエラーで止めるため。渡せば、その値で上書きされる
    # https://github.com/hashicorp/terraform/blob/v1.17.3/internal/backend/remote-state/oci/auth.go#L298-L307
    config_file_profile = "oci.json を terraform init -backend-config で渡してください"
  }

  # Renovate のロックファイルの更新は、公開からの日数を待たずに .terraform.lock.hcl の constraints の範囲で最新版を選ぶため、版を固定して日数を待つ通常の更新でだけ上げる。
  # 版を手で変えるときは、.terraform.lock.hcl の constraints も同じ版に直す。terraform init は constraints だけの違いではロックファイルを書き直さない
  # https://github.com/renovatebot/renovate/blob/44.239.1/lib/modules/manager/terraform/lockfile/index.ts#L48-L51 https://github.com/hashicorp/terraform/blob/v1.17.2/internal/depsfile/locks.go#L233-L239
  required_providers {
    oci = {
      source  = "oracle/oci"
      version = "9.16.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "5.30.0"
    }
  }
}

provider "oci" {
  config_file_profile = local.oci.config_file_profile
  region              = local.oci.region
  # OCI は defined_tags の Oracle-Tags に、作成した principal の名前と作成日時を自動で付ける。名前は公開のリポジトリに書けないため、コードには書かず、どのリソースでも差分を無視する
  # https://docs.oracle.com/en-us/iaas/Content/Tagging/Concepts/understandingautomaticdefaulttags.htm
  # https://docs.oracle.com/en-us/iaas/Content/dev/terraform/troubleshooting.htm#default-tags-deleted
  ignore_defined_tags = ["Oracle-Tags.CreatedBy", "Oracle-Tags.CreatedOn"]
}

# API トークンは秘密の値のため、コードや tfvars に書かず、環境変数 CLOUDFLARE_API_TOKEN で渡す
# https://github.com/cloudflare/terraform-provider-cloudflare/blob/v5.28.1/docs/index.md
provider "cloudflare" {}
